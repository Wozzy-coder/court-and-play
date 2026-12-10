#!/usr/bin/env python3
"""ピックルボール・パデル情報サイトの自動収集スクリプト（試作）。

feeds.json に書いた RSS / Atom を読み、見出し・URL・日付・媒体名だけを取り込んで
data/items.json に保存し、public/index.html を書き出す。本文や画像は取り込まない。

使い方:
  python3 collector.py            # 収集して保存し、ページを書き出す
  python3 collector.py --build    # 収集せず、保存済みデータからページだけ書き出す
"""
import argparse
import datetime as dt
import email.utils
import hashlib
import html
import json
import pathlib
import re
import sys
import urllib.request
import xml.etree.ElementTree as ET

ROOT = pathlib.Path(__file__).resolve().parent
DATA = ROOT / "data" / "items.json"
OUT = ROOT / "public" / "index.html"
TEMPLATE = ROOT / "template.html"
UA = "PicklePadelNewsBot/0.1 (+https://example.com/about)"  # 公開時にサイトURLへ差し替え
JST = dt.timezone(dt.timedelta(hours=9))

NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "rss1": "http://purl.org/rss/1.0/",
    "dc": "http://purl.org/dc/elements/1.1/",
}


def fetch(url, timeout=20):
    if url.startswith("file://") or not re.match(r"^https?://", url):
        path = url[7:] if url.startswith("file://") else url
        return pathlib.Path(path).read_bytes()
    req = urllib.request.Request(url, headers={"User-Agent": UA})
    with urllib.request.urlopen(req, timeout=timeout) as r:
        return r.read()


def parse_date(text):
    if not text:
        return None
    text = text.strip()
    try:
        d = email.utils.parsedate_to_datetime(text)
    except (TypeError, ValueError):
        d = None
    if d is None:
        try:
            d = dt.datetime.fromisoformat(text.replace("Z", "+00:00"))
        except ValueError:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone.utc)
    return d.astimezone(JST).isoformat()


def strip_tags(s):
    return re.sub(r"\s+", " ", html.unescape(re.sub(r"<[^>]+>", " ", s or ""))).strip()


def parse_feed(raw, feed_name):
    """RSS 2.0 / RSS 1.0 (RDF) / Atom を同じ形に揃える。"""
    root = ET.fromstring(raw)
    items = []
    tag = root.tag.lower()
    if tag.endswith("rss"):
        for it in root.iter("item"):
            source = it.find("source")
            src = strip_tags(source.text) if source is not None and source.text else ""
            title = strip_tags(it.findtext("title"))
            if src and title.endswith(" - " + src):
                title = title[: -len(" - " + src)]  # Googleニュースの「 - 媒体名」を除く
            items.append({
                "title": title,
                "url": (it.findtext("link") or "").strip(),
                "published": parse_date(it.findtext("pubDate")),
                "source": src or feed_name,
            })
    elif tag.endswith("rdf"):
        for it in root.findall("rss1:item", NS):
            items.append({
                "title": strip_tags(it.findtext("rss1:title", namespaces=NS)),
                "url": (it.findtext("rss1:link", namespaces=NS) or "").strip(),
                "published": parse_date(it.findtext("dc:date", namespaces=NS)),
                "source": feed_name,
            })
    elif tag.endswith("feed"):
        for it in root.findall("atom:entry", NS):
            link = it.find("atom:link[@rel='alternate']", NS)
            if link is None:
                link = it.find("atom:link", NS)
            items.append({
                "title": strip_tags(it.findtext("atom:title", namespaces=NS)),
                "url": link.get("href", "").strip() if link is not None else "",
                "published": parse_date(it.findtext("atom:published", namespaces=NS)
                                        or it.findtext("atom:updated", namespaces=NS)),
                "source": feed_name,
            })
    return [i for i in items if i["title"] and i["url"].startswith("http")]


def contains(text, words):
    t = text.lower()
    return any(w.lower() in t for w in words)


def classify(item, feed, cfg):
    title = item["title"]
    if contains(title, cfg.get("exclude", [])):
        return None
    sports = [s for s, words in cfg["keywords"].items() if contains(title, words)]
    if not sports:
        if feed.get("sport_hint"):
            sports = [feed["sport_hint"]]
        else:
            return None  # 総合フィードは種目名が見出しにあるものだけ拾う
    category = "news"
    for cat in ("product", "event", "facility"):
        if contains(title, cfg["categories"][cat]):
            category = cat
            break
    item["sports"] = sports
    item["category"] = category
    item["id"] = hashlib.sha1(item["url"].encode()).hexdigest()[:12]
    return item


def norm_title(t):
    t = re.sub(r"\s+-\s+[^-]+$", "", t)  # Googleニュースの「 - 媒体名」を除く
    return re.sub(r"[\s　「」『』【】、。・!！?？]", "", t).lower()


def collect(cfg, existing):
    by_url = {i["url"]: i for i in existing}
    seen_titles = {norm_title(i["title"]) for i in existing}
    report = []
    for feed in cfg["feeds"]:
        if not feed.get("enabled", True):
            report.append(f"skip  {feed['name']}（未確認のため無効）")
            continue
        try:
            raw = fetch(feed["url"])
            parsed = parse_feed(raw, feed["name"])
        except Exception as e:  # 1つの情報源が落ちても全体は止めない
            report.append(f"error {feed['name']}: {e}")
            continue
        added = 0
        for it in parsed:
            it = classify(it, feed, cfg)
            if not it or it["url"] in by_url or norm_title(it["title"]) in seen_titles:
                continue
            it["collected"] = dt.datetime.now(JST).isoformat(timespec="seconds")
            by_url[it["url"]] = it
            seen_titles.add(norm_title(it["title"]))
            added += 1
        report.append(f"ok    {feed['name']}: {len(parsed)}件中 {added}件を追加")
    items = sorted(by_url.values(), key=lambda i: i.get("published") or i.get("collected") or "", reverse=True)
    return items[: cfg.get("max_items", 200)], report


def build(items):
    tpl = TEMPLATE.read_text(encoding="utf-8")
    payload = json.dumps(items, ensure_ascii=False).replace("</", "<\\/")
    updated = dt.datetime.now(JST).strftime("%Y-%m-%d %H:%M")
    page = tpl.replace("/*__ITEMS__*/[]", payload).replace("__UPDATED__", updated)
    OUT.parent.mkdir(parents=True, exist_ok=True)
    OUT.write_text(page, encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--build", action="store_true", help="収集せずページだけ書き出す")
    ap.add_argument("--config", default=str(ROOT / "feeds.json"))
    args = ap.parse_args()
    cfg = json.loads(pathlib.Path(args.config).read_text(encoding="utf-8"))
    existing = json.loads(DATA.read_text(encoding="utf-8")) if DATA.exists() else []
    if not args.build:
        existing, report = collect(cfg, existing)
        print("\n".join(report))
        DATA.parent.mkdir(parents=True, exist_ok=True)
        DATA.write_text(json.dumps(existing, ensure_ascii=False, indent=1), encoding="utf-8")
    build(existing)
    print(f"{len(existing)}件でページを書き出しました: {OUT}")


if __name__ == "__main__":
    sys.exit(main())
