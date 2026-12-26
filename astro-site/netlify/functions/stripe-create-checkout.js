/**
 * stripe-create-checkout — Stripe Checkout Session を作る
 *
 * 正本: docs/RENEWAL_2026_08.md §6.2
 *
 * 🔴 安全契約:
 *   - POST のみ（GET による課金開始を禁止）
 *   - **ログイン必須**。署名付きセッション Cookie から email を取る。
 *     クライアントが送ってきた email を信用しない（他人のプランを買い替えられないため）。
 *   - 秘密鍵 / Price ID が未設定なら **503**（推測で課金しない）
 *   - metadata に `ki_plan` と `ki_email` を入れ、webhook 側で tier を復元する
 *   - `ki_entry`（new|free|pending|lapsed|withdrawn の固定値・計測専用）は分類できたときだけ足す
 *   - `ki_source`（search|youtube|ai|referral|email|direct の固定値・最初の流入元・計測専用）は Cookie `ki_fsrc` が列挙値のときだけ足す
 *   - Stripe のエラー内容を呼び出し元へ返さない
 *   - 🔴 同じ email に有効な Stripe 契約（active / trialing / past_due）があれば **409**（二重契約・二重課金の防止）。
 *     確認できないときは作らない（502・fail-closed）。支払いの確認・カード変更はお支払い管理（stripe-portal）へ
 */

import Stripe from 'stripe';
import { planById, priceIdFor, hasStripeSecret, STRIPE_ENV } from '../../src/lib/billing/plans.js';
import { resolveSiteOrigin, normalizeSiteOrigin } from '../../src/lib/http/siteOrigin.js';
import { resolveEntitlement } from '../../src/lib/auth/entitlement.js';
import { checkoutEntryOf, entryMetadata, readEntryFields } from '../../src/lib/billing/checkoutEntry.js';
import { readFirstSourceCookie, firstSourceMetadata } from '../../src/lib/analytics/firstSource.js';

const ALLOWED_ORIGINS = [
  'https://keiba-intelligence.jp',
  'https://www.keiba-intelligence.jp',
  'https://keiba-intelligence.netlify.app',
  'http://localhost:4321',
  'http://localhost:3000',
];

/**
 * 決済後の戻り先（`success_url` / `cancel_url`）の基準 origin。
 *
 * 🔴 従来は許可リストに Netlify のブランチデプロイ / Deploy Preview が無く、
 *    **そこから申し込むと本番へ戻されて**いた（Test Mode E2E が成立しない）。
 *    共有ポリシー `siteOrigin.js` に寄せて、許可ホストなら自分の origin を返す。
 * 🔴 判断できないときは従来どおり **本番へ倒す**（fail-closed）。
 * 🔴 認可・課金の条件は一切変えていない。変わるのは戻り先の URL だけ。
 */
function siteBase(event) {
  return resolveSiteOrigin(event.headers);
}

/** 二重契約とみなす Stripe の subscription 状態（past_due は再試行中＝まだ請求が続く）。 */
const LIVE_SUBSCRIPTION_STATUSES = new Set(['active', 'trialing', 'past_due']);

/** 同じ email の Stripe 顧客に有効な契約があるか（読み取りのみ）。 */
export async function hasLiveSubscription(stripe, email) {
  const customers = await stripe.customers.list({ email, limit: 10 });
  for (const c of customers?.data || []) {
    const subs = await stripe.subscriptions.list({ customer: c.id, status: 'all', limit: 20 });
    if ((subs?.data || []).some((sub) => LIVE_SUBSCRIPTION_STATUSES.has(sub.status))) return true;
  }
  return false;
}

/**
 * 決済画面にプロモーションコードの入力欄を出すか（KAO d66ce8e3）。
 * 使えるコードが 1 件も無いのに入力欄だけがあると、コードを探して離れるきっかけになるので出さない。
 * 有効なコードを Stripe で作れば、変更なしで入力欄が出る。確認できないときは従来どおり出す（申込は止めない）。
 */
export async function hasActivePromotionCode(stripe) {
  try {
    const codes = await stripe.promotionCodes.list({ active: true, limit: 1 }, { timeout: 3000, maxNetworkRetries: 0 });
    return (codes?.data || []).length > 0;
  } catch {
    console.error('❌ stripe checkout: promotion code lookup failed (field kept)');
    return true;
  }
}

