// robots.txt。サイトマップの場所を知らせる。
// 注意: 検索エンジンが読むのはドメイン直下の robots.txt だけ。GitHub Pages の
// https://wozzy-coder.github.io/court-and-play/ のあいだは /court-and-play/robots.txt になるので効かず、
// 独自のサブドメインに移したときから有効になる（サイトマップは Search Console から登録すれば読まれる）。
import type { APIRoute } from 'astro';

export const GET: APIRoute = ({ site }) => {
  const base = import.meta.env.BASE_URL.replace(/\/$/, '');
  const sitemap = new URL(`${base}/sitemap.xml`, site).href;
  return new Response(`User-agent: *\nAllow: /\n\nSitemap: ${sitemap}\n`, {
    headers: { 'Content-Type': 'text/plain; charset=utf-8' },
  });
};
