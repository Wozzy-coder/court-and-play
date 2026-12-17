# Spolynk News（スポリンク ニュース）

ピックルボール・パデル・ビーチテニス・スカッシュのニュース・大会情報・新製品情報を自動で集めて掲載する、日本語のスポーツメディアです。

- 公開URL: https://news.spolynks.com/
- 運営者が毎日することはありません。ニュースの収集・掲載・並び順は自動です。
- 守るべきルール（著作権・規約）とデザインの決まりは [CLAUDE.md](CLAUDE.md) にあります。変更するときは先に読んでください。

## しくみ

```
公開フィード（RSS/Atom）
   │  毎時5分: GitHub Actions（.github/workflows/update.yml）
   ▼
scripts/collector.py ──► data/items.json（見出し・リンク・媒体名・日付・画像URL・概要文）
                                      │
別の仕組み（1日2回）──► data/digests/*.json（まとめ記事）
                                      │
                                      ▼
                         Astro がビルド ──► GitHub Pages に公開
```

- 記事が増えたときだけ、ビルドして公開します。日本時間の7時台・18時台は、記事が増えていなくても公開します（トップの主役記事の「直近7日」を更新するため）。
- 記事の画像はサイトに保存しません。元記事のサイトにある画像を直接表示します。
- 概要文（summary）は、まとめ記事を書く材料として保存しているだけです。サイトには表示しません。

## 手元で動かす

Windows（PowerShell）での例です。Node.js 22.23 以上と Python 3.12 以上が必要です。

| やること | コマンド |
| --- | --- |
| 最初の準備 | `npm ci` |
| 開発用サーバー（http://localhost:4321/） | `npm run dev` |
| 公開用にビルド（変更のたびに通ることを確認） | `npm run build` |
| ニュースを収集して data/items.json を更新 | `python scripts/collector.py` |
| 保存せずに収集だけ試す | `python scripts/collector.py --dry-run` |
| 収集元のフィードが読めるか確認 | `python scripts/check_feeds.py` |
| マーク・OGP画像を作り直す | `python scripts/brand/make_images.py` |

`npm run dev` では、下書き（draft）のガイドの本文も表示されます。公開サイトには出ません。

## 主なファイル

| 場所 | 内容 |
| --- | --- |
| `scripts/feeds.json` | 収集元の一覧と、除外語・分類・画像の設定 |
| `scripts/collector.py` | 収集のプログラム |
| `scripts/check_feeds.py` | 収集元の確認（フィードの形式・件数・robots.txt） |
| `scripts/source_blocklist.txt` | 記事を掲載しない媒体のドメイン |
| `scripts/image_blocklist.txt` | 画像だけ表示しない媒体のドメイン |
| `src/config/sports.json` | 競技の一覧（名前・色・見出しのキーワード） |
| `src/config/site.ts` | サイト名・フォームのURL・アクセス解析のIDなど |
| `src/config/guides.ts` | はじめてガイド・ギアガイドの一覧（カード表示用） |
| `src/content/guides/`・`src/content/gear/` | ガイドの本文（Markdown） |
| `data/items.json` | 収集した記事（自動で更新される。手で直さない） |
| `data/digests/` | まとめ記事（1本1ファイル） |
| `astro.config.mjs` | 公開URL（SITE・BASE）と、検索に出さないページ（DRAFT_PAGES） |

## 運用

### 収集元を追加する

1. 候補のサイトに RSS/Atom のフィードがあるか確認します。
2. **robots.txt** と **利用規約** を確認します。収集・転載・リンクを禁止していたら追加しません。迷うときは先方に問い合わせます。
3. `scripts/feeds.json` の `feeds` に1件追加します。最初は `"enabled": false` にします。

   ```json
   {
     "name": "管理用の名前",
     "url": "https://example.com/feed/",
     "source": "サイトに表示する媒体名",
     "sport_hint": null,
     "fetch_ogp": true,
     "enabled": false,
     "note": "運営メモ"
   }
   ```

   - `sport_hint`: その競技だけを扱うフィードなら競技キー（例: `"padel"`）。どの競技も扱う総合フィード（プレスリリースサイトなど）は `null` にします。`null` のときは、見出しに競技名がある記事だけを取り込みます。
   - `overseas`: 海外の媒体なら `true` にします。
   - `category`: その収集元の記事の分類を固定したいとき（`news` / `event` / `gear` / `facility` / `overseas`）に指定します。
   - 各項目の説明は、feeds.json の `_fields` にもあります。
