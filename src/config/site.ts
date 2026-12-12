// サイト全体の設定。公開後に差し替える値はここにまとめる。

export const SITE = {
  name: 'COURT & PLAY',
  tagline: '大人のための新しいスポーツメディア',
  description:
    'ピックルボール、パデル、ビーチテニス、スカッシュのニュース・大会情報・新製品情報をまとめて届ける、大人のための新しいスポーツメディア。',

  /** お問い合わせ用 Google フォームのURL。空のあいだは「準備中」と表示する */
  contactFormUrl: '',
  /** 掲載停止のご依頼用フォームのURL。空なら contactFormUrl を使う */
  takedownFormUrl: '',

  /** 自動更新の時刻（日本時間）。表示用 */
  updateTimes: ['7:00', '18:00'],
  /** 1ページあたりのニュース件数 */
  pageSize: 30,
};
