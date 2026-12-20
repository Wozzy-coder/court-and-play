// まとめ記事（data/digests/*.json）を読み込む。フォルダが空でも動く。
import { findSport } from '../config/sports';
import collected from '../../data/items.json';
import feedConfig from '../../scripts/feeds.json';

export interface DigestItem {
  region: string;
  sport: string;
  heading: string;
  body: string;
  source: string;
  url: string;
  /** 背景・用語の解説（自社が一般知識で書く。元記事の内容ではない） */
  background: string;
  /** 初心者にとってのポイント（自社の視点） */
  takeaway: string;
  /** 媒体の条件で「見出しとリンクだけ」の項目。body は空にしてあり、トップ記事にも選ばない */
  headlineOnly: boolean;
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

// ---------------------------------------------------------------- 媒体ごとの掲載条件（feeds.json の digest_mode）

type Collected = { url: string; title: string; source: string; image?: string; digest_mode?: string };
type FeedConf = { url: string; source?: string; digest_mode?: string; link_params?: Record<string, string> };
const COLLECTED = collected as Collected[];

const hostOf = (url: string) => {
  try {
    return new URL(url).hostname.toLowerCase().replace(/^www\./, '');
  } catch {
    return '';
  }
};

/** 照合用のURL。utm_* などの計測用パラメータと # 以降を外す（collector.py の normalize_url と同じ考え方） */
export function urlKey(url: string): string {
  try {
    const u = new URL(url);
    for (const k of [...u.searchParams.keys()]) {
      if (/^(utm_|fbclid|gclid)/i.test(k)) u.searchParams.delete(k);
    }
    u.hash = '';
    return u.toString();
  } catch {
    return url;
  }
}

const BY_KEY = new Map(COLLECTED.map((i) => [urlKey(i.url), i] as const));

/** 見出しとリンクだけの媒体の host。照合できなかったときの保険（feeds.json の設定と、許可条件で決まっている媒体） */
const HEADLINE_ONLY_FEEDS = (feedConfig.feeds as FeedConf[]).filter((f) => f.digest_mode === 'headline_only');
const HEADLINE_ONLY_HOSTS = new Set(['pickleball-lab.jp', ...HEADLINE_ONLY_FEEDS.map((f) => hostOf(f.url))].filter(Boolean));
const matchesHost = (host: string, h: string) => host === h || host.endsWith(`.${h}`);
const headlineOnlyFeedFor = (host: string) => HEADLINE_ONLY_FEEDS.find((f) => matchesHost(host, hostOf(f.url)));

/** link_params を付ける（? があれば & でつなぐ。既に付いていれば付け直さない） */
function withLinkParams(url: string, params?: Record<string, string>): string {
  if (!params) return url;
  try {
    const u = new URL(url);
    for (const [k, v] of Object.entries(params)) u.searchParams.set(k, v);
    return u.toString();
  } catch {
    return url;
  }
}

/**
 * 元記事が digest_mode "headline_only" の媒体なら、まとめ記事の本文を表示せず、
 * 見出しは data/items.json の title に置き換え、媒体名と元記事リンクだけにする。
 */
function enforceSourcePolicy(item: Omit<DigestItem, 'headlineOnly'>): DigestItem {
  const known = BY_KEY.get(urlKey(item.url));
  const host = hostOf(item.url);
  const byHost = [...HEADLINE_ONLY_HOSTS].some((h) => matchesHost(host, h));
  if (known?.digest_mode !== 'headline_only' && !byHost) return { ...item, headlineOnly: false };
  const feed = headlineOnlyFeedFor(host);
  return {
    ...item,
    heading: known?.title || item.heading,
    body: '',
    background: '',
    takeaway: '',
    source: known?.source || feed?.source || item.source,
    url: known?.url || withLinkParams(item.url, feed?.link_params),
    headlineOnly: true,
  };
}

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
        background: str(i.background),
        takeaway: str(i.takeaway),
        source: str(i.source),
        url: str(i.url),
      };
    })
    .filter((i) => i.heading && isHttp(i.url))
    .map(enforceSourcePolicy)
    // 見出しだけの媒体（ピックルボール・ラボなど）はまとめ記事に載せない（2026-12-20 決定。ニュース一覧には載る）
    .filter((i) => !i.headlineOnly);
  if (items.length === 0) return null;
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
 * 元記事の画像URL。data/items.json で URL（utm などを外して照合）が一致する記事の画像URLをそのまま返す（保存・複製しない）。
 * 共通画像・画像停止の媒体などで画像が無いときは空文字。
 */
export const imageFor = (url: string): string => BY_KEY.get(urlKey(url))?.image ?? '';
