#!/usr/bin/env python3
"""COURT & PLAY のニュース自動収集スクリプト。

scripts/feeds.json に書いた RSS 2.0 / RSS 1.0 / Atom のフィードを読み、
記事の「見出し・URL・公開日・媒体名」と概要文（先頭200字。まとめ記事の材料で、サイトには出さない）を
data/items.json に保存する。記事の本文は取り込まない。
媒体ごとの掲載条件（feeds.json の link_params / store_summary / digest_mode）もここで反映する。

新しく取り込んだ記事は、記事ページの <head> から og:image の「URLだけ」を取る
（画像そのものはダウンロードしない）。取得前に robots.txt を確認し、
同じサイトへは一定の間隔をあけてアクセスする。

Python の標準ライブラリだけで動く。

使い方（Windows のローカルでは python、GitHub Actions では python3）:
  python scripts/collector.py              # 収集して data/items.json を更新
  python scripts/collector.py --no-ogp     # og:image を取りに行かない（動作確認用）
  python scripts/collector.py --dry-run    # 保存せずに結果だけ表示
  python scripts/collector.py --config 別の設定.json --output 別の保存先.json  # 試験用
  python scripts/collector.py --state .cache/feed_state.json  # 取りこぼし検知用の状態ファイル

GitHub Actions 上では、警告を ::warning:: の形で出すので、実行結果の画面に注釈として表示される。
"""
from __future__ import annotations

import argparse
import datetime as dt
import email.utils
import hashlib
import html
import json
import os
import pathlib
import re
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
import urllib.robotparser
import xml.etree.ElementTree as ET
from html.parser import HTMLParser

ROOT = pathlib.Path(__file__).resolve().parent.parent
SCRIPTS = ROOT / "scripts"
FEEDS_JSON = SCRIPTS / "feeds.json"
SPORTS_JSON = ROOT / "src" / "config" / "sports.json"
ASTRO_CONFIG = ROOT / "astro.config.mjs"
ITEMS_JSON = ROOT / "data" / "items.json"
IMAGE_BLOCKLIST = SCRIPTS / "image_blocklist.txt"
SOURCE_BLOCKLIST = SCRIPTS / "source_blocklist.txt"
STATE_JSON = ROOT / ".cache" / "feed_state.json"  # 取りこぼし検知用（git には入れない）

JST = dt.timezone(dt.timedelta(hours=9))
BOT_NAME = "CourtAndPlayBot"
TIMEOUT = 20
MAX_HEAD_BYTES = 512 * 1024  # og:image を探すために読む最大バイト数

NS = {
    "atom": "http://www.w3.org/2005/Atom",
    "rss1": "http://purl.org/rss/1.0/",
    "dc": "http://purl.org/dc/elements/1.1/",
}


def log(msg: str) -> None:
    print(msg, flush=True)


IN_ACTIONS = os.environ.get("GITHUB_ACTIONS") == "true"
WARNINGS: list[str] = []


def warn(msg: str) -> None:
    """警告。GitHub Actions では実行結果の画面に注釈として出る。"""
    WARNINGS.append(msg)
    if IN_ACTIONS:
        print(f"::warning title=collector::{msg}", flush=True)
    else:
        print(f"  WARNING  {msg}", flush=True)


# ---------------------------------------------------------------------------
# 設定の読み込み
# ---------------------------------------------------------------------------

def load_json(path: pathlib.Path):
    return json.loads(path.read_text(encoding="utf-8"))


def site_url() -> str:
    """astro.config.mjs の SITE と BASE からサイトURLを組み立てる（設定は1か所のまま）。"""
    text = ASTRO_CONFIG.read_text(encoding="utf-8") if ASTRO_CONFIG.exists() else ""
    site = re.search(r"const SITE = '([^']*)'", text)
    base = re.search(r"const BASE = '([^']*)'", text)
    s = site.group(1).rstrip("/") if site else "https://example.com"
    b = base.group(1).strip("/") if base else ""
    return f"{s}/{b}/" if b else f"{s}/"


def user_agent() -> str:
    return f"{BOT_NAME}/1.0 (+{site_url()}about/)"


