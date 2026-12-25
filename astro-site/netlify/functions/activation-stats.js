/**
 * activation-stats — 活性化率（加入後 48 時間以内に有料の予想を開いたか）と退会の理由の集計口。GET 専用・件数だけを返す。
 *
 * 正本: docs/measurements/ACTIVATION_2026_12.md / 退会の理由は docs/measurements/WITHDRAWAL_REASON_2026_12.md
 * 🔴 開けられるのは本 repo の main の activation-weekly.yml だけ（GitHub Actions の ID token）。
 * 🔴 read-only（Stripe・Blobs へ書かない）。メール・契約 ID・会員ごとの行を返さない。取得に失敗したら 503（0 件として返さない）。
 */
import Stripe from 'stripe';
import { ACTIVATION_STORE, contractsOf, readers, summarizeActivation } from '../../src/lib/analytics/activation.js';
import { verifyGithubOidc } from '../../src/lib/analytics/githubOidc.js';
import { WITHDRAWAL_REASON_STORE, summarizeWithdrawalReasons } from '../../src/lib/billing/withdrawalReason.js';
import { POINTS_STORE, memberKey } from '../../src/lib/points/store.js';

const AUDIENCE = 'ki-activation-stats';
const WORKFLOW = 'activation-weekly.yml';

const reply = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });

export default async function activationStats(req) {
  if (req.method !== 'GET') return reply(405, { error: 'method_not_allowed' });
  const token = (req.headers.get('authorization') || '').replace(/^Bearer /, '');
  if (!await verifyGithubOidc(token, { audience: AUDIENCE, workflow: WORKFLOW })) return reply(403, { error: 'forbidden' });
  try {
    const stripe = new Stripe(process.env.STRIPE_SECRET_KEY);
    const subscriptions = [];
    for await (const s of stripe.subscriptions.list({ status: 'all', limit: 100 })) subscriptions.push(s);
    const { getStore } = await import('@netlify/blobs');
    const r = await readers({ activationStore: getStore(ACTIVATION_STORE), pointsStore: getStore(POINTS_STORE), pointsKeyOf: memberKey });
    const activation = await summarizeActivation({ contracts: contractsOf(subscriptions), ...r });
    const withdrawal_reasons = await summarizeWithdrawalReasons({ subscriptions, store: getStore(WITHDRAWAL_REASON_STORE) });
    return reply(200, { ...activation, withdrawal_reasons });
  } catch (err) {
    console.error('activation-stats read failed:', err?.type || err?.name || 'Error');
    return reply(503, { error: 'temporarily_unavailable' });
  }
}
