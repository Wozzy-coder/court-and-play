# COURT & PLAY 立ち上げ手順書（Claude Code用）

作成: 2026-12-09

ピックルボール・パデルなどのラケットスポーツのニュースを自動で集めて掲載する独立メディア「COURT & PLAY」を、Claude Codeで作って公開するまでの手順です。

- **第1部**: 甲林さんが手で行う準備
- **第2部**: Claude Codeに順番に渡す指示文（コピーして貼るだけ）
- **第3部**: 公開後にやること

各フェーズの最後に、動作を確認してから次へ進んでください。

---

## 第1部 事前準備（甲林さんが行う作業）

### 1-1. 必要なものをそろえる

| もの | 用途 | 備考 |
| --- | --- | --- |
| GitHubアカウント | コードの保存、自動更新、無料公開 | 既存のものでよい |
| Node.js（LTS版） | サイトの組み立て | 公式サイトからインストール |
| Python 3.10以上 | ニュースの自動収集 | Macなら入っていることが多い |
| Git | コードの保存 | Macは標準で入っている |
| Claude Code | コードを書かせる | インストール済みの前提 |
| ドメイン（任意） | 例: courtandplay.jp | 最初は無しでもよい。後から追加できる |

インストールの確認はターミナルで次を実行します。バージョン番号が表示されればOKです。

```
node -v
python3 --version
git --version
```

### 1-2. 作業フォルダを作る

> 共有フォルダの `starter/court-and-play-starter.zip` を展開すれば、以下の1と2は済んだ状態になります。手順は `starter/setup-guide.md` を参照してください。

1. パソコンに `court-and-play` というフォルダを作る
2. その中に `reference` フォルダを作り、次のファイルを入れる
   - `design.html` … 確定したStitchのデザイン（最後にスレッドに貼ったHTMLをこの名前で保存）
   - `collector.py`、`feeds.json` … プロジェクトの共有フォルダ `pickle-padel-site/` にある試作の収集スクリプト
   - この手順書 `launch-guide.md`

```
court-and-play/
└── reference/
    ├── design.html
    ├── collector.py
    ├── feeds.json
    └── launch-guide.md
```

### 1-3. GitHubにリポジトリを作る

1. GitHubで新しいリポジトリ `court-and-play` を作る（Publicにすると GitHub Pages が無料で使える。Privateの場合は有料プランが必要になることがある）
2. README等は追加せず空のまま作る
3. 作成後に表示されるURL（`https://github.com/ユーザー名/court-and-play.git`）を控えておく

### 1-4. Claude Codeを起動する

ターミナルで作業フォルダに移動して起動します。

```
cd court-and-play
claude
```

---

## 第2部 Claude Codeに渡す指示文

以下を **フェーズ0から順番に1つずつ** Claude Codeに貼ってください。1つ終わるごとに、ブラウザで表示を確認してから次に進みます。

### フェーズ0: プロジェクトのルールを伝える（最初に1回だけ）

````
reference/launch-guide.md を読んでください。これから COURT & PLAY というサイトを作ります。
まず、このプロジェクトのルールとして、以下の内容で CLAUDE.md を作成してください。

# COURT & PLAY

## サイト概要
- ピックルボール、パデル、ビーチテニス、スカッシュのニュース・大会情報・新製品情報を自動収集して掲載する、日本語の独立メディア
- 読者は30〜50代の初心者。トーンは落ち着いた大人のライフスタイル誌
- 運営者は毎日の更新作業をしない。ニュースの収集・掲載・並び順はすべて自動

## 技術
- Astro（静的サイト生成）+ Tailwind CSS
- ニュース収集は Python（scripts/collector.py）。結果は data/items.json に保存し、Astro がビルド時に読み込む
- 公開先は GitHub Pages。GitHub Actions で1日2回（日本時間7時・18時）収集→ビルド→公開

