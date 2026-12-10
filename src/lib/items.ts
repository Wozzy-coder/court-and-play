import sample from '../data/sample.json';
import type { SportKey } from '../config/sports';

export type Category = 'news' | 'event' | 'gear' | 'facility' | 'overseas';

/** 外部記事1件。見出し・リンク・媒体名・日付・画像URLのみを扱う（本文・要約は持たない）。 */
export interface Item {
  title: string;
  url: string;
  source: string;
  /** YYYY-MM-DD */
  date: string;
  sport: SportKey;
  category: Category;
  /** 元サイトのOGP画像URL。無ければ空文字 */
  image: string;
  sample?: boolean;
}

export const CATEGORY_LABELS: Record<Category, string> = {
  news: 'ニュース',
  event: 'イベント',
  gear: 'ギア',
  facility: '施設',
  overseas: '海外',
};

/** 2026-07-10 → 2026.07.10 */
export function formatDate(date: string): string {
  return date.slice(0, 10).replaceAll('-', '.');
}

/** 新しい順に並べた全記事（現段階では仮データ） */
export function getItems(): Item[] {
  return (sample as Item[]).slice().sort((a, b) => b.date.localeCompare(a.date));
}

/**
 * トップページの各枠を決める（仮の選び方。フェーズ4で本番ルールにする）。
 * 主役1件＋サブ3件（できるだけ別競技）は重複させず、最新ニュースはその残り。
 */
export function getTopSections(items: Item[]) {
  const [lead, ...rest] = items;
  const subs: Item[] = [];
  const usedSports = new Set<string>(lead ? [lead.sport] : []);
  for (const item of rest) {
    if (subs.length >= 3) break;
    if (!usedSports.has(item.sport)) {
      subs.push(item);
      usedSports.add(item.sport);
    }
  }
  for (const item of rest) {
    if (subs.length >= 3) break;
    if (!subs.includes(item)) subs.push(item);
  }
  subs.sort((a, b) => b.date.localeCompare(a.date));

  const top = new Set([lead, ...subs]);
  return {
    lead,
    subs,
    latest: items.filter((i) => !top.has(i)).slice(0, 6),
    events: items.filter((i) => i.category === 'event').slice(0, 4),
    gear: items.filter((i) => i.category === 'gear').slice(0, 3),
  };
}
