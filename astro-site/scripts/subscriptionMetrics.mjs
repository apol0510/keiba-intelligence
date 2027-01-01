/**
 * subscriptionMetrics.mjs — Stripe の継続課金（月額・年額の購読）を月次で数える（read-only）
 *
 * 目的: AI SALES ENGINE の経営の画面（ASE-024・025・MK 2026-12-04）で KI の継続課金（MRR）と
 *       新規・解約・有効数が未計測だった穴を埋める（KAO gap 1f98b6fa・f577c959）。
 *       revenueMonthly.mjs が `subscriptions` として kao.revenue-month/v1 に入れ、ASE の revenueMonth connector が読む
 *       （AK の subscriptionMetrics.mjs と同じ定義・同じ出力の形）。
 *
 * 定義:
 *   - 対象: Stripe の購読のうち、支払い済みの請求書（amount_paid > 0）がある期間。銀行振込・一回払いは含めない。
 *   - 新規: その月に初回の支払いが完了した購読の数。同じ Stripe 顧客に過去の購読があれば再開（new_reactivations）として内訳に出す。
 *   - 継続 / 解約: その月に支払い済み期間が終わった購読のうち、次の期間が支払われた / 支払われなかった数。
 *     期間の終わりから 7 日以内で次の支払いが無いものは「確認中」として、どちらにも数えない。
 *   - MRR: 月末（速報は集計時点）で支払い済み期間の中にある購読の、更新時の料金の合計（年額は 1/12・初回だけの値引きは含めず Price の額で数える）。
 *
 * 🔴 Stripe へ書き込まない（GET だけ）。出力は件数・割合・金額の集計値だけ（顧客 ID・購読 ID・メール・請求書 ID を出さない）。
 *    顧客 ID は再開の判定に関数内で使うだけ。例外文に鍵・識別子を含めない。
 */
const DAY_MS = 24 * 3600 * 1000;
/** 更新日と次の期間の始まりのずれの許容（決済会社の処理時刻の差） */
export const RENEWAL_MATCH_MS = 2 * DAY_MS;
/** 更新日からこの間は支払いの再試行中として「確認中」に置く（解約に数えない） */
export const RENEWAL_GRACE_MS = 7 * DAY_MS;
export const DEFINITION = 'astro-site/scripts/subscriptionMetrics.mjs（AK の 4 指標と同じ定義）';

const unixMs = (v) => (Number.isFinite(Number(v)) && Number(v) > 0 ? Number(v) * 1000 : null);

/** 周期（month / year × 回数）と更新額 → 月あたりの金額 */
export function monthlyAmount(amount, interval, frequency = 1) {
  const a = Number(amount);
  const f = Number(frequency) || 1;
  const i = String(interval).toLowerCase();
  const months = i === 'year' ? 12 * f : i === 'month' ? f : null;
  if (!Number.isFinite(a) || a <= 0 || !months) return null;
  return a / months;
}

/** 請求書 → 購読 ID（新旧の API 形） */
const invoiceSubscription = (inv) => {
  const v = inv?.subscription ?? inv?.parent?.subscription_details?.subscription ?? inv?.lines?.data?.[0]?.subscription ?? null;
  return v && typeof v === 'object' ? v.id : v;
};

const customerId = (v) => (v && typeof v === 'object' ? v.id : v) || null;

/**
 * Stripe の購読・支払い済みの請求書 → 共通の購読
 * { ref, member, firstPaidMs, periods: [{ startMs, endMs }], monthlyJpy }
 */