4. `python scripts/check_feeds.py` で、フィードが読めること・記事数・robots.txt の結果を確かめます。
5. 問題がなければ `"enabled": true` にして、コミット・プッシュします。次の自動更新から収集されます。

競技と関係のない記事が混ざるときは、`feeds.json` の `exclude`（除外語）に見出しの語を足します。

### 競技を追加する

1. `src/config/sports.json` の `sports` に1件足します。

   ```json
   {
     "key": "tennis",
     "label": "テニス",
     "color": "#xxxxxx",
     "pillColor": "#xxxxxx",
     "keywords": ["テニス", "tennis"]
   }
   ```

   - `key` は URL に使います（`/sport/tennis/`）。英小文字とハイフンだけにします。
   - `pillColor` はラベルの背景色です。白い文字とのコントラストが 4.5:1 以上になる色にします。
   - `keywords` は、見出しにこの語があればこの競技とみなす語です。ほかの競技の語と重ならないようにします（「テニス」は「ビーチテニス」にも含まれるので、判定の順番に注意します）。
2. 画像が無いときのアイコンは、`src/components/SportIcon.astro` に競技ごとの図形を足せます。足さなければ共通の図形になります。
3. `npm run build` で確認します。記事が1件以上ある競技だけ、ナビゲーションと競技別ページに出ます。

### 掲載停止の依頼に対応する

依頼は「掲載停止のご依頼」ページのフォームから届きます。

| 依頼の内容 | 対応 |
| --- | --- |
| 媒体の記事をすべて載せないでほしい | `scripts/source_blocklist.txt` にドメインを1行で書く |
| 画像だけ使わないでほしい | `scripts/image_blocklist.txt` にドメインを1行で書く |
| 特定の記事だけ外してほしい | `scripts/feeds.json` の `exclude` に、その記事の見出しにしか無い語句を足す |
| 収集自体をやめてほしい | `scripts/feeds.json` で、その収集元を `"enabled": false` にする（あわせて source_blocklist にも書く） |
| まとめ記事の誤り | `data/digests/` の該当ファイルを直すか、削除する |

変更をコミット・プッシュしたら、GitHub の Actions 画面で update を手動実行（Run workflow、mode は manual）すると、すぐにサイトに反映されます。対応したら、依頼者に返信します。

### ブロックリストの書き方

```
# 行頭の # はコメント
example.com
news.example.jp
```

- 1行に1ドメインです。`https://` やパスは書きません。
- サブドメインも対象になります（`example.com` と書けば `www.example.com` も対象）。
- 保存済みの記事にも、次回の自動更新で反映されます。

### まとめ記事

- `data/digests/` に、毎日9時ごろと18時ごろ、まとめ記事の JSON が1本ずつ追加されます（作成は別の仕組み）。形式は [data/digests/README.md](data/digests/README.md) にあります。
- サイトはビルド時に読んで表示するだけです。最新の1本をトップページの一番上に、過去分を `/digest/` に、1本ずつを `/digest/<id>/` に表示します。
- AIが作成した記事（`ai_generated: true`）には、冒頭に注意書きを表示します。
- まとめ記事の文章は、見出しと概要文を材料に自分の言葉で書きます。外部記事の文章は転載しません。各項目には媒体名と元記事へのリンクを付けます。
- 形式が崩れたファイルは表示せずに飛ばします（ビルドは止まりません）。

### 自動更新と cron-job.org

GitHub の定時実行（schedule）は、混雑すると遅れたり飛ばされたりします。そのため、外部サービス cron-job.org からも毎時5分に起動しています。

update.yml を手動実行するときの mode:

| mode | 動き |
| --- | --- |
| `manual`（既定） | 収集してから、必ずビルドして公開する |
| `scheduled` | 定時実行と同じ。記事が増えたとき、または7時台・18時台だけ公開する |

cron-job.org の設定:

1. GitHub で fine-grained personal access token を作ります（Settings → Developer settings → Personal access tokens → Fine-grained tokens）。
   - Repository access: このリポジトリだけ
   - Permissions: **Actions を Read and write**（ほかは不要）
   - 有効期限が切れたら作り直して、cron-job.org の設定を差し替えます。
