# まとめ記事（data/digests/）

毎日9時ごろと18時ごろに、別の仕組みでまとめ記事の JSON が1本ずつ追加されます。サイトはビルド時にここを読み、表示するだけです（このフォルダが空でもビルドは通ります）。

ファイル名は `<id>.json`（例: `2026-12-14-am.json`）。形式:

```json
{
  "id": "2026-12-14-am",
  "slot": "am",
  "published": "2026-12-14T09:00:00+09:00",
  "title": "…",
  "intro": "…",
  "ai_generated": true,
  "items": [
    { "region": "jp", "sport": "padel", "heading": "…", "body": "…", "source": "…", "url": "https://…" }
  ]
}
```

- `slot`: `am`（朝）/ `pm`（夕方）
- `region`: `jp`（日本）/ それ以外は海外として表示
- `sport`: src/config/sports.json のキー（pickleball / padel / beach-tennis / squash）
- `body` は自社の言葉で書いた文章。外部記事の文章は転載しない
