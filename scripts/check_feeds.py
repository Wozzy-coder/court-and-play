#!/usr/bin/env python3
"""scripts/feeds.json の収集元が使えるかを確認して、表で表示する。

enabled の値に関係なく、すべての収集元を確認する（データは保存しない）。
確認する内容:
  - robots.txt でフィードの取得が認められているか
  - URL にアクセスできるか（HTTPの結果）
  - フィードとして読めるか（RSS 2.0 / RSS 1.0 / Atom）
  - 記事数、最新記事の日付、競技の記事として拾える件数

使い方:
  python scripts/check_feeds.py
  python scripts/check_feeds.py --markdown   # Markdown の表で出す
  python scripts/check_feeds.py --config 候補.json   # 別の設定ファイルの収集元を確認する
"""
from __future__ import annotations

import argparse
import pathlib
import sys
import unicodedata
import urllib.error

from collector import (FEEDS_JSON, SPORTS_JSON, Classifier, Http, load_json,
                       parse_feed)


def width(s: str) -> int:
    return sum(2 if unicodedata.east_asian_width(c) in "WF" else 1 for c in s)


def pad(s: str, w: int) -> str:
    return s + " " * (w - width(s))


def check(feed: dict, http: Http, classifier: Classifier) -> dict:
    row = {"name": feed.get("name", "?"), "enabled": "true" if feed.get("enabled") else "false",
           "robots": "-", "http": "-", "format": "-", "items": "-", "latest": "-", "usable": "-", "verdict": "NG"}
    url = feed["url"]
    try:
        allowed = http.allowed(url)
    except Exception as e:
        row["robots"] = f"確認失敗 {e}"
        return row
    row["robots"] = "許可" if allowed else "禁止"
    if not allowed:
        row["verdict"] = "NG（robots.txt で禁止）"
        return row
    try:
        raw, ctype, _ = http.get(url)
        row["http"] = "200"
    except urllib.error.HTTPError as e:
        row["http"] = str(e.code)
        row["verdict"] = f"NG（HTTP {e.code}）"
        return row
    except Exception as e:
        row["http"] = "失敗"
        row["verdict"] = f"NG（{type(e).__name__}）"
        return row
    try:
        import xml.etree.ElementTree as ET
        root_tag = ET.fromstring(raw).tag.rsplit("}", 1)[-1].lower()
        row["format"] = {"rss": "RSS 2.0", "rdf": "RSS 1.0", "feed": "Atom"}.get(root_tag, root_tag)
        entries = parse_feed(raw)
    except Exception as e:
        row["format"] = "読めない"
        row["verdict"] = f"NG（フィードではない: {ctype.split(';')[0] or type(e).__name__}）"
        return row
    row["items"] = str(len(entries))
    dates = sorted((e["published"] for e in entries if e["published"]), reverse=True)
    row["latest"] = dates[0][:10] if dates else "日付なし"
    usable = [e for e in entries if not classifier.exclude(e["title"]) and classifier.sport(e["title"], feed)]
    row["usable"] = str(len(usable))
    if not entries:
        row["verdict"] = "△（記事が0件）"
    elif not usable:
        row["verdict"] = "△（競技の記事が今は無い）"
    else:
        row["verdict"] = "OK"
    return row


def main() -> int:
    ap = argparse.ArgumentParser(description="収集元フィードの確認")
    ap.add_argument("--markdown", action="store_true", help="Markdown の表で出力する")
    ap.add_argument("--config", type=pathlib.Path, default=FEEDS_JSON, help="確認する設定ファイル（既定: scripts/feeds.json）")
    args = ap.parse_args()

    cfg = load_json(args.config)
    classifier = Classifier(cfg, load_json(SPORTS_JSON)["sports"])
    http = Http(interval=1.0)
    print(f"User-Agent: {http.ua}\n確認中…", flush=True)
    rows = [check(f, http, classifier) for f in cfg.get("feeds", [])]

    headers = {"name": "収集元", "enabled": "enabled", "robots": "robots.txt", "http": "HTTP",
               "format": "形式", "items": "記事数", "latest": "最新記事", "usable": "競技の記事", "verdict": "判定"}
    keys = list(headers)
    if args.markdown:
        print("| " + " | ".join(headers[k] for k in keys) + " |")
        print("|" + "|".join("---" for _ in keys) + "|")
        for r in rows:
            print("| " + " | ".join(r[k] for k in keys) + " |")
    else:
        widths = {k: max(width(headers[k]), *(width(r[k]) for r in rows)) for k in keys}
        print("  ".join(pad(headers[k], widths[k]) for k in keys))
        print("  ".join("-" * widths[k] for k in keys))
        for r in rows:
            print("  ".join(pad(r[k], widths[k]) for k in keys))
    print("\n判定 OK のものだけ、利用規約も確認したうえで scripts/feeds.json の enabled を true にしてください。")
    print("「競技の記事」は、見出しに競技名がある（または競技専門フィードの）記事の数です。")
    return 0


if __name__ == "__main__":
    sys.exit(main())
