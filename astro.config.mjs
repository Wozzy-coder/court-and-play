// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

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
const DRAFT_PAGES = [
  '/guide/pickleball/',
  '/guide/padel/',
  '/guide/getting-started/',
  '/guide/equipment/',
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
      filter: (page) => !DRAFT_PAGES.some((p) => page.endsWith(`${BASE}${p}`)),
    }),
  ],
  vite: {
    plugins: [tailwindcss()],
  },
});