## デザイン
- reference/design.html が確定デザイン。色・書体・余白・レイアウトはこれに合わせる
- 色: 背景 #F4EEE4 / 砂色 #EAE2D3 / リネン #FAF7F2 / 文字 #2B2622 / 補足文字 #665D55
- 競技色: ピックルボール #C4673F（ラベル #994621）、パデル #5B7C8D（#426373）、ビーチテニス #6B826E（#4B624E）、スカッシュ #B88D46（#7A5B22）
- 書体: 見出し Zen Maru Gothic、本文 Zen Kaku Gothic New（Google Fonts）

## 守るべきルール（著作権・規約）
- 外部記事は「見出し・リンク・媒体名・日付・画像URL」だけを扱う。本文・要約文（リード文）は一切掲載しない
- 記事画像（OGP画像）は自サイトに保存・複製しない。元サイトの画像URLを <img> で直接表示する
- 画像には必ず元記事へのリンクを付け、近くに媒体名を表示する
- 画像が無い・読み込めない場合は、競技色の幾何学SVGアイコン（砂色背景）を表示する
- 外部リンクは target="_blank" rel="noopener noreferrer"
- RSS/Atomなど公開フィードだけから収集する。robots.txt で禁止されているページは取得しない
- アフィリエイトや広告を含むページ・枠には「PR」を表示する
- 掲載停止の依頼窓口を必ず用意する

## 開発の進め方
- 変更のたびに npm run build が通ることを確認する
- ダミーの記事データには、実在しないニュースを書かない（sample フラグを付けた実在記事のみ）
````

### フェーズ1: Astro + Tailwind の土台を作る

````
Astro と Tailwind CSS でプロジェクトの土台を作ってください。

- Astro の最新安定版で、空のテンプレートから作成（このフォルダ直下に作る。reference フォルダは残す）
- Tailwind CSS を Astro の公式手順で導入
- reference/design.html の tailwind.config にある色・フォントサイズを、Tailwind のテーマとして定義
- Google Fonts（Zen Maru Gothic、Zen Kaku Gothic New）を読み込む
- 共通レイアウト src/layouts/BaseLayout.astro を作り、<head> に title、description、OGP、canonical を設定できるようにする
- サイトURLは後で変えられるよう astro.config に1か所で設定（仮: https://ユーザー名.github.io/court-and-play）
- @astrojs/sitemap を導入
- git init して .gitignore を整える

終わったら npm run dev の起動方法を教えてください。
````

**確認**: `npm run dev` を実行し、表示されたURL（例 http://localhost:4321）をブラウザで開いて、空のページが出ればOK。

### フェーズ2: デザインをコンポーネントに分けて移植する

````
reference/design.html を Astro コンポーネントに分けて、トップページ src/pages/index.astro を再現してください。
見た目は design.html と同じにしてください。

コンポーネントの分け方:
- Header.astro（2段ヘッダー。上段はサイト名・タグライン・メニュー、下段は競技別サブナビ）
- LeadStory.astro（主役記事1件。16:9画像、競技ラベル、大見出し、媒体名・日付。リード文なし）
- SubStory.astro（サブ記事。小サムネイル＋見出し）
- NewsCard.astro（最新ニュースの3カラムカード）
- EventRow.astro（大会・イベントの1行リスト）
- GuideCard.astro、PrGuideCard.astro
- ArticleImage.astro（画像表示。下の仕様を参照）
- SportPill.astro（競技ラベル）
- Footer.astro

ArticleImage.astro の仕様:
- 画像URLがあれば <img loading="lazy" alt="記事見出し" referrerpolicy="no-referrer"> で直接表示。aspect-[16/9] object-cover rounded-sm
- 画像URLが無い場合は、砂色背景に競技色の幾何学SVGアイコンを表示
- 読み込み失敗時も同じSVGに切り替える。design.html のような onerror 内の長いHTML文字列はやめ、SVGを最初から隠して置いておき、失敗時に表示を切り替える小さなスクリプトにする
- 画像全体を元記事へのリンクにする

