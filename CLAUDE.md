# Spolynk News（スポリンク ニュース）

## サイト概要
- ピックルボール、パデル、ビーチテニス、スカッシュのニュース・大会情報・新製品情報を自動収集して掲載する、日本語の独立メディア
- 読者は30〜50代の初心者。トーンは落ち着いた大人のライフスタイル誌
- 運営者は毎日の更新作業をしない。ニュースの収集・掲載・並び順はすべて自動

## 技術
- Astro（静的サイト生成）+ Tailwind CSS
- ニュース収集は Python（scripts/collector.py）。結果は data/items.json に保存し、Astro がビルド時に読み込む
- 公開先は https://news.spolynks.com/ （GitHub Pages の独自ドメイン。astro.config.mjs は SITE='https://news.spolynks.com'、BASE='/'）
- まとめ記事は data/digests/<id>.json に、毎日9時ごろと18時ごろの1日2回、別の仕組みで自動追加される。サイトはビルド時に読んで表示するだけ（最新1本をトップの一番上に、過去分は /digest/）。AIが作成した記事には冒頭に注意書きを出す
- まとめ記事の各項目は body（ニュースの要点）に加えて background（背景・用語の解説）と takeaway（初心者のポイント）を持てる。どちらも自社が一般知識で書く文章で、元記事の内容ではない。見出しだけの媒体（digest_mode "headline_only"）の記事はまとめ記事に載せない（src/lib/digests.ts で除外）
- GitHub Actions（.github/workflows/update.yml）で毎時5分ごろに収集し、記事が増えたときだけビルド→公開する。日本時間7時・18時は記事が増えていなくてもビルド→公開する（主役記事の「直近7日」を更新するため）
- GitHub の schedule は遅れや取りこぼしがあるため、外部サービス（cron-job.org）からも毎時5分に workflow_dispatch（mode=scheduled）で起動する。mode=scheduled は schedule と同じ動き、mode=manual（既定）は必ず公開

## デザイン
- reference/design.html が確定デザイン。余白・レイアウトはこれに合わせる（色・書体は下の指定を優先する）
- 色・書体はすべて src/styles/global.css のテーマ変数で管理する
- 色: ページ背景 #FFFFFF / カード・区切りの背景 #F5F5F4 / 本文 #1A1A1A / 補足文字 #5C5C5C / 罫線 #E5E5E5
- ヘッダー（上段・サブナビとも）とフッター: 背景 #111111、文字は白、補足はグレー #A3A3A3。サブナビの選択中は白の下線
- 文字のコントラストは白地・黒地とも WCAG AA（4.5:1）以上にする
- 競技色: ピックルボール #C4673F（ラベル #994621）、パデル #5B7C8D（#426373）、ビーチテニス #6B826E（#4B624E）、スカッシュ #B88D46（#7A5B22）
- ロゴ: ヘッダーとフッターは public/brand/logo-dark.png（題字ロゴ、黒地用に白抜き）。ファビコンは SN マーク（favicon.ico / favicon-16.png は穴なしの簡略版 / favicon-32.png / apple-touch-icon.png / icon-192・512.png）。元画像は scripts/brand/source/
- 書体: 見出し・本文とも Noto Sans JP（Google Fonts）。見出しは太さ700、本文は400。それ以外の太さは読み込まない

## 守るべきルール（著作権・規約）
- 外部記事は「見出し・リンク・媒体名・日付・画像URL」だけを掲載する
- 外部記事の文章は転載しない。自社のまとめ記事は見出しと概要文を材料に自分の言葉で書き、媒体名と元記事リンクを付ける
- フィードの概要文は data/items.json の summary に先頭200字まで保存するが、まとめ記事の材料にするだけでサイトには表示しない
- 記事画像（OGP画像）は自サイトに保存・複製しない。元サイトの画像URLを `<img>` タグで直接表示する
- 画像には必ず元記事へのリンクを付け、近くに媒体名を表示する
- 画像が無い・読み込めない場合は、競技色の幾何学SVGアイコン（背景 #F5F5F4）を表示する
- 外部リンクは `target="_blank" rel="noopener noreferrer"`
- RSS/Atomなど公開フィードだけから収集する。robots.txt で禁止されているページは取得しない
- アフィリエイトや広告を含むページ・枠には「PR」を表示する
- 掲載停止の依頼窓口を必ず用意する
- 自社取り扱い商品の紹介には「広告」ラベルと代理店であることの表示を必ず付ける。おすすめ理由は実際の使用感と公式スペックに基づくことだけを書く
  - GRUVN（運営会社が国内代理店）の取り扱いモデルは src/data/products/gruvn.json。published: true のものだけ、GRÜVN の紹介記事（/gear/gruvn/、本文は src/content/gear/gruvn.md）の「取り扱いモデル」枠に表示する。1件も無いあいだは枠ごと出さない
  - 使用感を確かめるまでは spec_point（公式スペックから言えること）だけを書き、author_reason は空にする

## 媒体ごとの掲載条件
- ピックルボール・ラボ：見出し・媒体名・日付・画像のみ。要約は保存も表示もしない。まとめ記事でも見出しとリンクだけ。リンクに utm_source=court-and-play&utm_medium=referral を付ける（2026-12-14 許可）
  - 設定は scripts/feeds.json の link_params / store_summary: false / digest_mode: "headline_only"。表示側の強制は src/lib/digests.ts

## 開発の進め方
- 開発PCはWindows（PowerShell）。ローカルでは `python` コマンドを使う（GitHub Actions上では `python3` でよい）
- 変更のたびに `npm run build` が通ることを確認する
- ダミーの記事データには、実在しないニュースを書かない（sample フラグを付けた実在記事のみ）
