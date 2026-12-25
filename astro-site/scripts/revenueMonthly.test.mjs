import { test } from 'node:test';
import assert from 'node:assert/strict';
import { mkdtempSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import {
  buildRevenueMonth, monthRangeJst, previousMonthJst, readPrevious, summarize, sustainedMonths, RevenueError, TARGET_JPY,
} from './revenueMonthly.mjs';

test('JST の月境界', () => {
  const r = monthRangeJst('2026-09');
  assert.equal(new Date(r.gte * 1000).toISOString(), '2026-08-31T15:00:00.000Z');
  assert.equal(new Date(r.lt * 1000).toISOString(), '2026-09-30T15:00:00.000Z');
  assert.equal(new Date(monthRangeJst('2026-12').lt * 1000).toISOString(), '2026-12-31T15:00:00.000Z');
  assert.throws(() => monthRangeJst('2026-13'), RevenueError);
});

test('前月は JST で決める', () => {
  assert.equal(previousMonthJst(Date.parse('2026-09-30T16:00:00Z')), '2026-09'); // JST 10/1 01:00
  assert.equal(previousMonthJst(Date.parse('2026-01-15T00:00:00Z')), '2025-12');
});

test('成功した charge だけを数え、返金を引く', () => {
  const s = summarize(
    [{ status: 'succeeded', paid: true, currency: 'jpy', amount_captured: 3980 },
     { status: 'succeeded', paid: true, currency: 'jpy', amount_captured: 5000 },
     { status: 'failed', paid: false, currency: 'jpy', amount_captured: 0, amount: 3980 }],
    [{ status: 'succeeded', currency: 'jpy', amount: 3980 }, { status: 'failed', currency: 'jpy', amount: 100 }]);
  assert.deepEqual(s, { gross: 8980, refunded: 3980, net: 5000, payments: 2 });
});

test('JPY 以外は fail-closed', () => {
  assert.throws(() => summarize([{ status: 'succeeded', paid: true, currency: 'usd', amount_captured: 1 }], []), RevenueError);
});

test('連続達成月数', () => {
  const prev = new Map([['2026-08', TARGET_JPY], ['2026-07', TARGET_JPY + 1], ['2026-05', TARGET_JPY]]);
  assert.equal(sustainedMonths('2026-09', TARGET_JPY, prev), 3);
  assert.equal(sustainedMonths('2026-09', TARGET_JPY - 1, prev), 0);
  assert.equal(sustainedMonths('2026-01', TARGET_JPY, new Map([['2025-12', TARGET_JPY]])), 2);
});

test('既存の measurement を読む（壊れた file は数えない）', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ki-rev-'));
  writeFileSync(join(dir, 'revenue-2026-08-01.json'), JSON.stringify({ schema: 'kao.revenue-month/v1', month: '2026-08', net_jpy: 1200000 }));
  writeFileSync(join(dir, 'revenue-2026-07-01.json'), '{broken');
  writeFileSync(join(dir, 'other.json'), JSON.stringify({ schema: 'kao.revenue-month/v1', month: '2026-06', net_jpy: 1 }));
  assert.deepEqual([...readPrevious(dir)], [['2026-08', 1200000]]);
});

function fakeStripe(pages) {
  const calls = [];
  return {
    calls,
    fetchImpl: async (url, init) => {
      calls.push({ url, auth: init.headers.Authorization });
      const path = new URL(url).pathname.split('/').pop();
      const after = new URL(url).searchParams.get('starting_after');
      // 読み取り権限の無い resource（restricted key）は 403
      if (!pages[path]) return { ok: false, status: 403, json: async () => ({}) };
      const body = pages[path][after ?? 'first'];
      return { ok: true, status: 200, json: async () => body };
    },
  };
}

