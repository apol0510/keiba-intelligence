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
