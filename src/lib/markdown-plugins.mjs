// ガイド本文（Markdown）用の hast プラグイン。Astro 7 の標準 Markdown 処理系（Sätteri）で使う。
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