test('全 page を読み、集計値だけを出す', async () => {
  const s = fakeStripe({
    charges: {
      first: { data: [{ id: 'ch_1', status: 'succeeded', paid: true, currency: 'jpy', amount_captured: 600000, customer: 'cus_x', billing_details: { email: 'a@example.com' } }], has_more: true },
      ch_1: { data: [{ id: 'ch_2', status: 'succeeded', paid: true, currency: 'jpy', amount_captured: 500000 }], has_more: false },
    },
    refunds: { first: { data: [], has_more: false } },
    subscriptions: { first: { data: [{ id: 'sub_1', customer: 'cus_x', items: { data: [{ quantity: 1, price: { unit_amount: 3980, recurring: { interval: 'month', interval_count: 1 } } }] } }], has_more: false } },
    invoices: { first: { data: [{ id: 'in_1', subscription: 'sub_1', amount_paid: 3980, currency: 'jpy', status_transitions: { paid_at: Date.parse('2026-09-10T00:00:00Z') / 1000 },
      lines: { data: [{ period: { start: Date.parse('2026-09-10T00:00:00Z') / 1000, end: Date.parse('2026-10-10T00:00:00Z') / 1000 } }] } }], has_more: false } },
  });
  const doc = await buildRevenueMonth({ month: '2026-09', key: 'sk_test_dummy', fetchImpl: s.fetchImpl,
    previous: new Map([['2026-08', 1000000]]), nowMs: Date.parse('2026-10-01T00:00:00Z') });
  assert.equal(doc.net_jpy, 1100000);
  assert.equal(doc.achieved, true);
  assert.equal(doc.sustained_months, 2);
  assert.equal(doc.by_channel.stripe.payments, 2);
  assert.equal(s.calls.length, 5);
  assert.ok(s.calls[0].url.includes('created%5Bgte%5D='));
  assert.equal(doc.subscriptions.mrr_jpy, 3980);
  assert.equal(doc.subscriptions.active_at_end, 1);
  assert.equal(doc.subscriptions.new_subscriptions, 1);
  assert.equal(doc.subscriptions.churned, 0);
  const text = JSON.stringify(doc);
  for (const leak of ['ch_1', 'cus_x', 'sub_1', 'in_1', 'example.com', 'sk_test_dummy']) assert.ok(!text.includes(leak), leak);
});

test('購読を読めない鍵では売上だけを書き、継続課金は 0 として書かない', async () => {
  const s = fakeStripe({
    charges: { first: { data: [{ id: 'ch_1', status: 'succeeded', paid: true, currency: 'jpy', amount_captured: 3980 }], has_more: false } },
    refunds: { first: { data: [], has_more: false } },
  });
  const doc = await buildRevenueMonth({ month: '2026-09', key: 'k', fetchImpl: s.fetchImpl, nowMs: Date.parse('2026-10-01T00:00:00Z') });
  assert.equal(doc.net_jpy, 3980);
  assert.equal(doc.subscriptions, undefined);
  assert.match(doc.data_quality.at(-1), /^継続課金（Stripe の購読）は未計上（stripe subscriptions failed: HTTP 403）/);
});

test('取得失敗は 0 円として書かない', async () => {
  await assert.rejects(buildRevenueMonth({ month: '2026-09', key: 'k', fetchImpl: async () => ({ ok: false, status: 401 }) }), RevenueError);
  await assert.rejects(buildRevenueMonth({ month: '2026-09', key: undefined }), /STRIPE_SECRET_KEY/);
});

test('当月は速報値（partial）で、達成・連続月数に数えない・未来の月は拒否', async () => {
  const big = { data: [{ id: 'ch_1', status: 'succeeded', paid: true, currency: 'jpy', amount_captured: 1200000 }], has_more: false };
  const s = fakeStripe({ charges: { first: big }, refunds: { first: { data: [], has_more: false } } });
  const nowMs = Date.parse('2026-10-21T00:19:11Z');
  const doc = await buildRevenueMonth({ month: '2026-10', key: 'k', fetchImpl: s.fetchImpl, previous: new Map([['2026-09', 1000000]]), nowMs });
  assert.equal(doc.partial, true);
  assert.equal(doc.period_end, '2026-10-21');
  assert.equal(doc.achieved, false);
  assert.equal(doc.sustained_months, 0);
  assert.match(doc.data_quality[0], /^月途中の速報値（2026-10-21 まで）/);
  assert.ok(s.calls[0].url.includes(`created%5Blt%5D=${Math.floor(nowMs / 1000)}`));
  const full = await buildRevenueMonth({ month: '2026-09', key: 'k', fetchImpl: fakeStripe({ charges: { first: big }, refunds: { first: { data: [], has_more: false } } }).fetchImpl, nowMs });
  assert.equal(full.partial, undefined);
  assert.equal(full.period_end, undefined);
  await assert.rejects(buildRevenueMonth({ month: '2026-11', key: 'k', fetchImpl: s.fetchImpl, nowMs }), /future/);
});

test('速報値の measurement は連続月数に数えない', () => {
  const dir = mkdtempSync(join(tmpdir(), 'ki-rev-partial-'));
  writeFileSync(join(dir, 'revenue-2026-09-01.json'), JSON.stringify({ schema: 'kao.revenue-month/v1', month: '2026-09', net_jpy: 1200000 }));
  writeFileSync(join(dir, 'revenue-2026-10-01.json'), JSON.stringify({ schema: 'kao.revenue-month/v1', month: '2026-10', net_jpy: 1200000, partial: true }));
  const prev = readPrevious(dir);
  assert.equal(prev.get('2026-09'), 1200000);
  assert.equal(prev.has('2026-10'), false);
});