def load_blocklist(path: pathlib.Path) -> list[str]:
    if not path.exists():
        return []
    domains = []
    for line in path.read_text(encoding="utf-8").splitlines():
        line = line.split("#", 1)[0].strip().lower()
        if line:
            # URL で書かれていてもドメインだけにする
            line = urllib.parse.urlsplit(line if "//" in line else f"//{line}").hostname or line
            domains.append(line.removeprefix("www."))
    return domains


def host_of(url: str) -> str:
    return (urllib.parse.urlsplit(url).hostname or "").lower()


def domain_matches(url: str, domains: list[str]) -> bool:
    host = host_of(url)
    return any(host == d or host.endswith("." + d) for d in domains)


# ---------------------------------------------------------------------------
# HTTP（robots.txt の確認と、同じサイトへのアクセス間隔）
# ---------------------------------------------------------------------------

class Http:
    def __init__(self, interval: float):
        self.ua = user_agent()
        self.interval = interval
        self.last_access: dict[str, float] = {}
        self.robots: dict[str, urllib.robotparser.RobotFileParser | None] = {}

    def _wait(self, host: str) -> None:
        last = self.last_access.get(host)
        if last is not None:
            rest = self.interval - (time.monotonic() - last)
            if rest > 0:
                time.sleep(rest)
        self.last_access[host] = time.monotonic()

    def _open(self, url: str, method: str = "GET", headers: dict | None = None):
        self._wait(host_of(url))
        h = {"User-Agent": self.ua, "Accept-Language": "ja,en;q=0.8", **(headers or {})}
        req = urllib.request.Request(url, headers=h, method=method)
        return urllib.request.urlopen(req, timeout=TIMEOUT)

    def head(self, url: str) -> tuple[int, str]:
        """HTTPステータスと Content-Type を返す（本文は受け取らない）。
        HEAD を受け付けないサーバーには、先頭1バイトだけを要求して確かめる。"""
        for method, headers in (("HEAD", None), ("GET", {"Range": "bytes=0-0"})):
            try:
                with self._open(url, method=method, headers=headers) as r:
                    return r.status, r.headers.get("Content-Type", "")
            except urllib.error.HTTPError as e:
                if method == "HEAD" and e.code in (403, 405, 501):
                    continue  # HEAD を断るサーバーがあるので GET で確かめ直す
                return e.code, ""
        return 0, ""

    def allowed(self, url: str) -> bool:
        """robots.txt で取得が認められているか。

        RFC 9309 に従い、robots.txt が 4xx（404・403 など。429 を除く）で返らないときは「制限なし」とみなす。
        429・5xx・接続失敗のときは確認できないので、取りに行かない。
        """
        parts = urllib.parse.urlsplit(url)
        origin = f"{parts.scheme}://{parts.netloc}"
        if origin not in self.robots:
            rp = urllib.robotparser.RobotFileParser()
            try:
                with self._open(origin + "/robots.txt") as r:
                    rp.parse(r.read().decode("utf-8", errors="replace").splitlines())
            except urllib.error.HTTPError as e:
                if 400 <= e.code < 500 and e.code != 429:
                    rp.allow_all = True  # robots.txt が無い（CDN などはファイルが無いと 403 を返すこともある）
                else:
                    rp = None  # 一時的なエラーで確認できない
            except Exception:
                rp = None  # 確認できないときは取りに行かない
            self.robots[origin] = rp
        rp = self.robots[origin]
        return bool(rp and rp.can_fetch(BOT_NAME, url))

    def get(self, url: str, max_bytes: int | None = None) -> tuple[bytes, str, str]:
        """本文・Content-Type・最終URL を返す。"""
        with self._open(url) as r:
            data = r.read(max_bytes) if max_bytes else r.read()
            return data, r.headers.get("Content-Type", ""), r.geturl()


# ---------------------------------------------------------------------------
# フィードの読み込み
# ---------------------------------------------------------------------------