この段階では記事データは src/data/sample.json に置いた仮データで構いません。仮データには次の実在記事だけを使い、sample: true を付けてください（Stitchが作った架空の見出しは使わない）:
- ミズノがピックルボール市場に参入 国内販売目標は年間1億円 / FASHIONSNAP / 2026-07-10 / pickleball / gear / https://www.fashionsnap.com/article/2026-07-10/mizuno-pickleball/
- 池袋のピックルボール専用大型施設拡大 コート4面増設で計11面に / Impress Watch / 2026-09-30 / pickleball / facility / https://www.watch.impress.co.jp/docs/news/2144398.html
- 日本パデル協会、JPL、JPCLが三者連携を開始 / PR TIMES / 2026-05-27 / padel / news / https://prtimes.jp/main/html/rd/p/000000146.000023667.html
- ピックルボール チャレンジデイズin都庁 / 東京都 / 2026-09-25 / pickleball / event / https://www.metro.tokyo.lg.jp/information/press/2026/09/2026092506
- 【日本のピックルボール市場調査2026】競技人口33万人、潜在1,189万人―“36倍の成長余地”が示す成長初期市場 / PR TIMES / 2026-04-21 / pickleball / news / https://prtimes.jp/main/html/rd/p/000000024.000133975.html
- ピックルボール用品通販「ピックルボール・ラボ」、米Selkirk傘下「Bread & Butter」の正規代理店として取り扱いを開始 新作パドル「LOCO 2」を予約受付中 / PR TIMES / 2026-10-28 / pickleball / gear / https://netshop.impress.co.jp/r/prtimes/items/000000001.000192880
画像URLはすべて空にして、画像なし表示を確認できるようにしてください。
````

**確認**: トップページが design.html とほぼ同じ見た目になっているか。スマホ幅（ブラウザの幅を狭める）でも崩れないか。

### フェーズ3: ページ構成と、デザイン確認で見つかった不具合の修正

````
サイトのページを作り、次の不具合を直してください。

## 作るページ
- / トップ
- /news/ 全ニュース一覧（新しい順、1ページ30件、ページ送りあり）
- /sport/pickleball/、/sport/padel/、/sport/beach-tennis/、/sport/squash/ 競技別ページ（その競技のヘッドライン・ニュース・大会・ギアを表示）
- /events/ 大会・イベント一覧
- /gear/ ギア・新製品ニュース一覧＋PRガイドへの入口
- /guide/pickleball/、/guide/padel/、/guide/getting-started/、/guide/equipment/ はじめてガイド4本（本文は後のフェーズで作るので、今は見出しだけの仮ページ）
- /about/ このサイトについて（自動収集の仕組み、掲載方針）
- /contact/ お問い合わせ（Googleフォームへのリンクを置く。URLは後で差し替えられるよう設定ファイルに）
- /takedown/ 掲載停止のご依頼（媒体・権利者向け。依頼方法と対応方針）
- /privacy/ プライバシーポリシー（アクセス解析、アフィリエイト、Cookieについて）
- 404ページ

## 直す不具合
1. 競技別サブナビ: ビーチテニスとスカッシュが同じ「other」になっている。競技ごとに別のキーにし、ナビの各項目は /sport/競技名/ へのリンクにする（JavaScriptでの絞り込みはやめ、ページを分ける）
2. 競技の絞り込みが最新ニュースにしか効いていない → 競技別ページでは、主役記事・サブ記事・ニュース・大会・ギアのすべてをその競技に絞る
3. 「ニュースをもっと見る」が動かない → /news/（競技別ページでは /news/?sport=〜 ではなく、その競技のニュース一覧ページ /sport/競技名/news/）へのリンクにする
4. Stitchのダミー画像（lh3.googleusercontent.com）と架空の見出しは全部削除する

## ナビの自動制御
- 記事が0件の競技は、サブナビ・フッターの競技一覧に表示せず、その競技ページも生成しない
- 競技の定義は src/config/sports.ts に1か所でまとめる（キー、表示名、色、ラベル色、収集キーワード）。競技を増やすときはここに追加するだけで済むようにする
````

**確認**: 各ページが開けるか。サブナビで競技を押すと、その競技だけの記事になるか。

### フェーズ4: ニュースの自動収集をつなぐ

````
reference/collector.py と reference/feeds.json をもとに、ニュースの自動収集を本番用に作り直してください。

## 置き場所
- scripts/collector.py、scripts/feeds.json、data/items.json
- Python の標準ライブラリだけで動かす（追加インストール不要）

