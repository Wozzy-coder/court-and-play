// 自社取り扱い商品（運営会社が国内代理店をしているブランド）のデータを読む。
// データは src/data/products/<brand>.json。published: true のものだけを表示する。
// 画像は自社の商品画像を public/products/ に置き、image には "/products/<ファイル名>" と書く。
import gruvnData from '../data/products/gruvn.json';
import { url } from './paths';

export interface Product {
  name: string;
  series: string;
  /** 形（ワイドボディ、エロンゲートなど） */
  shape: string;
  /** 芯材の厚さ（mm） */
  core_mm: number;
  /** 芯材の素材 */
  core_material: string;
  /** 重さ（g）。幅がある場合は "220〜230" のような文字列 */
  weight_g: number | string;
  /** 面の素材 */
  surface: string;
  /** 全長 × 面の幅（mm） */
  size_mm: string;
  /** グリップの長さ（cm） */
  handle_cm: string;
  /** スイングウェイト（振ったときに感じる重さの指標） */
  swing_weight: string;
  /** 取り扱いカラー */
  colors: string;
  /** おすすめのレベル（Spolynk Store の表示に合わせる） */
  level: string;
  /** こんな人に（1〜2文） */
  suits: string;
  /** 公式スペックから言えるポイント（2〜4文）。使用感は書かない */
  spec_point: string;
  /** 筆者のおすすめ理由（2〜4文）。実際の使用感と公式スペックに基づくことだけを書く。空のあいだは表示しない */
  author_reason: string;
  /** 自社の商品画像（public/products/ に置く） */
  image: string;
  /** メーカー公式の製品ページ */
  official_url: string;
  /** メーカー公式の紹介動画 */
  video_url: string;
  /** 購入ページ（自社サイト）。空のあいだはボタンを出さない */
  buy_url: string;
  /** true のものだけ表示する */
  published: boolean;
}

/** 画像パスを base 付きのURLにする（外部URLはそのまま） */
export function productImageUrl(image: string): string {
  return /^https?:\/\//.test(image) ? image : url(image);
}

/** GRUVN の取り扱いモデルのうち、公開するもの */
export function getGruvnProducts(): Product[] {
  return (gruvnData as unknown as Product[]).filter((p) => p.published === true);
}

/** 記事内でモデルのカードへ飛ぶためのid（例: CRUZN-16HD → model-cruzn-16hd） */
export const productAnchor = (name: string) => `model-${name.toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '')}`;

/** YouTube の動画URLから動画IDを取り出す。取れなければ空文字 */
export function youtubeId(videoUrl: string): string {
  const m = videoUrl.match(/(?:youtube\.com\/(?:watch\?v=|embed\/|shorts\/)|youtu\.be\/)([A-Za-z0-9_-]{11})/);
  return m ? m[1] : '';
}
