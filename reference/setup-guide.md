# COURT & PLAY 準備の手順書（Claude Codeを起動するまで）

作成: 2026-12-09

この手順書は、立ち上げ手順書（launch-guide.md）の「第1部 1-2. 作業フォルダを作る」を代わりに済ませるためのものです。
必要なファイルはすでに1つのzipにまとめてあるので、ダウンロードして展開するだけで準備が終わります。

---

## 1. zipの中身

`court-and-play-starter.zip` を展開すると、次の形になります。

```
court-and-play/
└── reference/
    ├── design.html       … 確定したv4デザイン（BBC風）。スレッドに貼ってもらったHTMLをそのまま保存
    ├── collector.py      … ニュース収集スクリプトの試作版
    ├── feeds.json        … 収集元とキーワードの設定（試作版）
    ├── launch-guide.md   … 立ち上げ手順書（Claude Codeへの指示文つき）
    └── setup-guide.md    … この手順書
```

design.html を自分で保存したり、collector.py と feeds.json を個別にダウンロードしたりする必要はありません。

---

## 2. zipをダウンロードする

1. このスレッドに添付した `court-and-play-starter.zip` を開き、ダウンロードする
2. 「ダウンロード」フォルダに保存されたことを確認する

---

## 3. 置き場所を決めて展開する

どこに置いてもよいですが、迷ったらホームフォルダ直下の `Projects` フォルダをおすすめします。以下はその前提です。

### Macの場合

1. Finderで「ダウンロード」フォルダを開き、`court-and-play-starter.zip` をダブルクリックして展開する
2. 展開されてできた `court-and-play` フォルダを、ホームフォルダの `Projects` フォルダ（無ければ作る）へドラッグして移動する

ターミナルで行う場合は、次をそのまま貼り付けて実行します。

```
mkdir -p ~/Projects
cd ~/Projects
unzip ~/Downloads/court-and-play-starter.zip
```

### Windowsの場合

1. エクスプローラーで「ダウンロード」フォルダを開き、zipを右クリックして「すべて展開」を選ぶ
2. 展開先を `C:\Users\（ユーザー名）\Projects` にする

---

## 4. 中身を確認する

ターミナルで次を実行し、5つのファイル名が表示されればOKです。

```
cd ~/Projects/court-and-play
ls reference
```

表示例:

```
collector.py  design.html  feeds.json  launch-guide.md  setup-guide.md
```

念のため `reference/design.html` をダブルクリックしてブラウザで開き、確定デザイン（COURT & PLAY のトップページ）が表示されることも確認してください。
画像の一部が表示されないのは、Stitchのダミー画像のためで問題ありません。本番ではClaude Codeがこれを消します。

---

## 5. Claude Codeを起動する

```
cd ~/Projects/court-and-play
claude
```

起動したら、launch-guide.md の「第1部 1-3. GitHubにリポジトリを作る」がまだなら先に済ませ、
そのあと「第2部 フェーズ0」の指示文を貼り付けて始めます。

---

## うまくいかないとき

| 症状 | 対処 |
| --- | --- |
| `unzip: cannot find` と出る | zipの保存先がダウンロードフォルダ以外。Finderでzipの場所を確認し、パスを置き換える |
| `court-and-play/court-and-play/reference` のように二重になった | 内側の `court-and-play` フォルダを使う（外側は削除してよい） |
| `claude: command not found` | Claude Codeが未インストール。インストール後にターミナルを開き直す |
| design.html が真っ白 | インターネットに接続されているか確認（書体とTailwindをネットから読み込むため） |