## 収集の仕様
- feeds.json に書いた RSS / Atom / RSS 1.0 から、見出し・URL・公開日・媒体名を取り込む
- 競技の判定は src/config/sports.ts と同じキーワードを使う（feeds.json か共通のJSONに1か所でまとめ、PythonとAstroの両方から読む）
- 除外語（ペダル、パドルボード、SUP、カヌーなど）を含む見出しは除く
- カテゴリ（news / event / gear / facility / overseas）をキーワードで判定
- URLと見出しで重複を除く。Googleニュースの「 - 媒体名」は見出しから外す
- 1つのフィードが失敗しても全体は止めない。失敗はログに出す
- 保存は最大1000件、それ以上は古い順に削除

## OGP画像URLの取得
- 新しく取り込んだ記事だけ、記事ページの <head> を読んで og:image のURLを取る（画像自体はダウンロードしない、URLだけ保存）
- 取得前にそのサイトの robots.txt を確認し、禁止されていたら取らない
- 1サイトあたり1秒以上の間隔をあけ、User-Agent にサイト名と連絡先URLを入れる
- 取得できなければ画像なし（空）のままにする
- 「画像を使わないでほしい」と依頼された媒体のドメインを scripts/image_blocklist.txt に書けば、その媒体の画像は表示しないようにする
- 同様に scripts/source_blocklist.txt に書いたドメインの記事は収集しない（掲載停止依頼への対応用）

## 主役記事の選び方（編集者がいないので自動）
- 直近7日以内の記事のうち、画像があるものの中で最新の1件を主役にする
- 該当がなければ、直近7日以内の最新記事（画像なし表示）
- サブ記事は主役を除いた最新3件（できるだけ別の競技が混ざるように）
- 同じ記事がトップの複数の枠に重複して出ないようにする

## feeds.json の収集元
試作版のURLを引き継ぎ、enabled はいったん全部 false のままにしてください。
各URLに実際にアクセスできるか、フィードとして読めるかを確認するスクリプト scripts/check_feeds.py を作り、結果を表で出してください。確認できたものだけ私が true にします。
````

**確認**: `python3 scripts/check_feeds.py` を実行して、どの収集元が使えるか確認する。使えるものだけ `feeds.json` で `"enabled": true` にし、`python3 scripts/collector.py` を実行。`data/items.json` に記事が入り、`npm run dev` でトップに本物のニュースが出ればOK。

> 収集元を選ぶときの注意: Googleニュースのフィードは商用サイトでの利用条件を確認してから使ってください。各媒体の利用規約に「転載・再配信の禁止」がある場合は、その媒体は収集元から外します。

### フェーズ5: 自動更新と公開（GitHub Actions + GitHub Pages）

````
GitHub Actions で自動更新と公開ができるようにしてください。

- .github/workflows/update.yml を作成
  - スケジュール: 日本時間 7:00 と 18:00（cron は UTC で指定）＋手動実行ボタン
  - 手順: Python で collector.py 実行 → data/items.json に変更があればコミット＆プッシュ → npm ci → npm run build → GitHub Pages に公開
- main ブランチにプッシュしたときもビルドして公開する
- 公開は GitHub 公式の Pages 用アクション（upload-pages-artifact / deploy-pages）を使う
- astro.config の site と base を GitHub Pages のURLに合わせる
- 失敗したときに原因がわかるよう、収集のログを Actions の画面に出す

最後に、私が GitHub の画面で行う設定（Settings > Pages の Source を GitHub Actions にする等）を手順で教えてください。
リモートの設定は私のリポジトリ https://github.com/ユーザー名/court-and-play.git を使ってください。
````

**確認**:
1. Claude Codeの案内どおり、GitHubの Settings > Pages で Source を「GitHub Actions」にする
2. Actions タブで「update」を手動実行し、緑のチェックになるか
3. `https://ユーザー名.github.io/court-and-play/` が開けるか

### フェーズ6: はじめてガイドとギアガイドの本文