def parse_date(text: str | None) -> str | None:
    if not text:
        return None
    text = text.strip()
    d = None
    try:
        d = email.utils.parsedate_to_datetime(text)
    except (TypeError, ValueError, IndexError):
        pass
    if d is None:
        try:
            d = dt.datetime.fromisoformat(text.replace("Z", "+00:00"))
        except ValueError:
            return None
    if d.tzinfo is None:
        d = d.replace(tzinfo=dt.timezone.utc)
    return d.astimezone(JST).isoformat(timespec="seconds")


def clean_text(s: str | None) -> str:
    s = html.unescape(re.sub(r"<[^>]+>", " ", s or ""))
    return re.sub(r"\s+", " ", s).strip()


SUMMARY_CHARS = 200


def clean_summary(s: str | None) -> str:
    """フィードの概要文から HTML を除き、先頭 SUMMARY_CHARS 字にする。
    サイトには表示しない（まとめ記事を書くときの材料にだけ使う）。"""
    text = clean_text(clean_text(s))  # 二重にエスケープされた HTML（&lt;p&gt; など）にも対応
    text = re.sub(r"\[画像[^\]]*(\]|$)", " ", text)  # PR TIMES の「[画像: URL]」（途中で切れたものも）
    text = re.sub(r"https?://\S+", " ", text)  # 本文中のむき出しのURL
    return re.sub(r"\s+", " ", text).strip()[:SUMMARY_CHARS]


def local(tag: str) -> str:
    return tag.rsplit("}", 1)[-1].lower()


def parse_feed(raw: bytes) -> list[dict]:
    """RSS 2.0 / RSS 1.0 (RDF) / Atom を同じ形にそろえる。見出し・URL・日付・媒体名と、概要文（先頭200字）。"""
    root = ET.fromstring(raw)
    kind = local(root.tag)
    items = []
    if kind == "rss":
        for it in root.iter("item"):
            src_el = it.find("source")
            source = clean_text(src_el.text) if src_el is not None else ""
            source_url = src_el.get("url", "") if src_el is not None else ""
            title = clean_text(it.findtext("title"))
            if source and title.endswith(" - " + source):
                title = title[: -len(" - " + source)].rstrip()  # Googleニュースの「 - 媒体名」を除く
            items.append({
                "title": title,
                "url": (it.findtext("link") or "").strip(),
                "published": parse_date(it.findtext("pubDate") or it.findtext("dc:date", namespaces=NS)),
                "summary": clean_summary(it.findtext("description")),
                "source": source,
                "source_url": source_url,
            })
    elif kind == "rdf":
        for it in root.findall("rss1:item", NS):
            items.append({
                "title": clean_text(it.findtext("rss1:title", namespaces=NS)),
                "url": (it.findtext("rss1:link", namespaces=NS) or "").strip(),
                "published": parse_date(it.findtext("dc:date", namespaces=NS)),
                "summary": clean_summary(it.findtext("rss1:description", namespaces=NS)),
                "source": "",
                "source_url": "",
            })
    elif kind == "feed":
        for it in root.findall("atom:entry", NS):
            link = it.find("atom:link[@rel='alternate']", NS)
            if link is None:
                link = it.find("atom:link", NS)
            items.append({
                "title": clean_text(it.findtext("atom:title", namespaces=NS)),
                "url": (link.get("href", "") if link is not None else "").strip(),
                "published": parse_date(it.findtext("atom:published", namespaces=NS)
                                        or it.findtext("atom:updated", namespaces=NS)),
                "summary": clean_summary(it.findtext("atom:summary", namespaces=NS)
                                         or it.findtext("atom:content", namespaces=NS)),
                "source": "",
                "source_url": "",
            })
    else:
        raise ValueError(f"フィードの形式が分かりません（<{kind}>）")
    return [i for i in items if i["title"] and i["url"].startswith(("http://", "https://"))]


# ---------------------------------------------------------------------------
# 判定（除外語・競技・分類）
# ---------------------------------------------------------------------------

def _pattern(word: str) -> re.Pattern:
    """英字の語は単語単位（複数形も可）、日本語は部分一致で照合する。"""
    if re.fullmatch(r"[A-Za-z0-9 .&'-]+", word):
        return re.compile(r"(?<![a-z0-9])" + re.escape(word.lower()) + r"(?:s|es)?(?![a-z0-9])")
    return re.compile(re.escape(word.lower()))


