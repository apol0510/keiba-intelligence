/**
 * 料金ページ（src/pages/pricing.astro）の導線の契約 test。
 * 料金ページ → 申込クリックの通過率を上げる変更（KAO 2c6ba09f）を守る。
 * 価格・商品・会員権利・実績表示は扱わない（決済の挙動は src/lib/billing の test）。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf-8');

test('料金ページのヒーローから月額プランの箱へ直接進める（契約中・購入不可のときは出さない）', () => {
  const src = read('src/pages/pricing.astro');
  const hero = src.slice(src.indexOf('<header class="pr-hero">'), src.indexOf('</header>'));
  // ヒーローに月額プランへのリンクがあり、行き先のプランの箱に同じ id がある
  assert.match(hero, /href="#pr-plans"[^>]*data-hero-plan-cta/, 'ヒーローに月額プランへの導線が無い');
  assert.match(src, /<section class="pr-plans" id="pr-plans">/, '月額プランの箱に #pr-plans が無い');
  // 契約中の人・購入できない状態には出さない（申し込めないボタンを見せない）
  assert.match(hero, /\{!view\.showBetting && plans\.some\(\(p\) => p\.purchasable\) && \(/,
    'ヒーローの月額プラン導線に表示条件（未契約・購入可能）が無い');
  // ヘッダーの下に隠れないよう、着地位置をナビの高さぶん下げる
  assert.match(src, /\.pr-plans \{[^}]*scroll-margin-top/, '#pr-plans の着地位置がヘッダーに隠れる');
});

test('料金比較表はスマホ幅でも4列を横スクロールなしで収める', () => {
  const src = read('src/pages/pricing.astro');
  const matrix = src.slice(src.indexOf('<table class="pr-matrix">'), src.indexOf('</table>'));
  assert.equal((matrix.match(/<th(?:\s|>)/g) || []).length, 4, '比較表が4列ではない');
  assert.match(src, /\.pr-matrix \{[^}]*min-width: 0;[^}]*table-layout: fixed;/,
    '比較表が内容幅に固定されている');
  assert.match(src, /\.pr-matrix th:first-child,[\s\S]*?\.pr-matrix td:first-child \{ width: 42%; \}/,
    '項目列の幅がスマホ向けに確保されていない');
  assert.match(src, /@media \(max-width: 640px\)[\s\S]*?\.pr-matrix th,[\s\S]*?\.pr-matrix td \{[\s\S]*?padding: 8px 3px;/,
    'スマホ幅のセル余白が詰められていない');
});

test('決済画面から戻った人にだけ「お申し込みの続き」を出す（契約中・購入不可のときは出さない）', () => {
  const src = read('src/pages/pricing.astro');
  assert.match(src, /const resumePlan = !view\.showBetting && Astro\.url\.searchParams\.get\('checkout'\) === 'cancelled'\s*\? plans\.find\(\(p\) => p\.purchasable\) \|\| null/);
  const box = src.slice(src.indexOf('{resumePlan && ('), src.indexOf('<header class="pr-hero">'));
  assert.match(box, /data-checkout-resume=\{resumePlan\.id\}>お支払いへ進む</, '続きのボタンが無い');
  assert.match(box, /href="\/apply">銀行振込の年払いで申し込む</, '年払いへのリンクが無い');
  // プランの箱のボタン（自動再開・表示の計測が見る [data-checkout]）と混ざらない
  assert.doesNotMatch(box, /data-checkout=/);
  // 既存の申込処理（二重契約の防止を含む）をそのまま使う
  assert.match(src, /startCheckout\(resumeBtn\.getAttribute\('data-checkout-resume'\), resumeBtn\)/);
});

test('ブラウザの「戻る」で復元されたページを「手続きへ移動中…」のまま残さない', () => {
  const src = read('src/pages/pricing.astro');
  assert.match(src, /e\.persisted && leftForCheckout\) window\.location\.replace\('\/pricing\?checkout=cancelled'\)/);
});
