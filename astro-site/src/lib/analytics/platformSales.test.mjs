import { test } from 'node:test';
import assert from 'node:assert/strict';
import { monthRangeJst, summarizePlatformSales } from './platformSales.js';

test('ASE 売上集計は JST の日別値と MRR を返し、識別子を出さない', () => {
  const range = monthRangeJst('2026-12');
  const result = summarizePlatformSales({
    month: '2026-12',
    charges: [{ status: 'succeeded', paid: true, currency: 'jpy', created: range.gte + 3600, amount_captured: 3980, id: 'ch_secret', customer: 'cus_secret' }],
    refunds: [{ status: 'succeeded', currency: 'jpy', created: range.gte + 7200, amount: 980 }],
    subscriptions: [{
      id: 'sub_secret', customer: 'cus_secret', status: 'active', start_date: range.gte + 3600,
      items: { data: [{ quantity: 1, price: { unit_amount: 3980, currency: 'jpy', recurring: { interval: 'month', interval_count: 1 } } }] },
    }],
    leads: [{ createdTime: new Date((range.gte + 1800) * 1000).toISOString(), fields: { Email: 'private@example.test' } }],
  });
  assert.equal(result.schema, 'ase.platform-sales/v1');
  assert.equal(result.daily[0].revenue_jpy, 3000);
  assert.equal(result.daily[0].new_leads, 1);
  assert.equal(result.daily[0].new_paid, 1);
  assert.equal(result.mrr_jpy, 3980);
  assert.equal(result.active_paid, 1);
  assert.equal(JSON.stringify(result).includes('secret'), false);
  assert.equal(JSON.stringify(result).includes('private@example.test'), false);
});

test('返金・試用・解約は該当日へ集計する', () => {
  const range = monthRangeJst('2026-12');
  const result = summarizePlatformSales({
    month: '2026-12',
    subscriptions: [
      { id: 'trial', customer: 'trial-customer', status: 'trialing', trial_start: range.gte + 86400 },
      { id: 'cancelled', customer: 'cancelled-customer', status: 'canceled', canceled_at: range.gte + 2 * 86400 },
    ],
  });
  assert.equal(result.daily[1].new_trials, 1);
  assert.equal(result.daily[2].churned, 1);
});

test('新規有料と ONE DAY を最初の流入元（ki_source）別に数え、列挙値以外は unknown にする', () => {
  const at = monthRangeJst('2026-12').gte + 3600;
  const sub = (id, metadata, start_date = at) => ({ id, customer: `c_${id}`, status: 'active', start_date, metadata });
  const charge = (metadata) => ({ status: 'succeeded', paid: true, currency: 'jpy', created: at, amount_captured: 29800, metadata });
  const r = summarizePlatformSales({
    month: '2026-12',
    subscriptions: [sub('1', { ki_source: 'youtube' }), sub('2', { ki_source: 'search' }), sub('3', {}), sub('4', { ki_source: 'private@example.test' }), sub('5', { ki_source: 'ai' }, at - 40 * 86400)],
    charges: [charge({ ki_product: 'ki_oneday', ki_source: 'email' }), charge({ ki_source: 'search' }), charge(undefined)],
  });
  assert.deepEqual(r.new_paid_by_source, { search: 1, youtube: 1, ai: 0, referral: 0, email: 0, direct: 0, unknown: 2 });
  assert.equal(Object.values(r.new_paid_by_source).reduce((a, b) => a + b, 0), r.daily.reduce((a, d) => a + d.new_paid, 0));
  assert.deepEqual(r.oneday_by_source, { search: 0, youtube: 0, ai: 0, referral: 0, email: 1, direct: 0, unknown: 0 });
  assert.equal(JSON.stringify(r).includes('private@example.test'), false);
});
