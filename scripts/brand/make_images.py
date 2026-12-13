"""サイトのマーク（mark.svg）と OGP 画像（og.html）から、公開用の画像を作る。

    python scripts/brand/make_images.py

作るもの（public/ に上書き）:
  favicon.svg / favicon.ico（16・32・48px）/ apple-touch-icon.png（180px）
  icon-192.png / icon-512.png / og/default.png（1200×630、SNSで共有されたときの画像）

Google Chrome を使う（パッケージの追加は不要）。場所が違うときは環境変数 CHROME で指定する。
OGP 画像の文字は Google Fonts の Noto Sans JP を読み込んで描くので、インターネット接続が必要。
"""
from __future__ import annotations

import base64
import json
import os
import pathlib
import re
import shutil
import struct
import subprocess
import tempfile

ROOT = pathlib.Path(__file__).resolve().parents[2]
BRAND = ROOT / "scripts" / "brand"
PUBLIC = ROOT / "public"

CHROME_CANDIDATES = [
    os.environ.get("CHROME", ""),
    r"C:\Program Files\Google\Chrome\Application\chrome.exe",
    r"C:\Program Files (x86)\Google\Chrome\Application\chrome.exe",
    "/Applications/Google Chrome.app/Contents/MacOS/Google Chrome",
    "google-chrome",
    "chromium",
]


def chrome() -> str:
    for c in CHROME_CANDIDATES:
        if c and (pathlib.Path(c).exists() or shutil.which(c)):
            return c
    raise SystemExit("Chrome が見つかりません。環境変数 CHROME に場所を指定してください。")


def run_chrome(*args: str) -> str:
    with tempfile.TemporaryDirectory() as prof:
        res = subprocess.run(
            [chrome(), "--headless=new", "--disable-gpu", "--hide-scrollbars", "--allow-file-access-from-files",
             f"--user-data-dir={prof}", "--virtual-time-budget=15000", *args],
            capture_output=True, text=True, encoding="utf-8", errors="replace", timeout=120,
        )
    return res.stdout


def ico(pngs: dict[int, bytes]) -> bytes:
    """PNG を埋め込んだ ICO ファイルを作る。"""
    sizes = sorted(pngs)
    header = struct.pack("<HHH", 0, 1, len(sizes))
    entries, data = b"", b""
    offset = 6 + 16 * len(sizes)
    for s in sizes:
        png = pngs[s]
        entries += struct.pack("<BBBBHHII", s % 256, s % 256, 0, 0, 1, 32, len(png), offset + len(data))
        data += png
    return header + entries + data


def main() -> None:
    shutil.copyfile(BRAND / "mark.svg", PUBLIC / "favicon.svg")

    dom = run_chrome("--dump-dom", (BRAND / "icons.html").as_uri())
    m = re.search(r'<pre id="out">(.*?)</pre>', dom, re.S)
    if not m:
        raise SystemExit("アイコンの書き出しに失敗しました")
    pngs = {int(k): base64.b64decode(v) for k, v in json.loads(m.group(1)).items()}
    (PUBLIC / "favicon.ico").write_bytes(ico({s: pngs[s] for s in (16, 32, 48)}))
    (PUBLIC / "apple-touch-icon.png").write_bytes(pngs[180])
    (PUBLIC / "icon-192.png").write_bytes(pngs[192])
    (PUBLIC / "icon-512.png").write_bytes(pngs[512])

    (PUBLIC / "og").mkdir(exist_ok=True)
    out = PUBLIC / "og" / "default.png"
    run_chrome("--window-size=1200,630", f"--screenshot={out}", (BRAND / "og.html").as_uri())
    for p in ["favicon.svg", "favicon.ico", "apple-touch-icon.png", "icon-192.png", "icon-512.png", "og/default.png"]:
        print(f"{p}: {(PUBLIC / p).stat().st_size:,} bytes")


if __name__ == "__main__":
    main()
