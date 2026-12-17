// サイト内リンクを作る。base（今は / 。サブディレクトリで公開するときは /court-and-play など）は astro.config の設定から自動で付く。

const BASE = import.meta.env.BASE_URL.replace(/\/$/, '');

/** '/news/' → '/news/'（base が /court-and-play なら '/court-and-play/news/'） */
export function url(path: string): string {
  return `${BASE}${path.startsWith('/') ? path : `/${path}`}`;
}

export const paths = {
  home: () => url('/'),
  news: () => url('/news/'),
  events: () => url('/events/'),
  gear: () => url('/gear/'),
  sport: (key: string) => url(`/sport/${key}/`),
  sportNews: (key: string) => url(`/sport/${key}/news/`),
  guide: (slug: string) => url(`/guide/${slug}/`),
  prGuide: (slug: string) => url(`/gear/${slug}/`),
  digests: () => url('/digest/'),
  digest: (id: string) => url(`/digest/${id}/`),
  about: () => url('/about/'),
  contact: () => url('/contact/'),
  takedown: () => url('/takedown/'),
  privacy: () => url('/privacy/'),
};
