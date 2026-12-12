// 競技の定義はこのファイル1か所にまとめる。
// 競技を増やすときは SPORTS に1件追加するだけでよい（専用アイコンは任意。無ければ共通の形を競技色で表示）。
//   key      : URL（/sport/<key>/）と記事データの sport 欄に使う
//   keywords : 見出しからこの競技を判定する収集キーワード
// Tailwind はソース中の文字列からクラスを拾うので、クラス名は省略せずに書く。

export type SportKey = string;

export interface Sport {
  key: SportKey;
  label: string;
  /** 競技色（アイコン・SVG用） */
  color: string;
  /** ラベル色（白文字を載せる濃い色） */
  pillColor: string;
  /** 収集キーワード（見出しにどれかを含めばこの競技と判定） */
  keywords: string[];
  classes: {
    pillBg: string;
    text: string;
    groupHoverText: string;
    hoverBorder: string;
    focusOutline: string;
  };
}

export const SPORTS: Sport[] = [
  {
    key: 'pickleball',
    label: 'ピックルボール',
    color: '#C4673F',
    pillColor: '#994621',
    keywords: ['ピックルボール', 'ピックル', 'pickleball'],
    classes: {
      pillBg: 'bg-terracotta-pill',
      text: 'text-terracotta-pill',
      groupHoverText: 'group-hover:text-terracotta-pill',
      hoverBorder: 'hover:border-terracotta-pill',
      focusOutline: 'focus-visible:outline-terracotta-pill',
    },
  },
  {
    key: 'padel',
    label: 'パデル',
    color: '#5B7C8D',
    pillColor: '#426373',
    keywords: ['パデル', 'padel'],
    classes: {
      pillBg: 'bg-blue-pill',
      text: 'text-blue-pill',
      groupHoverText: 'group-hover:text-blue-pill',
      hoverBorder: 'hover:border-blue-pill',
      focusOutline: 'focus-visible:outline-blue-pill',
    },
  },
  {
    key: 'beach-tennis',
    label: 'ビーチテニス',
    color: '#6B826E',
    pillColor: '#4B624E',
    keywords: ['ビーチテニス', 'beach tennis', 'beachtennis'],
    classes: {
      pillBg: 'bg-sage-pill',
      text: 'text-sage-pill',
      groupHoverText: 'group-hover:text-sage-pill',
      hoverBorder: 'hover:border-sage-pill',
      focusOutline: 'focus-visible:outline-sage-pill',
    },
  },
  {
    key: 'squash',
    label: 'スカッシュ',
    color: '#B88D46',
    pillColor: '#7A5B22',
    keywords: ['スカッシュ', 'squash'],
    classes: {
      pillBg: 'bg-mustard-pill',
      text: 'text-mustard-pill',
      groupHoverText: 'group-hover:text-mustard-pill',
      hoverBorder: 'hover:border-mustard-pill',
      focusOutline: 'focus-visible:outline-mustard-pill',
    },
  },
];

export function findSport(key: string): Sport | undefined {
  return SPORTS.find((s) => s.key === key);
}

export function getSport(key: string): Sport {
  return findSport(key) ?? SPORTS[0];
}
