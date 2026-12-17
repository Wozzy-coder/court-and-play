// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { externalLinks, affiliateSlots, stripComments, hidePendingPickups, illustrations } from './src/lib/markdown-plugins.mjs';

// ---------------------------------------------------------------
// サイトURLはここで1か所だけ設定する。
// 公開先が決まったら SITE と BASE を書き換える。
//   独自ドメイン（現在）: SITE = 'https://news.spolynks.com', BASE = '/'
//   GitHub Pages の既定URLに戻す場合: SITE = 'https://wozzy-coder.github.io', BASE = '/court-and-play'
// scripts/collector.py もこの2行を読んで、収集ボットの連絡先URLを作る（書式を変えないこと）。
// ---------------------------------------------------------------
const SITE = 'https://news.spolynks.com';
const BASE = '/';

// 本文が準備中（noindex）のページはサイトマップに載せない。本文を公開したら、ここから外す。
// @astrojs/sitemap は sitemap-index.xml を作る。分かりやすい sitemap.xml という名前でも置く（中身は同じ）。
const sitemapAlias = {
  name: 'sitemap-alias',
  hooks: {
    'astro:build:done': ({ dir }) => {
      const index = new URL('sitemap-index.xml', dir);
      if (fs.existsSync(index)) fs.copyFileSync(index, new URL('sitemap.xml', dir));
    },
  },
};

// まとめ記事がまだ1本も無いあいだは、一覧ページ（noindex）をサイトマップに載せない。
const HAS_DIGESTS = fs.existsSync('data/digests') && fs.readdirSync('data/digests').some((f) => f.endsWith('.json'));

// 検索に出さないページ（下書きのガイドなど）。公開したら外す。
const DRAFT_PAGES = [];
const BASE_PATH = BASE.replace(/\/$/, ''); // '/' → ''、'/court-and-play' → そのまま

// https://astro.build/config
export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) =>
        !DRAFT_PAGES.some((p) => page.endsWith(`${BASE_PATH}${p}`)) &&
        (HAS_DIGESTS || !page.endsWith(`${BASE_PATH}/digest/`)),
    }),
    sitemapAlias, // sitemap() の後に置く（sitemap-index.xml ができてから複製する）
  ],
  markdown: {
    // ガイド本文の外部リンクに target/rel を付け、{{AFFILIATE: …}} の目印を枠で表示し、HTMLコメント（編集メモ）を出力しない
    processor: satteri({ hastPlugins: [hidePendingPickups, illustrations, externalLinks, affiliateSlots, stripComments] }),
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
