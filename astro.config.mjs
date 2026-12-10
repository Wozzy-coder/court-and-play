// @ts-check
import { defineConfig } from 'astro/config';
import tailwindcss from '@tailwindcss/vite';
import sitemap from '@astrojs/sitemap';

// ---------------------------------------------------------------
// サイトURLはここで1か所だけ設定する。
// 公開先が決まったら SITE と BASE を書き換える。
//   GitHub Pages の場合: SITE = 'https://ユーザー名.github.io', BASE = '/court-and-play'
//   独自ドメインの場合:   SITE = 'https://courtandplay.jp',   BASE = '/'
// ---------------------------------------------------------------
const SITE = 'https://username.github.io';
const BASE = '/court-and-play';

// https://astro.build/config
export default defineConfig({
  site: SITE,
  base: BASE,
  trailingSlash: 'always',
  integrations: [sitemap()],
  vite: {
    plugins: [tailwindcss()],
  },
});