export async function handler(event) {
  const origin = event.headers.origin || '';
  // 許可ホストならそのまま返す（ブランチデプロイを含む）。駄目なら本番
  const allowOrigin = normalizeSiteOrigin(origin) || ALLOWED_ORIGINS[0];
  const headers = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Credentials': 'true',
    'Cache-Control': 'no-store',
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }

  // ── 認証（ログイン必須） ──
  const ent = resolveEntitlement({
    cookieHeader: event.headers.cookie || null,
    env: process.env,
    nowMs: Date.now(),
  });
  if (!ent.authenticated || !ent.email) {
    return { statusCode: 401, headers, body: JSON.stringify({ error: 'login_required' }) };
  }

  // ── 入力 ──
  let body = {};
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid_body' }) };
  }

  const plan = planById(typeof body.plan === 'string' ? body.plan : '');
  if (!plan) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'unknown_plan' }) };
  }

  // ── 設定 ──
  if (!hasStripeSecret(process.env)) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'billing_not_configured' }) };
  }
  const priceId = priceIdFor(plan, process.env);
  if (!priceId) {
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'plan_not_configured' }) };
  }

  const base = siteBase(event);
  const stripe = new Stripe(process.env[STRIPE_ENV.SECRET_KEY]);

  // ── 二重契約の防止 ──
  try {
    if (await hasLiveSubscription(stripe, ent.email)) {
      return { statusCode: 409, headers, body: JSON.stringify({ error: 'already_subscribed' }) };
    }
  } catch {
    console.error('❌ stripe checkout: existing subscription check failed');
    return { statusCode: 502, headers, body: JSON.stringify({ error: 'checkout_unavailable' }) };
  }

  // ── 申込元の分類（計測専用・docs/measurements/CHECKOUT_ATTRIBUTION_2026_10.md） ──
  // 🔴 セッションの email で顧客レコードを読む（読み取りのみ）。値は固定の列挙値だけ。
  //    読めない・分類できないときは付けない。失敗しても Checkout は止めない。課金・権限には使わない。
  let entry = {};
  const promotionCodes = hasActivePromotionCode(stripe);
  try {
    const nowMs = Date.now();
    entry = entryMetadata(checkoutEntryOf(await readEntryFields({ email: ent.email, env: process.env }), nowMs));
  } catch {
    entry = {};
  }
  // 最初の流入元（docs/measurements/CHECKOUT_ATTRIBUTION_2026_10.md §6）。Cookie の列挙値だけ・本文の申告は使わない
  let source = {};
  try {
    source = firstSourceMetadata(readFirstSourceCookie(event.headers.cookie || null));
  } catch {
    source = {};
  }

  try {
    const session = await stripe.checkout.sessions.create({
      mode: 'subscription',
      line_items: [{ price: priceId, quantity: 1 }],
      // 🔴 email はサーバー側セッション由来のものだけを使う
      customer_email: ent.email,
      client_reference_id: ent.email,
      ...((await promotionCodes) ? { allow_promotion_codes: true } : {}),
      success_url: `${base}/mypage?checkout=success`,
      cancel_url: `${base}/pricing?checkout=cancelled`,
      // 🔴 `ki_price_id` は **サーバー側で env から確定した Price ID**（priceIdFor）。
      //    クライアントからは受け取らない（金額・プランを申告させない）。
      //    webhook はこれを読んで契約価格（継続価格ロック）を記録する。
      //    Stripe の webhook ペイロードは `line_items` を既定で展開しないため、
      //    metadata に入れておかないと **Price ID が取れず契約価格が保存されない**
      //    （2026-09-02 の Test Mode E2E で実際に空のまま通過した）。
      metadata: { ki_plan: plan.id, ki_email: ent.email, ki_price_id: priceId, ...entry, ...source },
      subscription_data: {
        metadata: { ki_plan: plan.id, ki_email: ent.email, ki_price_id: priceId, ...entry, ...source },
      },
    });

    if (!session?.url) {
      console.error('❌ checkout session created without url');
      return { statusCode: 502, headers, body: JSON.stringify({ error: 'checkout_unavailable' }) };
    }

    return { statusCode: 200, headers, body: JSON.stringify({ url: session.url }) };
  } catch (err) {
    // 🔴 Stripe のメッセージを返さない（内部情報の露出防止）
    console.error('❌ stripe checkout create failed');
    return { statusCode: 502, headers, body: JSON.stringify({ error: 'checkout_unavailable' }) };
  }
}
