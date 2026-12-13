// まとめ記事（data/digests/*.json）を読み込む。フォルダが空でも動く。
import { findSport } from '../config/sports';
import collected from '../../data/items.json';

export interface DigestItem {
  region: string;
  sport: string;
  heading: string;
  body: string;
  source: string;
  url: string;
}

export interface Digest {
  id: string;
  slot: 'am' | 'pm' | string;
  published: string;
  title: string;
  intro: string;
  ai_generated: boolean;
  items: DigestItem[];
}

const files = import.meta.glob<unknown>('../../data/digests/*.json', { eager: true, import: 'default' });

const str = (v: unknown) => (typeof v === 'string' ? v.trim() : '');
const isHttp = (u: string) => /^https?:\/\//.test(u);

/** 形式が崩れたファイルや項目は表示しない（ビルドを止めない） */
function normalize(raw: unknown, file: string): Digest | null {
  if (!raw || typeof raw !== 'object') return null;
  const d = raw as Record<string, unknown>;
  const fallbackId = file.split('/').pop()!.replace(/\.json$/, '');
  const id = (str(d.id) || fallbackId).replace(/[^A-Za-z0-9_-]/g, '');
  const published = str(d.published);
  const title = str(d.title);
  if (!id || !title || Number.isNaN(Date.parse(published))) {
    console.warn(`[digests] 読み込めないまとめ記事をスキップしました: ${file}`);
    return null;
  }
  const items = (Array.isArray(d.items) ? d.items : [])
    .map((x) => {
      const i = (x ?? {}) as Record<string, unknown>;
      return {
        region: str(i.region) || 'jp',
        sport: str(i.sport),
        heading: str(i.heading),
        body: str(i.body),
        source: str(i.source),
        url: str(i.url),
      };
    })
    .filter((i) => i.heading && isHttp(i.url));
  return {
    id,
    slot: str(d.slot),
    published,
    title,
    intro: str(d.intro),
    ai_generated: d.ai_generated !== false,
    items,
  };
}

const ALL: Digest[] = Object.entries(files)
  .map(([file, raw]) => normalize(raw, file))
  .filter((d): d is Digest => d !== null)
  .sort((a, b) => Date.parse(b.published) - Date.parse(a.published));

/** 新しい順 */
export function getDigests(): Digest[] {
  return ALL;
}

export function getLatestDigest(): Digest | undefined {
  return ALL[0];
}

/** 日本 → 海外の順に分ける */
export function groupByRegion(items: DigestItem[]) {
  return [
    { key: 'jp', label: '日本', items: items.filter((i) => i.region === 'jp') },
    { key: 'overseas', label: '海外', items: items.filter((i) => i.region !== 'jp') },
  ].filter((g) => g.items.length > 0);
}

/** 2026-12-14T09:00:00+09:00 → 2026.12.14（日本時間） */
export function formatDigestDate(published: string): string {
  const d = new Date(Date.parse(published) + 9 * 3600 * 1000);
  const p = (n: number) => String(n).padStart(2, '0');
  return `${d.getUTCFullYear()}.${p(d.getUTCMonth() + 1)}.${p(d.getUTCDate())}`;
}

export function slotLabel(slot: string): string {
  return slot === 'am' ? '朝のまとめ' : slot === 'pm' ? '夕方のまとめ' : 'まとめ';
}

/** 競技キーが分からないときは undefined（ラベルを出さない） */
export const digestSport = (key: string) => findSport(key);

// ---------------------------------------------------------------- 新聞風レイアウト用

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

/** 2026-12-14T09:00:00+09:00 → 2026年12月14日（月）（日本時間） */
export function newspaperDate(published: string): string {
  const d = new Date(Date.parse(published) + 9 * 3600 * 1000);
  return `${d.getUTCFullYear()}年${d.getUTCMonth() + 1}月${d.getUTCDate()}日（${WEEKDAYS[d.getUTCDay()]}）`;
}

/** am → 朝刊、pm → 夕刊 */
export function editionLabel(slot: string): string {
  return slot === 'am' ? '朝刊' : slot === 'pm' ? '夕刊' : '';
}

export const regionLabel = (region: string) => (region === 'jp' ? '国内' : '海外');

/** 本文（自社が書いた文章）の最初の n 文 */
export function leadSentences(body: string, n = 3): string {
  const sentences = body.replace(/\s*\n+\s*/g, '').match(/[^。！？]+[。！？]?/g) ?? [];
  return sentences.slice(0, n).join('');
}

/** まとめ記事の中の位置（1から）。記事内リンク #item-番号 に使う */
export const itemAnchor = (n: number) => `item-${n}`;

/**
 * 元記事の画像URL。data/items.json で URL が一致する記事の画像URLをそのまま返す（保存・複製しない）。
 * 共通画像・画像停止の媒体などで画像が無いときは空文字。
 */
const IMAGE_BY_URL = new Map(
  (collected as { url: string; image?: string; source_url?: string }[])
    .filter((i) => i.image)
    .map((i) => [i.url, i.image!] as const),
);
export const imageFor = (url: string): string => IMAGE_BY_URL.get(url) ?? '';