2. cron-job.org でジョブを作ります。
   - URL: `https://api.github.com/repos/Wozzy-coder/court-and-play/actions/workflows/update.yml/dispatches`
   - 実行時刻: 毎時5分
   - Method: `POST`
   - Headers:
     - `Authorization: Bearer <作ったトークン>`
     - `Accept: application/vnd.github+json`
     - `Content-Type: application/json`
   - Body: `{"ref":"main","inputs":{"mode":"scheduled"}}`
3. 成功すると、GitHub は 204 を返します。Actions 画面に「update (scheduled)」という実行が出ます。

トークンはリポジトリに入れません。GitHub の schedule と外部からの起動が同じ時間帯に重なることがありますが、同時には動かず、2回目は変更なしで終わります（7時台・18時台は2回公開されることがあります）。

### ガイドを公開する

1. `src/content/guides/` または `src/content/gear/` の Markdown の先頭で、`draft: true` を `false` にします。
2. `astro.config.mjs` の `DRAFT_PAGES` から、そのページを外します。
3. 本文中の `<!-- 要確認 -->` などの HTML コメントは、公開ページの HTML には出ません（Markdown にだけ残ります）。
4. ギアガイドの見出しに「ピックアップ枠」とある節は、中に `{{AFFILIATE: 商品名}}` が1つでも残っているあいだ、公開ページに表示されません（原稿は Markdown に残ります）。すべて実際の商品リンクに置き換えると表示されます。

### ガイドの図解イラスト

- `src/illustrations/<名前>.svg` に置き、本文に `![代替テキスト](illustration:名前)` と書くと、その位置に図が入ります。代替テキストは必須です（無いとビルドが止まります）。
- 名前が `-hero` で終わるものは、ガイド先頭の大きなイラストです。
- 図は幅560の座標で描いています。色はテーマの競技色とグレー、文字は16（名前・数値）と14（補足）、線は3（外形）・2（線）・1.5（寸法）にそろえています。数字は本文と同じ値にします。
- 1枚の中で clipPath などの id を使うときは、ほかの図と重ならない名前にします（同じページに埋め込まれるため）。

### アクセス解析を入れる

`src/config/site.ts` の `analytics` に、使うサービスの ID を入れます。空のあいだは何も入りません。

- Cloudflare Web Analytics: `cloudflareToken` に、ダッシュボードの JS Snippet にある token の値を入れます。
- Google Analytics 4: `ga4MeasurementId` に、測定ID（`G-` で始まる）を入れます。

入れたツールの名前は、プライバシーポリシーに自動で表示されます。

### 公開先（独自ドメイン）

- 公開先は https://news.spolynks.com/ です。`astro.config.mjs` の `SITE = 'https://news.spolynks.com'`、`BASE = '/'` で設定しています。収集ボットの連絡先URLも、ここから自動で作られます。
- GitHub の Settings → Pages で Custom domain を `news.spolynks.com` にし、DNS（Cloudflare）に `news` の CNAME（`wozzy-coder.github.io`）を置きます。
- robots.txt は https://news.spolynks.com/robots.txt に置かれます。Google Search Console でサイトマップ（`/sitemap.xml`）を登録します。
- 公開先をまた変えるときは、`SITE` と `BASE` を書き換えます。

### マーク・OGP画像

- マークの元は `scripts/brand/mark.svg`、OGP画像（SNSで共有されたときの画像）の元は `scripts/brand/og.html` です。
- 直したら `python scripts/brand/make_images.py` を実行します。`public/` の favicon・アイコン・`og/default.png` が作り直されます。Google Chrome を使い、パッケージの追加は要りません。

## 困ったとき

- **Actions が失敗した**: Actions 画面で失敗した実行を開き、赤いステップのログを見ます。「収集」のログは、実行の Summary にも出ます。
- **取りこぼしの警告が出た**: 収集元のフィードが1時間に保持する件数より多く記事が出た可能性があります。収集の間隔か、収集元を見直します。
- **記事が増えない**: `python scripts/check_feeds.py` で、フィードが読めているか、robots.txt で止められていないかを確かめます。
- **画像が出ない**: 元サイトの画像が開けない、同じ画像が多くの記事で使われている（サイト共通の画像）、画像停止の依頼がある、のいずれかです。data/items.json の `image_status` に理由が残ります。
