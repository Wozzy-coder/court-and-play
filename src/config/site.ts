// サイト全体の設定。公開後に差し替える値はここにまとめる。

export const SITE = {
  name: 'Spolynk News',
  /** 読み方（about などで案内する） */
  nameKana: 'スポリンク ニュース',
  tagline: '大人のための新しいスポーツメディア',
  description:
    'ピックルボール、パデル、ビーチテニス、スカッシュのニュース・大会情報・新製品情報をまとめて届ける、大人のための新しいスポーツメディア。',

  /** お問い合わせ用 Google フォームのURL。空のあいだは「準備中」と表示する */
  contactFormUrl: '',
  /** 掲載停止のご依頼用フォームのURL。空なら contactFormUrl を使う */
  takedownFormUrl: '',

  /** 自動更新の頻度の説明（about・掲載停止のページに表示）。.github/workflows/update.yml と合わせる */
  updateSchedule: '1時間ごと',
  /** 1ページあたりのニュース件数 */
  pageSize: 30,

  /**
   * アクセス解析。使うものの ID を入れると、全ページの <head> にタグが入る（空のあいだは何も入らない）。
   * どちらか一方で十分。両方入れると両方のタグが入る。
   */
  analytics: {
    /** Cloudflare Web Analytics のトークン（ダッシュボードの「JS Snippet」にある token の値） */
    cloudflareToken: '',
    /** Google Analytics 4 の測定ID（例: G-XXXXXXXXXX） */
    ga4MeasurementId: '',
  },
};
