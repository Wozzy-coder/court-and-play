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
  /** 重さ（g）。幅がある場合は "220〜230" のような文字列 */
  weight_g: number | string;
  /** 面の素材 */
  surface: string;
  /** おすすめのレベル */
  level: string;
  /** こんな人に（1〜2文） */
  suits: string;
  /** 筆者のおすすめ理由（2〜4文）。実際の使用感と公式スペックに基づくことだけを書く */
  author_reason: string;
  /** 自社の商品画像（public/products/ に置く） */
  image: string;
  /** 購入ページ（自社サイト） */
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