class Matcher:
    def __init__(self, words: list[str]):
        self.patterns = [_pattern(w) for w in words if w]

    def __call__(self, text: str) -> bool:
        t = text.lower()
        return any(p.search(t) for p in self.patterns)


CATEGORIES = ("news", "event", "gear", "facility", "overseas")
HAS_JAPANESE = re.compile(r"[぀-ヿ一-鿿]")


class Classifier:
    def __init__(self, cfg: dict, sports: list[dict]):
        self.exclude = Matcher(cfg.get("exclude", []))
        self.sports = [(s["key"], Matcher(s.get("keywords", []))) for s in sports]
        self.sport_keys = {s["key"] for s in sports}
        cats = cfg.get("categories", {})
        self.categories = [(k, Matcher(v)) for k, v in cats.items() if not k.startswith("_") and isinstance(v, list)]

    def sport(self, title: str, feed: dict) -> str | None:
        fixed = feed.get("sport")
        if fixed in self.sport_keys:
            return fixed  # 収集元ごとに競技を固定（見出しに別の競技名があっても変えない）
        for key, match in self.sports:
            if match(title):
                return key
        hint = feed.get("sport_hint")
        return hint if hint in self.sport_keys else None  # 総合フィードは競技名が見出しにある記事だけ

    def category(self, title: str, feed: dict) -> str:
        fixed = feed.get("category")
        if fixed in CATEGORIES:
            return fixed  # 収集元ごとに分類を固定（例: 英語の海外媒体はすべて overseas）
        for key, match in self.categories:
            if match(title):
                return key
        if feed.get("overseas") or not HAS_JAPANESE.search(title):
            return "overseas"
        return "news"


TRACKING_PREFIXES = ("utm_", "fbclid", "gclid")


def _is_tracking(key: str) -> bool:
    return key.lower().startswith(TRACKING_PREFIXES)


def normalize_url(url: str) -> str:
    """重複判定用。utm_* などの計測用パラメータと # 以降を除く。"""
    p = urllib.parse.urlsplit(url.strip())
    query = [(k, v) for k, v in urllib.parse.parse_qsl(p.query, keep_blank_values=True) if not _is_tracking(k)]
    return urllib.parse.urlunsplit((p.scheme.lower(), p.netloc.lower(), p.path, urllib.parse.urlencode(query), ""))


def strip_tracking(url: str) -> str:
    """utm_* などの計測用パラメータだけを除いた URL（ほかのパラメータ・# 以降はそのまま）。
    記事ページへアクセスするときに使う（収集ボットのアクセスを先方の流入計測に入れないため）。"""
    p = urllib.parse.urlsplit(url)
    if not p.query:
        return url
    kept = [part for part in p.query.split("&") if part and not _is_tracking(urllib.parse.unquote_plus(part.split("=", 1)[0]))]
    return urllib.parse.urlunsplit((p.scheme, p.netloc, p.path, "&".join(kept), p.fragment))


def add_link_params(url: str, params: dict | None) -> str:
    """媒体ごとの link_params（例: utm_source / utm_medium）をリンクの末尾に付ける。
    URL に既に ? があれば & でつなぐ。# 以降はそのあとに残す。付け直しても重複しない。"""
    if not params:
        return url
    base = strip_tracking(url) if any(_is_tracking(k) for k in params) else url
    base, hash_mark, fragment = base.partition("#")
    extra = urllib.parse.urlencode([(k, str(v)) for k, v in params.items()])
    joined = base + ("&" if "?" in base else "?") + extra if not base.endswith(("?", "&")) else base + extra
    return joined + (hash_mark + fragment if hash_mark else "")


DIGEST_MODES = ("headline_only",)