````
はじめてガイド4本の本文を書いてください（各1,500〜2,500字）。
- ピックルボールとは / パデルとは / 始め方・コートの探し方 / 最初の用具の選び方
- 30〜50代の初心者向け。やさしく、かしこまりすぎない文体
- ルールや数字は公式団体の情報をもとにし、記事の最後に参考にした公式サイトのリンクを付ける
- 特定の施設や商品を推す内容にはしない
- 確信が持てない記述には <!-- 要確認 --> のコメントを付ける

続けて、ギアのPRガイド3本の下書きも作ってください（コート別シューズ選び / 入門パドルの選び方 / パデルラケットの選び方）。
- 選び方の基準（重さ、形、素材、価格帯）の解説を中心にする
- 商品リンクを入れる場所は {{AFFILIATE: 商品名}} という目印にしておき、まだ実際のリンクは入れない
- ページ上部に「本記事にはアフィリエイト広告（PR）を含みます」と表示する
````

**確認**: 甲林さんが本文を読み、`要確認` の箇所を公式サイトで確かめて直す（ここだけは人の確認が必要です）。

### フェーズ7: 仕上げ

````
公開前の仕上げをしてください。
- 各ページの title / description / OGP画像（サイト独自の画像。SVGから作ったPNGで可）/ canonical を設定
- robots.txt と sitemap.xml を出力
- favicon を作成（サイトのロゴマークに合わせたシンプルなもの）
- アクセス解析のタグを入れる場所を用意（Cloudflare Web Analytics か Google Analytics 4。IDは設定ファイルで後から入れる）
- Lighthouse で、パフォーマンス・アクセシビリティ・SEO を確認し、問題があれば直す
- 外部リンクがすべて target="_blank" rel="noopener noreferrer" になっているか確認
- 記事本文や要約文が1つも掲載されていないこと、画像がサーバーに保存されていないことを確認
- README.md に、運用方法（収集元の追加、競技の追加、掲載停止依頼への対応、ブロックリストの使い方）をまとめる
````

### フェーズ8（任意）: 独自ドメインをつなぐ

````
独自ドメイン courtandplay.jp（例）を GitHub Pages につなぎたいです。
- public/CNAME の作成、astro.config の site と base の変更をしてください
- 私がドメインの管理画面で設定するDNSレコードを教えてください
````

---

## 第3部 公開後にやること

### 公開直後
- [ ] Google Search Console にサイトを登録し、sitemap.xml を送信
- [ ] アクセス解析のIDを設定ファイルに入れる
- [ ] お問い合わせ用の Google フォームを作り、URLを設定ファイルに入れる
- [ ] スマホとPCの両方で全ページを確認

### 最初の1か月
- [ ] 毎朝のニュース更新が止まっていないか、週1回 GitHub の Actions タブを確認（失敗するとメールでも届く）
- [ ] 変な記事（競技と関係ない「パデル」など）が混ざっていたら、除外語を feeds.json に追加
- [ ] 収集元を少しずつ増やす（追加したら check_feeds.py で確認）

### 記事とアクセスがたまってから
- [ ] ギアガイド3本が公開されたら、Amazonアソシエイト・楽天アフィリエイト・もしもアフィリエイトに申請し、{{AFFILIATE}} の目印を実際のリンクに差し替える
- [ ] 申請前に各サービスの最新の規約を確認する（Amazonは2026年4月の改定で、独自の解説がないコンテンツへの紹介料を認めなくなっている）

### 掲載停止の依頼が来たら
1. 記事や画像の削除依頼 → 該当ドメインを `scripts/source_blocklist.txt`（記事ごと）か `scripts/image_blocklist.txt`（画像だけ）に追加してプッシュ
2. 次の自動更新（または手動実行）で反映される
3. 依頼者に対応済みと返信する

---

## 困ったとき

- **ビルドが失敗する**: Claude Code に「npm run build のエラーを直して」と伝える
- **Actions が失敗する**: Actions タブで失敗したログを開き、内容をコピーして Claude Code に貼る
- **ニュースが更新されない**: Actions の update が動いているか確認。動いていれば `python3 scripts/check_feeds.py` で収集元が生きているか確認
- **デザインを変えたい**: Claude Code に「reference/design.html から○○を変えたい」と具体的に伝える
