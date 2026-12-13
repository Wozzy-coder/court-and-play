// ガイド本文（Markdown）のコレクション。
//   src/content/guides/<slug>.md … はじめてガイド（slug は src/config/guides.ts と同じ）
//   src/content/gear/<slug>.md   … ギアのPRガイド
// draft: true のあいだは、公開サイトには「準備中」と表示し、本文は出さない。
// 手元の npm run dev では本文を表示する（確認用）。
import { defineCollection } from 'astro:content';
import { glob } from 'astro/loaders';
import { z } from 'astro/zod';

const schema = z.object({
  title: z.string(),
  description: z.string(),
  /** true のあいだは公開サイトに本文を出さない */
  draft: z.boolean().default(true),
  /** 最終更新日（YYYY-MM-DD） */
  updated: z.coerce.date().optional(),
});

export const collections = {
  guides: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/guides' }), schema }),
  gear: defineCollection({ loader: glob({ pattern: '*.md', base: './src/content/gear' }), schema }),
};