export function normalizeStripe(subscriptions, paidInvoices) {
  const periodsByRef = new Map();
  const firstByRef = new Map();
  for (const inv of paidInvoices || []) {
    const ref = invoiceSubscription(inv);
    if (!ref || Number(inv?.amount_paid ?? 0) <= 0) continue;
    if (String(inv.currency || '').toLowerCase() !== 'jpy') throw new Error('stripe: non-JPY invoice found');
    const line = (inv.lines?.data || []).find((l) => l?.period?.start && l?.period?.end);
    if (!line) continue;
    const list = periodsByRef.get(ref) || [];
    list.push({ startMs: unixMs(line.period.start), endMs: unixMs(line.period.end) });
    periodsByRef.set(ref, list);
    const paidMs = unixMs(inv.status_transitions?.paid_at) ?? unixMs(inv.created);
    if (paidMs !== null) firstByRef.set(ref, Math.min(firstByRef.get(ref) ?? Infinity, paidMs));
  }
  const out = [];
  for (const s of subscriptions || []) {
    const ref = String(s?.id || '');
    const periods = periodsByRef.get(ref);
    if (!periods || periods.length === 0) continue; // 1 回も支払われていない購読は数えない
    const item = s.items?.data?.[0] || {};
    const price = item.price || item.plan || {};
    const recurring = price.recurring || { interval: price.interval, interval_count: price.interval_count };
    const amount = Number(price.unit_amount ?? price.amount) * (Number(item.quantity) || 1);
    out.push({
      ref,
      member: customerId(s.customer),
      firstPaidMs: firstByRef.get(ref) ?? periods[0].startMs,
      periods,
      monthlyJpy: monthlyAmount(amount, recurring.interval, recurring.interval_count),
    });
  }
  return out;
}

const covers = (s, t) => s.periods.some((p) => p.startMs <= t && t < p.endMs);
const rate = (n, d) => (d > 0 ? Math.round((n / d) * 10000) / 10000 : null);

/** 共通の購読 → 集計値。period = { startMs, untilMs, partial } */
export function computeSubscriptionMetrics({ subs, period, nowMs = Date.now() }) {
  const { startMs, untilMs } = period;
  const quality = [];
  const inMonth = (t) => t !== null && t >= startMs && t < untilMs;
  const firstByMember = new Map();
  for (const s of subs) {
    if (!s.member) continue;
    firstByMember.set(s.member, Math.min(firstByMember.get(s.member) ?? Infinity, s.firstPaidMs));
  }
  let newCount = 0;
  let reactivations = 0;
  let due = 0;
  let renewed = 0;
  let churned = 0;
  let pending = 0;
  let activeStart = 0;
  let activeEnd = 0;
  let mrr = 0;
  let unpriced = 0;
  for (const s of subs) {
    if (inMonth(s.firstPaidMs)) {
      newCount += 1;
      if (s.member && firstByMember.get(s.member) < s.firstPaidMs) reactivations += 1;
    }
    for (const p of s.periods) {
      if (!inMonth(p.endMs)) continue;
      due += 1;
      if (s.periods.some((q) => q !== p && Math.abs(q.startMs - p.endMs) <= RENEWAL_MATCH_MS)) renewed += 1;
      else if (nowMs - p.endMs < RENEWAL_GRACE_MS) pending += 1;
      else churned += 1;
    }
    if (covers(s, startMs)) activeStart += 1;
    if (covers(s, untilMs - 1)) {
      activeEnd += 1;
      if (s.monthlyJpy === null) unpriced += 1;
      else mrr += s.monthlyJpy;
    }
  }
  if (period.partial) quality.push('月途中の速報値 — 継続・解約・MRR は集計時点まで');
  if (pending > 0) quality.push(`更新日から ${RENEWAL_GRACE_MS / DAY_MS} 日以内で支払いを確認中の購読 ${pending} 件は継続・解約のどちらにも数えていない`);
  if (unpriced > 0) quality.push(`有効な購読 ${unpriced} 件は更新額が読めず MRR に含めていない`);
  const resolved = renewed + churned;
  return {
    definition: DEFINITION,
    new_subscriptions: newCount,
    new_reactivations: reactivations,
    renewals_due: due,
    renewed,
    churned,
    renewal_pending: pending,
    retention_rate: rate(renewed, resolved),
    churn_rate: rate(churned, resolved),
    active_at_start: activeStart,
    churn_rate_of_start_active: rate(churned, activeStart),
    active_at_end: activeEnd,
    mrr_jpy: Math.round(mrr),
    data_quality: quality,
  };
}

/**
 * Stripe から購読と支払い済みの請求書を読み（GET のみ）、集計値を返す。
 * listAll は revenueMonthly.mjs の Stripe list（全 page・fail-closed）。
 */
export async function fetchStripeSubscriptionMetrics({ listAll, key, fetchImpl, period, nowMs }) {
  const subscriptions = await listAll('subscriptions', { status: 'all' }, { key, fetchImpl });
  const invoices = await listAll('invoices', { status: 'paid', 'created[lt]': String(Math.floor(nowMs / 1000)) }, { key, fetchImpl });
  return computeSubscriptionMetrics({ subs: normalizeStripe(subscriptions, invoices), period, nowMs });
}
