import collected from '../../data/items.json';
import sample from '../data/sample.json';
import { SPORTS, findSport, type Sport } from '../config/sports';

export type Category = 'news' | 'event' | 'gear' | 'facility' | 'overseas';

/** 外部記事1件。見出し・リンク・媒体名・日付・画像URLのみを扱う（本文・要約は持たない）。 */
export interface Item {
  title: string;
  url: string;
  source: string;
  /** 公開日時（ISO 8601。例: 2026-12-12T07:00:00+09:00 または 2026-12-12） */
  date: string;
  /** src/config/sports.ts の key */
  sport: string;
  category: Category;
  /** 元サイトのOGP画像URL。無ければ空文字 */
  image: string;
  sample?: boolean;
  id?: string;
  /** Googleニュース経由の記事の、元媒体のURL */
  source_url?: string;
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

/**
 * 新しい順に並べた全記事。scripts/collector.py が作った data/items.json を読む。
 * まだ1件も収集していないときだけ、src/data/sample.json（sample フラグ付きの実在記事）を使う。
 * 未定義の競技の記事は除く。
 */
export function getItems(): Item[] {
  const source = (collected as Item[]).length > 0 ? (collected as Item[]) : (sample as Item[]);
  return source
    .filter((i) => findSport(i.sport))
    .sort((a, b) => toTime(b.date) - toTime(a.date));
}

function toTime(date: string): number {
  const t = Date.parse(date.length === 10 ? `${date}T00:00:00+09:00` : date);
  return Number.isNaN(t) ? 0 : t;
}

export function filterBySport(items: Item[], sportKey: string): Item[] {
  return items.filter((i) => i.sport === sportKey);
}

/** 記事が1件以上ある競技だけ（sports.ts の並び順のまま） */
export function getActiveSports(items: Item[] = getItems()): Sport[] {
  const used = new Set(items.map((i) => i.sport));
  return SPORTS.filter((s) => used.has(s.key));
}

export const getEvents = (items: Item[]) => items.filter((i) => i.category === 'event');
export const getGear = (items: Item[]) => items.filter((i) => i.category === 'gear');

const DAY = 24 * 60 * 60 * 1000;
/** 主役記事を選ぶ対象期間 */
const LEAD_WINDOW_DAYS = 7;
/** サブ記事で別の競技を探す範囲（新しい順にこの件数まで） */
const SUB_DIVERSITY_RANGE = 10;

const JAPANESE = /[\u3040-\u30ff\u4e00-\u9fff]/; // ひらがな・カタカナ・漢字

/** 見出しが日本語の記事か（英語など、日本語を含まない見出しは false） */
export function isJapanese(item: Item): boolean {
  return JAPANESE.test(item.title);
}

/**
 * 主役記事（編集者がいないので自動で選ぶ）
 *  1. 直近7日以内の日本語の記事のうち、画像がある最新の1件
 *  2. 無ければ、直近7日以内の日本語の最新記事（画像なし表示）
 *  3. 直近7日以内に日本語の記事が無いときだけ、英語など海外の記事から同じ順で選ぶ
 *  4. 7日以内の記事が1件も無ければ、全体の最新記事
 * items は新しい順に並んでいること。
 */
export function pickLead(items: Item[], now = Date.now()): Item | undefined {
  const recent = items.filter((i) => now - toTime(i.date) <= LEAD_WINDOW_DAYS * DAY);
  const pick = (list: Item[]) => list.find((i) => i.image) ?? list[0];
  return pick(recent.filter(isJapanese)) ?? pick(recent) ?? items[0];
}

/** サブ記事：主役を除いた最新3件。新しいほうから一定の範囲内で、できるだけ別の競技を混ぜる */
export function pickSubs(items: Item[], lead: Item | undefined, count = 3): Item[] {
  const rest = items.filter((i) => i !== lead);
  const range = rest.slice(0, SUB_DIVERSITY_RANGE);
  const subs: Item[] = [];
  const used = new Set<string>(lead ? [lead.sport] : []);
  for (const item of range) {
    if (subs.length >= count) break;
    if (!used.has(item.sport)) {
      subs.push(item);
      used.add(item.sport);
    }
  }
  for (const item of rest) {
    if (subs.length >= count) break;
    if (!subs.includes(item)) subs.push(item);
  }
  return subs.sort((a, b) => toTime(b.date) - toTime(a.date));
}

/**
 * トップページ・競技別ページの各枠を決める。
 * 同じ記事が複数の枠に出ないよう、主役 → サブ → 大会 → ギア → 最新ニュース の順に割り当てる。
 */
export function getTopSections(items: Item[], now = Date.now()) {
  const lead = pickLead(items, now);
  const subs = pickSubs(items, lead);
  const used = new Set<Item>([...(lead ? [lead] : []), ...subs]);
  const take = (list: Item[], n: number) => {
    const picked = list.filter((i) => !used.has(i)).slice(0, n);
    picked.forEach((i) => used.add(i));
    return picked;
  };
  const events = take(getEvents(items), 4);
  const gear = take(getGear(items), 3);
  const latest = take(items, 6);
  return { lead, subs, latest, events, gear };
}
