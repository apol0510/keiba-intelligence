import { test } from 'node:test';
import assert from 'node:assert/strict';
import { computeSubscriptionMetrics, monthlyAmount, normalizeStripe, RENEWAL_GRACE_MS } from './subscriptionMetrics.mjs';

const sec = (iso) => Date.parse(iso) / 1000;
const sub = (id, customer, amount, interval = 'month') => ({ id, customer, items: { data: [{ quantity: 1, price: { unit_amount: amount, recurring: { interval, interval_count: 1 } } }] } });
const inv = (subId, start, end, { paid = 3980, field = 'subscription' } = {}) => ({
  ...(field === 'subscription' ? { subscription: subId } : { parent: { subscription_details: { subscription: subId } } }),
  amount_paid: paid, currency: 'jpy', status_transitions: { paid_at: sec(start) },
  lines: { data: [{ period: { start: sec(start), end: sec(end) } }] },
});
// 2026-11（JST）
const NOV = { startMs: Date.parse('2026-10-31T15:00:00Z'), untilMs: Date.parse('2026-11-30T15:00:00Z'), partial: false };

test('月額は額のまま・年額は 1/12・読めない周期は null', () => {
  assert.equal(monthlyAmount(3980, 'month'), 3980);
  assert.equal(monthlyAmount(39800, 'year'), 39800 / 12);
  assert.equal(monthlyAmount(3980, 'week'), null);
  assert.equal(monthlyAmount(0, 'month'), null);
});

test('支払い済みの期間だけを購読として数える（未払いの購読・0 円の請求書は除く）', () => {
  const subs = normalizeStripe(
    [sub('sub_a', 'cus_a', 3980), sub('sub_unpaid', 'cus_b', 3980)],
    [inv('sub_a', '2026-11-05T00:00:00Z', '2026-12-05T00:00:00Z', { field: 'parent' }), inv('sub_unpaid', '2026-11-05T00:00:00Z', '2026-12-05T00:00:00Z', { paid: 0 })],
  );
  assert.equal(subs.length, 1);
  assert.equal(subs[0].monthlyJpy, 3980);
  assert.throws(() => normalizeStripe([], [{ ...inv('sub_a', '2026-11-05T00:00:00Z', '2026-12-05T00:00:00Z'), currency: 'usd' }]));
});

test('新規・再開・継続・解約・確認中・MRR', () => {
  const subs = normalizeStripe(
    [
      sub('sub_new', 'cus_new', 3980), // 11 月に初回
      sub('sub_renew', 'cus_r', 3980), // 10/20〜11/20 → 11/20〜12/20 に更新
      sub('sub_churn', 'cus_c', 3980), // 10/03〜11/03 で終わり
      sub('sub_old', 'cus_back', 3980), sub('sub_back', 'cus_back', 3980), // 9 月に解約 → 11 月に再開
      sub('sub_year', 'cus_y', 39800, 'year'),
    ],
    [
      inv('sub_new', '2026-11-10T00:00:00Z', '2026-12-10T00:00:00Z'),
      inv('sub_renew', '2026-10-20T00:00:00Z', '2026-11-20T00:00:00Z'), inv('sub_renew', '2026-11-20T00:00:00Z', '2026-12-20T00:00:00Z'),
      inv('sub_churn', '2026-10-03T00:00:00Z', '2026-11-03T00:00:00Z'),
      inv('sub_old', '2026-08-15T00:00:00Z', '2026-09-15T00:00:00Z'), inv('sub_back', '2026-11-15T00:00:00Z', '2026-12-15T00:00:00Z'),
      inv('sub_year', '2026-06-01T00:00:00Z', '2027-06-01T00:00:00Z', { paid: 39800 }),
    ],
  );
  const m = computeSubscriptionMetrics({ subs, period: NOV, nowMs: Date.parse('2026-12-01T00:00:00Z') });
  assert.equal(m.new_subscriptions, 2);
  assert.equal(m.new_reactivations, 1);
  assert.equal(m.renewals_due, 2);
  assert.equal(m.renewed, 1);
  assert.equal(m.churned, 1);
  assert.equal(m.renewal_pending, 0);
  assert.equal(m.active_at_start, 3); // renew・churn・year
  assert.equal(m.active_at_end, 4); // new・renew・back・year
  assert.equal(m.mrr_jpy, 3980 * 3 + Math.round(39800 / 12));
  assert.equal(m.retention_rate, 0.5);
  const text = JSON.stringify(m);
  for (const leak of ['sub_', 'cus_']) assert.ok(!text.includes(leak), leak);
});

test('更新日から 7 日以内で次の支払いが無いものは解約に数えない・月途中は集計時点まで', () => {
  const subs = normalizeStripe([sub('sub_p', 'cus_p', 3980)], [inv('sub_p', '2026-10-25T00:00:00Z', '2026-11-25T00:00:00Z')]);
  const nowMs = Date.parse('2026-11-27T00:00:00Z');
  const m = computeSubscriptionMetrics({ subs, period: { startMs: NOV.startMs, untilMs: nowMs, partial: true }, nowMs });
  assert.equal(m.renewal_pending, 1);
  assert.equal(m.churned, 0);
  assert.equal(m.active_at_end, 0);
  assert.equal(m.mrr_jpy, 0);
  assert.match(m.data_quality[0], /^月途中の速報値/);
  const later = computeSubscriptionMetrics({ subs, period: NOV, nowMs: Date.parse('2026-11-25T00:00:00Z') + RENEWAL_GRACE_MS + 1 });
  assert.equal(later.churned, 1);
});
