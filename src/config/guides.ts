// はじめてガイドと、ギアのPRガイドの一覧（カード表示用）。
// 本文は src/content/guides/ と src/content/gear/ の Markdown。

export interface BeginnerGuide {
  slug: string;
  number: string;
  title: string;
  description: string;
  /** カードのアクセント色に使う競技 */
  accent: string;
}

export const BEGINNER_GUIDES: BeginnerGuide[] = [
  {
    slug: 'pickleball',
    number: '01',
    title: 'ピックルボールとは',
    description: '基本ルールと、初日からラリーが続きやすい魅力を解説。',
    accent: 'pickleball',
  },
  {
    slug: 'padel',
    number: '02',
    title: 'パデルとは',
    description: 'ガラス壁を使う楽しさと、基本は2対2のダブルスで楽しむ社交的な魅力。',
    accent: 'padel',
  },
  {
    slug: 'getting-started',
    number: '03',
    title: '始め方・コート探し',
    description: 'レンタル付きの体験会や、通いやすい施設の見つけ方。',
    accent: 'beach-tennis',
  },
  {
    slug: 'equipment',
    number: '04',
    title: '最初の用具の選び方',
    description: 'パドルやラケットの重さの目安と、シューズ選びの基準。',
    accent: 'squash',
  },
];

export interface PrGuide {
  slug: string;
  title: string;
  description: string;
  /** 対象競技。省略時は競技横断 */
  sport?: string;
  /** 自社取り扱い商品の紹介記事。「PR」の代わりに「広告」と、販売する立場であることを表示する */
  ownProduct?: boolean;
}

export const PR_GUIDES: PrGuide[] = [
  {
    slug: 'court-shoes',
    title: 'コート別シューズ選び',
    description: '人工芝のパデルとハードコートのピックルボール、それぞれに合う足元の基準。',
  },
  {
    slug: 'pickleball-paddle',
    title: '入門パドルの選び方',
    description: '重さ・形・素材・価格帯から、最初の1本を選ぶための基準を解説。',
    sport: 'pickleball',
  },
  {
    slug: 'gruvn',
    title: 'GRÜVN のパドル4モデル比較',
    description: '当社取り扱いの4モデルを、形・芯材・振りやすさの違いから整理。',
    sport: 'pickleball',
    ownProduct: true,
  },
  {
    slug: 'padel-racket',
    title: 'パデルラケットの選び方',
    description: '形状や重さの違いと、初めてのダブルスでも扱いやすいラケットの基準。',
    sport: 'padel',
  },
];
