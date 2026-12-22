/**
 * withdrawalReason.js — 退会の完了画面で 1 回押す「退会の理由」の記録と集計
 *
 * 正本: docs/WITHDRAWAL_2026_10.md §3.5 / 読み方は docs/measurements/WITHDRAWAL_REASON_2026_12.md
 *
 * 記録（Netlify Blobs `ki-withdrawal-reasons`）: `r/<契約 ID の SHA-256 先頭 32>` → { reason, day, tenure }
 *   - 🔴 値は選んだ項目・日付（JST）・加入からの日数の区分だけ。メールアドレス・契約 ID・顧客 ID は保存しない。
 *     キーは 1 つの退会を 2 回数えないための一方向の値。
 *   - 最初に押したものだけを残す（onlyIfNew）。
 *   - Stripe のテストモードの契約は `t/` に分け、集計に入れない。
 */
import { createHash } from 'node:crypto';
import { jstDay } from '../analytics/activation.js';
import { WITHDRAW_COMMENT } from './subscriptionState.js';

export const WITHDRAWAL_REASON_STORE = 'ki-withdrawal-reasons';
/** 記録を始めた日（JST）。退会の件数はこの日から数える */
export const REASON_LOG_START = '2026-12-23';

/** 完了画面の選択肢（この順で出す）。 */
export const WITHDRAWAL_REASONS = Object.freeze([
  { id: 'usage', label: '買い目の使い方が分かりにくい' },
  { id: 'login', label: 'ログインが手間' },
  { id: 'price', label: '料金' },
  { id: 'mismatch', label: '内容が思っていたものと違う' },
  { id: 'break', label: '競馬をしばらく休む' },
]);
const REASON_IDS = new Set(WITHDRAWAL_REASONS.map((r) => r.id));
export const isWithdrawalReason = (v) => typeof v === 'string' && REASON_IDS.has(v);

/** 加入からの日数の区分（上限の日数）。最初の 2 つは活性化率の 48 時間・早期解約の 14 日と同じ境目 */
const TENURE_BANDS = [['d0_2', 2], ['d3_14', 14], ['d15_31', 31], ['d32_90', 90], ['d91_plus', Infinity]];
const DAY_SEC = 24 * 3600;

const endedSec = (s) => Number(s?.ended_at || s?.canceled_at) || 0;

export function tenureBand(sub) {
  const start = Number(sub?.start_date || sub?.created) || 0;
  const end = endedSec(sub);
  if (!start || !end || end < start) return 'unknown';
  return TENURE_BANDS.find(([, max]) => end - start <= max * DAY_SEC)[0];
}

const isWithdrawal = (s) => s?.status === 'canceled' && s.cancellation_details?.comment === WITHDRAW_COMMENT;

/** 本人がマイページから退会した契約のうち、いちばん新しい 1 件。無ければ null。 */
export function withdrawnSubscription(subs, email) {
  const norm = (v) => String(v || '').trim().toLowerCase();
  const me = norm(email);
  if (!me) return null;
  return (subs || [])
    .filter((s) => isWithdrawal(s) && norm(s.metadata?.ki_email) === me)
    .sort((a, b) => endedSec(b) - endedSec(a))[0] || null;
}

const reasonKey = (sub) => `${sub.livemode === false ? 't' : 'r'}/${createHash('sha256').update(String(sub.id)).digest('hex').slice(0, 32)}`;

/**
 * 理由を 1 件残す。🔴 失敗は throw する。
 * @returns {Promise<{already: boolean}>} already = この退会の理由はもう受け取っている
 */
export async function recordWithdrawalReason({ sub, reason, nowMs = Date.now() }, { event, store } = {}) {
  let s = store;
  if (!s) {
    const { getStore, connectLambda } = await import('@netlify/blobs');
    if (event?.blobs && typeof connectLambda === 'function') connectLambda(event);
    s = getStore(WITHDRAWAL_REASON_STORE);
  }
  const r = await s.setJSON(reasonKey(sub), { reason, day: jstDay(nowMs), tenure: tenureBand(sub) }, { onlyIfNew: true });
  return { already: r?.modified === false };
}

/** 件数だけにする（日付・会員ごとの行は出さない）。 */
export async function summarizeWithdrawalReasons({ subscriptions, store }) {
  const fromSec = Date.parse(`${REASON_LOG_START}T00:00:00+09:00`) / 1000;
  const byReason = Object.fromEntries(WITHDRAWAL_REASONS.map((r) => [r.id, 0]));
  const byTenure = Object.fromEntries([...TENURE_BANDS.map(([k]) => k), 'unknown'].map((k) => [k, 0]));
  const { blobs } = await store.list({ prefix: 'r/' });
  let answered = 0;
  for (const { key } of blobs) {
    const v = await store.get(key, { type: 'json' });
    if (!isWithdrawalReason(v?.reason)) continue;
    answered += 1;
    byReason[v.reason] += 1;
    byTenure[Object.hasOwn(byTenure, v.tenure) ? v.tenure : 'unknown'] += 1;
  }
  return {
    from: REASON_LOG_START,
    withdrawals: (subscriptions || []).filter((s) => isWithdrawal(s) && s.metadata?.ki_plan && endedSec(s) >= fromSec).length,
    churn_reason_count: answered,
    by_reason: byReason,
    by_tenure: byTenure,
  };
}
