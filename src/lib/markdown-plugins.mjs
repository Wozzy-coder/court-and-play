// ガイド本文（Markdown）用の hast プラグイン。Astro 7 の標準 Markdown 処理系（Sätteri）で使う。
import fs from 'node:fs';
import { defineHastPlugin } from 'satteri';

/** 外部リンクに target="_blank" rel="noopener noreferrer" を付ける */
export const externalLinks = defineHastPlugin({
  name: 'external-links',
  element: {
    filter: ['a'],
    visit(node, ctx) {
      const href = String(node.properties?.href ?? '');
      if (/^https?:\/\//.test(href)) {
        ctx.setProperty(node, 'target', '_blank');
        ctx.setProperty(node, 'rel', ['noopener', 'noreferrer']);
      }
    },
  },
});

/**
 * 「{{AFFILIATE: 商品名}}」だけの段落を、商品リンクを入れる場所の目印として枠付きで表示する。
 * 実際のリンクに置き換えたら、目印は本文から消える。
 */
const MARK = /^\s*\{\{AFFILIATE:\s*(.+?)\s*\}\}\s*$/;
export const affiliateSlots = defineHastPlugin({
  name: 'affiliate-slots',
  element: {
    filter: ['p'],
    visit(node, ctx) {
      const m = MARK.exec(ctx.textContent(node));
      if (!m) return;
      ctx.setProperty(node, 'className', ['affiliate-slot']);
      ctx.setField(node, 'children', [{ type: 'text', value: `商品リンク予定：${m[1]}` }]);
    },
  },
});

/**
 * 本文中の HTML コメント（<!-- 要確認: … --> などの編集メモ）を公開ページの HTML に出さない。
 * メモは Markdown ファイルにだけ残る。
 */
const COMMENT_ONLY = /^\s*(<!--[\s\S]*?-->\s*)+$/;
const COMMENT_ANY = /<!--[\s\S]*?-->/g;
export const stripComments = defineHastPlugin({
  name: 'strip-comments',
  comment(node, ctx) {
    ctx.removeNode(node);
  },
  raw(node, ctx) {
    const value = String(node.value ?? '');
    if (COMMENT_ONLY.test(value)) ctx.removeNode(node);
    else if (COMMENT_ANY.test(value)) ctx.setField(node, 'value', value.replace(COMMENT_ANY, ''));
  },
});

/**
 * 見出しに「ピックアップ枠」とある節（次の同じ階層の見出しまで）は、
 * 中に {{AFFILIATE: …}} の目印が1つでも残っているあいだ公開ページに出さない。
 * 実際の商品リンクにすべて置き換えると表示される。原稿は Markdown に残る。
 */
const PICKUP = /ピックアップ枠/;
export const hidePendingPickups = defineHastPlugin({
  name: 'hide-pending-pickups',
  before(root, ctx) {
    const kids = root.children ?? [];
    for (let i = 0; i < kids.length; i++) {
      const h = kids[i];
      if (h.type !== 'element' || !/^h[2-4]$/.test(h.tagName) || !PICKUP.test(ctx.textContent(h))) continue;
      const level = Number(h.tagName[1]);
      let end = i + 1;
      while (end < kids.length) {
        const n = kids[end];
        if (n.type === 'element' && /^h[1-6]$/.test(n.tagName) && Number(n.tagName[1]) <= level) break;
        end++;
      }
      const section = kids.slice(i, end);
      const pending = section.some((n) => n.type === 'element' && MARK.test(ctx.textContent(n)));
      if (pending) for (const n of section) ctx.removeNode(n);
      i = end - 1;
    }
  },
});

/**
 * ガイドの図解イラスト。本文に ![代替テキスト](illustration:名前) と書くと、
 * src/illustrations/<名前>.svg を <figure> の中にそのまま埋め込む（ページの書体で文字が出る）。
 * 代替テキストは role="img" と aria-label にする。名前が -hero で終わるものは、ガイド先頭の大きなイラスト。
 */
const ILLUST_DIR = new URL('../illustrations/', import.meta.url);
export const illustrations = defineHastPlugin({
  name: 'illustrations',
  element: {
    filter: ['p'],
    visit(node, ctx) {
      const kids = (node.children ?? []).filter((c) => !(c.type === 'text' && !String(c.value).trim()));
      if (kids.length !== 1) return;
      const img = kids[0];
      if (img.type !== 'element' || img.tagName !== 'img') return;
      const m = /^illustration:([a-z0-9-]+)$/.exec(String(img.properties?.src ?? ''));
      if (!m) return;
      const name = m[1];
      const alt = String(img.properties?.alt ?? '').trim();
      if (!alt) throw new Error(`イラスト ${name} に代替テキストがありません`);
      let svg = fs.readFileSync(new URL(`${name}.svg`, ILLUST_DIR), 'utf8');
      svg = svg
        .replace(/<\?xml[^>]*>\s*/, '')
        .replace(/<svg\b/, `<svg role="img" aria-label="${alt.replace(/&/g, '&amp;').replace(/"/g, '&quot;')}" focusable="false"`);
      const cls = name.endsWith('-hero') ? 'illustration illustration-hero' : 'illustration';
      ctx.replaceNode(node, { type: 'raw', value: `<figure class="${cls}">${svg}</figure>` });
    },
  },
});
