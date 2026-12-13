/**
 * 下書き（draft: true）の本文を表示するか。
 * - npm run dev では表示する（確認用）
 * - 本番ビルドでも PUBLIC_SHOW_DRAFTS=true を付ければ表示する（全体の見た目確認用。公開には使わない）
 */
export function showDrafts(): boolean {
  return import.meta.env.DEV || import.meta.env.PUBLIC_SHOW_DRAFTS === 'true';
}
