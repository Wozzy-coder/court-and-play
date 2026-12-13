// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import fs from 'node:fs';
import sitemap from '@astrojs/sitemap';
import { satteri } from '@astrojs/markdown-satteri';
import { externalLinks, affiliateSlots, stripComments } from './src/lib/markdown-plugins.mjs';

// ---------------------------------------------------------------
// サイトURLはここで1か所だけ設定する。
// 公開先が決まったら SITE と BASE を書き換える。
//   GitHub Pages の場合: SITE = 'https://wozzy-coder.github.io', BASE = '/court-and-play'
//   独自ドメインの場合:   SITE = 'https://（サブドメイン）.wozzy.jp', BASE = '/'
// scripts/collector.py もこの2行を読んで、収集ボットの連絡先URLを作る（書式を変えないこと）。
// ---------------------------------------------------------------
const SITE = 'https://wozzy-coder.github.io';
const BASE = '/court-and-play';

// 本文が準備中（noindex）のページはサイトマップに載せない。本文を公開したら、ここから外す。
// まとめ記事がまだ1本も無いあいだは、一覧ページ（noindex）をサイトマップに載せない。
const HAS_DIGESTS = fs.existsSync('data/digests') && fs.readdirSync('data/digests').some((f) => f.endsWith('.json'));

const DRAFT_PAGES = [
  '/gear/court-shoes/',
  '/gear/pickleball-paddle/',
  '/gear/padel-racket/',
];

// https://astro.build/config
export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'always',
  integrations: [
    sitemap({
      filter: (page) =>
        !DRAFT_PAGES.some((p) => page.endsWith(`${BASE}${p}`)) &&
        (HAS_DIGESTS || !page.endsWith(`${BASE}/digest/`)),
    }),
  ],
  markdown: {
    // ガイド本文の外部リンクに target/rel を付け、{{AFFILIATE: …}} の目印を枠で表示し、HTMLコメント（編集メモ）を出力しない
    processor: satteri({ hastPlugins: [externalLinks, affiliateSlots, stripComments] }),
  },
  vite: {
    plugins: [tailwindcss()],
  },
});
