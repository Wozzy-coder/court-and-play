/**
 * 元サイトの画像URLから、元サイト自身が用意している縮小版のURLを作る（表示用）。
 * 画像は保存・複製せず、元サイトのサーバーから直接読み込む点は変わらない。
 *
 * 対応: Ghost で作られたサイト（URL に /content/images/size/w○○/ を含む。The Dink など）。
 *   /content/images/size/w1200/2026/12/a.png → /content/images/size/w600/format/webp/2026/12/a.png
 * 対応していないURLは srcset を付けず、元のURLだけを使う。
 */
const GHOST = /\/content\/images\/size\/w\d+\/(?:format\/\w+\/)?/;

export function imageSources(src: string): { src: string; srcset?: string } {
  if (!GHOST.test(src)) return { src };
  const variant = (w: number) => src.replace(GHOST, `/content/images/size/w${w}/format/webp/`);
  return { src: variant(600), srcset: `${variant(600)} 600w, ${variant(1200)} 1200w` };
}
