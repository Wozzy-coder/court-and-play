// 競技の定義は src/config/sports.json の1か所にまとめている（収集スクリプトも同じファイルを読む）。
// 競技を増やすときは sports.json に1件追加するだけでよい。
// 色は Tailwind のクラスではなく CSS 変数（--sport / --sport-color）で渡すので、ここに追記は要らない。
import data from './sports.json';

export interface Sport {
  /** URL（/sport/<key>/）と記事データの sport 欄に使う */
  key: string;
  label: string;
  /** 競技色（アイコン・SVG用） */
  color: string;
  /** ラベル色（白文字を載せる濃い色） */
  pillColor: string;
  /** 収集キーワード（見出しにどれかを含めばこの競技と判定） */
  keywords: string[];
}

export const SPORTS: Sport[] = data.sports;

export function findSport(key: string): Sport | undefined {
  return SPORTS.find((s) => s.key === key);
}

export function getSport(key: string): Sport {
  return findSport(key) ?? SPORTS[0];
}

/**
 * 要素に付ける style。中では次のクラスで競技色を使える:
 *   bg-(--sport) / text-(--sport) / hover:border-(--sport) / group-hover:text-(--sport) / focus-visible:outline-(--sport)
 */
export function sportStyle(sport: Sport): string {
  return `--sport: ${sport.pillColor}; --sport-color: ${sport.color};`;
}