def apply_feed_policy(item: dict, feed: dict) -> None:
    """媒体ごとの掲載条件（feeds.json の link_params / store_summary / digest_mode）を記事に反映する。
    新しく取り込んだ記事にも、保存済みの記事にも毎回かける（条件を後から変えても揃う）。"""
    item["url"] = add_link_params(item["url"], feed.get("link_params"))
    if feed.get("store_summary") is False:
        item["summary"] = ""  # 概要文を保存しない（items.json は公開リポジトリにあるため）
    mode = feed.get("digest_mode")
    if mode in DIGEST_MODES:
        item["digest_mode"] = mode  # まとめ記事では見出しとリンクだけ
    else:
        item.pop("digest_mode", None)


def normalize_title(title: str) -> str:
    """重複判定用。記号・空白を除き、小文字にそろえる。"""
    return re.sub(r"[\s　「」『』【】（）()［］\[\]、。・,.:：!！?？\"'“”‘’—―-]", "", title).lower()


# ---------------------------------------------------------------------------
# og:image の取得
# ---------------------------------------------------------------------------

class OgImageParser(HTMLParser):
    def __init__(self):
        super().__init__(convert_charrefs=True)
        self.image = ""
        self.done = False

    def handle_starttag(self, tag, attrs):
        if self.done:
            return
        if tag == "meta":
            a = dict(attrs)
            prop = (a.get("property") or a.get("name") or "").lower()
            if prop in ("og:image", "og:image:url", "og:image:secure_url") and a.get("content") and not self.image:
                self.image = a["content"].strip()
        elif tag == "body":
            self.done = True

    def handle_endtag(self, tag):
        if tag == "head":
            self.done = True


def find_og_image(http: Http, url: str) -> tuple[str, str]:
    """(画像URL, 状態) を返す。画像はダウンロードせず、URLだけ。"""
    url = strip_tracking(url)
    if not http.allowed(url):
        return "", "robots.txt で禁止"
    try:
        body, ctype, final_url = http.get(url, max_bytes=MAX_HEAD_BYTES)
    except Exception as e:
        return "", f"取得失敗（{e}）"
    if "html" not in ctype.lower():
        return "", "HTMLではない"
    charset = re.search(r"charset=([\w-]+)", ctype, re.I)
    text = body.decode(charset.group(1) if charset else "utf-8", errors="replace")
    head = re.split(r"</head\s*>", text, maxsplit=1, flags=re.I)[0]
    parser = OgImageParser()
    try:
        parser.feed(head)
    except Exception:
        pass
    if not parser.image:
        return "", "og:image なし"
    image = urllib.parse.urljoin(final_url, parser.image)
    if not image.startswith(("http://", "https://")):
        return "", "og:image が不正"
    return image, "ok"


# ---------------------------------------------------------------------------
# 収集
# ---------------------------------------------------------------------------

def item_id(url: str) -> str:
    return hashlib.sha1(normalize_url(url).encode("utf-8")).hexdigest()[:12]


def age_cutoff(cfg: dict, now: dt.datetime) -> str | None:
    """max_age_days より古い記事の境目（ISO文字列）。0 または未設定なら制限なし。"""
    days = int(cfg.get("max_age_days") or 0)
    return (now - dt.timedelta(days=days)).isoformat(timespec="seconds") if days > 0 else None


def drop_old(items: list[dict], cfg: dict) -> list[dict]:
    """保存済みの記事からも、公開から max_age_days を過ぎたものを外す。"""
    cutoff = age_cutoff(cfg, dt.datetime.now(JST))
    if not cutoff:
        return items
    kept = [i for i in items if i["date"] >= cutoff]
    if len(kept) < len(items):
        log(f"  公開から {cfg['max_age_days']}日を過ぎた記事 {len(items) - len(kept)}件を外しました")
    return kept


