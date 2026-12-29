/**
 * ASE の KI 会員向けメール（MK 承認済みの施策）の読み取り口の中身。
 *
 * - 新規プレミアム会員の使い方ガイド（ASE ase-20261210-7feaef50）: 期間内に始まった月額の購読
 * - 決済画面で止まった人への翌日の案内（ASE ase-20261222-7a4a696b）: 支払いを終えずに期限が切れた決済画面
 *
 * 🔴 アドレス・Stripe の id は返さない。アドレスは sha256（小文字・前後の空白なし）の先頭 32 桁だけ。
 *    ASE は自分の会員台帳の写しで hash からアドレスを引く（hash の無い方には送れない）。
 * 🔴 読むだけ。Stripe・Airtable に書かない。
 */
import { createHash } from 'node:crypto';

export const ASE_LIFECYCLE_SCHEMA = 'ase.ki-lifecycle/v1';
export const MAX_DAYS = 14;
export const DEFAULT_DAYS = 10;

export const emailHash = (email) => createHash('sha256').update(String(email).trim().toLowerCase()).digest('hex').slice(0, 32);

const validEmail = (e) => typeof e === 'string' && e.includes('@');

/** 何日分を読むか（1〜14・既定 10）。数字でなければ null */
export function lifecycleDays(raw) {
  if (raw == null || raw === '') return DEFAULT_DAYS;
  if (!/^\d+$/.test(String(raw))) return null;
  const n = Number(raw);
  return n >= 1 && n <= MAX_DAYS ? n : null;
}

function subscriptionEmail(sub) {
  const meta = sub?.metadata?.ki_email;
  if (validEmail(meta)) return meta;
  const cust = sub?.customer;
  return cust && typeof cust === 'object' && validEmail(cust.email) ? cust.email : null;
}

function sessionEmail(s) {
  for (const e of [s?.metadata?.ki_email, s?.customer_email, s?.customer_details?.email, s?.client_reference_id]) {
    if (validEmail(e)) return e;
  }
  return null;
}

/** Stripe の購読・決済画面の一覧 → hash と時刻・状態だけ */
export function summarizeLifecycle({ subscriptions = [], sessions = [], at = new Date().toISOString() } = {}) {
  const subs = [];
  for (const s of subscriptions) {
    const email = subscriptionEmail(s);
    if (!email || typeof s.created !== 'number') continue;
    const recurring = s.items?.data?.[0]?.price?.recurring || null;
    subs.push({
      h: emailHash(email),
      created: s.created,
      status: String(s.status || ''),
      cancel_at_period_end: s.cancel_at_period_end === true,
      plan: typeof s.metadata?.ki_plan === 'string' ? s.metadata.ki_plan : null,
      interval: recurring?.interval || null,
    });
  }
  const checkouts = [];
  for (const s of sessions) {
    // ONE DAY（単発の商品）は月額の申込ではない
    if (s.mode !== 'subscription' || s.metadata?.ki_product) continue;
    const email = sessionEmail(s);
    if (!email || typeof s.created !== 'number') continue;
    checkouts.push({
      h: emailHash(email),
      created: s.created,
      expires_at: typeof s.expires_at === 'number' ? s.expires_at : null,
      status: String(s.status || ''),
      payment_status: String(s.payment_status || ''),
      plan: typeof s.metadata?.ki_plan === 'string' ? s.metadata.ki_plan : null,
    });
  }
  return { schema: ASE_LIFECYCLE_SCHEMA, at, subscriptions: subs, checkouts };
}