def check_gap(name: str, entries: list[dict], state: dict) -> None:
    """取りこぼしの検知。

    前回の実行で見た最新記事の時刻より、今回フィードに入っている記事の「いちばん古い時刻」が新しければ、
    その間の記事がフィードから押し出されて取れていない可能性がある。
    フィードには、ときどき日付の古い記事が混ざるため、古いほうの5%は外れ値として無視する。
    """
    dates = sorted((e["published"] for e in entries if e["published"]), reverse=True)
    prev = state.get(name, {}).get("newest")
    if dates:
        idx = max(0, -(-len(dates) * 95 // 100) - 1)  # 新しい順で95%の位置
        oldest = dates[idx]
        if prev and prev < oldest:
            warn(f"{name}: 取りこぼしの可能性があります（前回の最新 {prev[:16]} より、今回の最古 {oldest[:16]} のほうが新しい）")
        state[name] = {"newest": max(dates[0], prev or "")}


def collect(cfg: dict, sports: list[dict], existing: list[dict], http: Http,
            source_block: list[str], state: dict | None = None) -> tuple[list[dict], list[dict]]:
    """フィードを読んで新しい記事を加える。(全記事, 新しく加えた記事) を返す。"""
    classifier = Classifier(cfg, sports)
    feeds_by_name = {f.get("name", f.get("url", "?")): f for f in cfg.get("feeds", [])}
    for i in existing:  # 保存済みの記事にも媒体ごとの掲載条件をかけ直す
        if i.get("feed") in feeds_by_name:
            apply_feed_policy(i, feeds_by_name[i["feed"]])
    by_url = {normalize_url(i["url"]): i for i in existing}
    titles = {normalize_title(i["title"]) for i in existing}
    now = dt.datetime.now(JST)
    cutoff = age_cutoff(cfg, now)
    added: list[dict] = []

    for feed in cfg.get("feeds", []):
        name = feed.get("name", feed.get("url", "?"))
        if not feed.get("enabled"):
            log(f"  skip   {name}（enabled=false）")
            continue
        try:
            if not http.allowed(feed["url"]):
                warn(f"{name}: robots.txt でフィードの取得が禁止されています")
                continue
            raw, _, _ = http.get(feed["url"])
            entries = parse_feed(raw)
        except Exception as e:  # 1つのフィードが失敗しても全体は止めない
            warn(f"{name}: フィードを取得できませんでした（{type(e).__name__}: {e}）")
            continue
        if state is not None:
            check_gap(name, entries, state)

        counts = {"added": 0, "dup": 0, "old": 0, "excluded": 0, "no_sport": 0, "blocked": 0}
        for e in entries:
            title = e["title"]
            if cutoff and e["published"] and e["published"] < cutoff:
                counts["old"] += 1
                continue
            if classifier.exclude(title):
                counts["excluded"] += 1
                continue
            sport = classifier.sport(title, feed)
            if not sport:
                counts["no_sport"] += 1
                continue
            if domain_matches(e["url"], source_block) or (e["source_url"] and domain_matches(e["source_url"], source_block)):
                counts["blocked"] += 1
                continue
            key_url, key_title = normalize_url(e["url"]), normalize_title(title)
            if key_url in by_url or key_title in titles:
                counts["dup"] += 1
                known = by_url.get(key_url)
                if (known is not None and not known.get("summary") and e["summary"]
                        and feed.get("store_summary") is not False):
                    known["summary"] = e["summary"]  # 保存済みの記事にも概要文を補う
                continue
            item = {
                "id": item_id(e["url"]),
                "title": title,
                "url": e["url"],
                "source": e["source"] or feed.get("source") or name,
                "source_url": e["source_url"],
                "summary": e["summary"],  # まとめ記事の材料。サイトには表示しない
                "date": e["published"] or now.isoformat(timespec="seconds"),
                "sport": sport,
                "category": classifier.category(title, feed),  # feeds.json の category があればそれに固定
                "image": "",
                "image_checked": not feed.get("fetch_ogp", True),
                "feed": name,
                "collected": now.isoformat(timespec="seconds"),
            }
            apply_feed_policy(item, feed)  # utm の付与・概要文を保存しない・まとめ記事は見出しだけ
            by_url[key_url] = item
            titles.add(key_title)
            added.append(item)
            counts["added"] += 1
        log(f"  ok     {name}: {len(entries)}件中 {counts['added']}件を追加"
            f"（重複 {counts['dup']} / 期間外 {counts['old']} / 除外語 {counts['excluded']} / 競技名なし {counts['no_sport']} / 停止依頼 {counts['blocked']}）")

    return list(by_url.values()), added


def apply_blocklists(items: list[dict], source_block: list[str], image_block: list[str]) -> list[dict]:
    """掲載停止・画像停止の依頼を、すでに保存している記事にも反映する。"""
    kept = []
    removed = cleared = 0
    for i in items:
        urls = [i["url"]] + ([i["source_url"]] if i.get("source_url") else [])
        if any(domain_matches(u, source_block) for u in urls):
            removed += 1
            continue
        if i.get("image") and any(domain_matches(u, image_block) for u in urls + [i["image"]]):
            i["image"] = ""
            cleared += 1
        kept.append(i)
    if removed or cleared:
        log(f"  停止依頼の反映: 記事 {removed}件を削除、画像 {cleared}件を非表示")
    return kept


def verify_image(http: Http, url: str) -> tuple[bool, str]:
    """画像URLが実際に開けるか（200 で画像が返るか）を確かめる。画像そのものはダウンロードしない。"""
    if not http.allowed(url):
        return False, "robots.txt で禁止（画像）"
    try:
        status, ctype = http.head(url)
    except Exception as e:
        return False, f"開けない（{type(e).__name__}）"
    if status not in (200, 206):
        return False, f"開けない（HTTP {status}）"
    if ctype and not ctype.lower().startswith("image/"):
        return False, f"画像ではない（{ctype.split(';')[0]}）"
    return True, "ok"


def _count(stats: dict[str, int], status: str) -> None:
    key = status.split("（")[0]
    stats[key] = stats.get(key, 0) + 1


def fill_images(items: list[dict], http: Http, image_block: list[str], limit: int, shared_threshold: int = 3) -> None:
    """記事の画像URLを決める。

    1. まだ確認していない記事（新しい順）について、記事ページから og:image のURLを取る
    2. 同じ収集元の記事の多くが同じ画像URLを使っていたら、記事ごとの写真ではなくサイトの共通画像とみなして使わない
    3. 画像URLが実際に開けるか（HEAD で 200 が返るか）を確かめ、開けないものは使わない

    image_candidate: 記事ページで見つけた画像URL（使わないと決めた場合も残す。共通画像の判定に使う）
    image          : サイトに表示する画像URL（使わない場合は空）
    image_status   : ok / 共通画像 / 開けない（HTTP 404）など
    """
    # 以前の形式のデータ（image だけを持つ記事）を移行する
    for i in items:
        if i.get("image") and "image_candidate" not in i:
            i["image_candidate"] = i["image"]

    # 1. og:image の取得
    targets = sorted((i for i in items if not i.get("image_checked")), key=lambda i: i["date"], reverse=True)
    if targets:
        log(f"og:image を確認します（{min(len(targets), limit)}件 / 未確認 {len(targets)}件）")
        stats: dict[str, int] = {}
        for item in targets[:limit]:
            urls = [item["url"]] + ([item["source_url"]] if item.get("source_url") else [])
            if any(domain_matches(u, image_block) for u in urls):
                image, status = "", "画像停止の依頼あり"
            else:
                image, status = find_og_image(http, item["url"])
                if image and domain_matches(image, image_block):
                    image, status = "", "画像停止の依頼あり"
            item["image_candidate"] = image
            item["image"] = image
            item["image_status"] = "未確認" if image else status
            item["image_checked"] = True
            _count(stats, status)
        log("  " + " / ".join(f"{k} {v}件" for k, v in stats.items()))

    # 1b. http:// の画像URLは https:// にする（サイトは https なので、http の画像は混在コンテンツとしてブロックされうる）。
    #     https で開けるかは 3. で確かめ、開けなければ使わない
    for i in items:
        for key in ("image_candidate", "image"):
            if i.get(key, "").startswith("http://"):
                i[key] = "https://" + i[key][len("http://"):]
                if key == "image":
                    i["image_status"] = "未確認"

    # 2. 共通画像（同じ収集元で shared_threshold 件以上の記事が同じ画像URL）は使わない
    if shared_threshold > 0:
        counts: dict[tuple[str, str], int] = {}
        for i in items:
            if i.get("image_candidate"):
                key = (i.get("feed", ""), i["image_candidate"])
                counts[key] = counts.get(key, 0) + 1
        shared = 0
        for i in items:
            if i.get("image") and counts.get((i.get("feed", ""), i.get("image_candidate", "")), 0) >= shared_threshold:
                i["image"] = ""
                i["image_status"] = "共通画像"
                shared += 1
        if shared:
            log(f"  共通画像のため使わない画像: {shared}件")

    # 3. 画像URLが開けるかを確かめる（確認済み ok のものは除く）
    to_verify = sorted((i for i in items if i.get("image") and i.get("image_status") != "ok"),
                       key=lambda i: i["date"], reverse=True)
    if to_verify:
        log(f"画像URLが開けるか確かめます（{min(len(to_verify), limit)}件 / 未確認 {len(to_verify)}件）")
        stats = {}
        for item in to_verify[:limit]:
            ok, status = verify_image(http, item["image"])
            item["image_status"] = status
            if not ok:
                item["image"] = ""
            _count(stats, status)
        log("  " + " / ".join(f"{k} {v}件" for k, v in stats.items()))


def main() -> int:
    ap = argparse.ArgumentParser(description="COURT & PLAY のニュース収集")
    ap.add_argument("--no-ogp", action="store_true", help="og:image を取りに行かない")
    ap.add_argument("--dry-run", action="store_true", help="data/items.json に保存しない")
    ap.add_argument("--config", type=pathlib.Path, default=FEEDS_JSON, help="収集元の設定（既定: scripts/feeds.json）")
    ap.add_argument("--output", type=pathlib.Path, default=ITEMS_JSON, help="保存先（既定: data/items.json）")
    ap.add_argument("--state", type=pathlib.Path, default=STATE_JSON, help="取りこぼし検知用の状態ファイル（既定: .cache/feed_state.json）")
    args = ap.parse_args()
    output = args.output.resolve()

    cfg = load_json(args.config)
    sports = load_json(SPORTS_JSON)["sports"]
    existing = load_json(output) if output.exists() else []
    source_block = load_blocklist(SOURCE_BLOCKLIST)
    image_block = load_blocklist(IMAGE_BLOCKLIST)
    ogp_cfg = cfg.get("ogp", {})
    http = Http(interval=max(1.0, float(ogp_cfg.get("interval_seconds", 1.5))))

    log(f"収集を開始します（{dt.datetime.now(JST):%Y-%m-%d %H:%M} JST / User-Agent: {http.ua}）")
    log(f"保存済み {len(existing)}件")
    state_path = args.state.resolve()
    state = load_json(state_path) if state_path.exists() else {}
    items, added = collect(cfg, sports, existing, http, source_block, state)
    items = apply_blocklists(items, source_block, image_block)
    items = drop_old(items, cfg)
    if not args.no_ogp:
        fill_images(items, http, image_block, int(ogp_cfg.get("max_per_run", 80)),
                    int(ogp_cfg.get("shared_image_threshold", 3)))

    items.sort(key=lambda i: i["date"], reverse=True)
    max_items = int(cfg.get("max_items", 1000))
    if len(items) > max_items:
        log(f"上限 {max_items}件を超えたため、古い {len(items) - max_items}件を削除します")
        items = items[:max_items]

    log(f"新しく追加 {len(added)}件 / 合計 {len(items)}件 / 警告 {len(WARNINGS)}件")
    if args.dry_run:
        for i in added[:20]:
            log(f"  [{i['sport']}/{i['category']}] {i['date'][:10]} {i['title']}（{i['source']}）")
        log("--dry-run のため保存しません")
        return 0
    output.parent.mkdir(parents=True, exist_ok=True)
    output.write_text(json.dumps(items, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    log(f"保存しました: {output}")
    state_path.parent.mkdir(parents=True, exist_ok=True)
    state_path.write_text(json.dumps(state, ensure_ascii=False, indent=1) + "\n", encoding="utf-8", newline="\n")
    return 0


if __name__ == "__main__":
    sys.exit(main())
