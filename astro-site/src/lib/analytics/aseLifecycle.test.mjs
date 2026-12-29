import { test } from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { summarizeLifecycle, lifecycleDays, emailHash, ASE_LIFECYCLE_SCHEMA } from './aseLifecycle.js';

const h = (e) => createHash('sha256').update(e.trim().toLowerCase()).digest('hex').slice(0, 32);

test('購読と決済画面を hash・時刻・状態だけにし、アドレスと Stripe の id を出さない', () => {
  const r = summarizeLifecycle({
    at: '2026-12-30T00:00:00.000Z',
    subscriptions: [
      { id: 'sub_secret', customer: 'cus_secret', created: 1767000000, status: 'active', cancel_at_period_end: false,
        metadata: { ki_plan: 'premium', ki_email: 'Member@Example.test' }, items: { data: [{ price: { id: 'price_secret', recurring: { interval: 'month' } } }] } },
      // metadata に無いときは展開した customer のアドレス
      { id: 'sub_secret2', customer: { id: 'cus_secret2', email: 'other@example.test' }, created: 1767000100, status: 'active', cancel_at_period_end: true, metadata: {} },
      // アドレスが取れないものは返さない
      { id: 'sub_secret3', customer: 'cus_secret3', created: 1767000200, status: 'active', metadata: {} },
    ],
    sessions: [
      { id: 'cs_secret', mode: 'subscription', created: 1767000000, expires_at: 1767086400, status: 'expired', payment_status: 'unpaid',
        customer_email: 'buyer@example.test', metadata: { ki_plan: 'premium', ki_email: 'buyer@example.test' } },
      { id: 'cs_oneday', mode: 'payment', created: 1767000000, expires_at: 1767001800, status: 'expired', payment_status: 'unpaid',
        customer_email: 'oneday@example.test', metadata: { ki_product: 'oneday' } },
    ],
  });
  assert.equal(r.schema, ASE_LIFECYCLE_SCHEMA);
  assert.deepEqual(r.subscriptions, [
    { h: h('member@example.test'), created: 1767000000, status: 'active', cancel_at_period_end: false, plan: 'premium', interval: 'month' },
    { h: h('other@example.test'), created: 1767000100, status: 'active', cancel_at_period_end: true, plan: null, interval: null },
  ]);
  assert.deepEqual(r.checkouts, [
    { h: h('buyer@example.test'), created: 1767000000, expires_at: 1767086400, status: 'expired', payment_status: 'unpaid', plan: 'premium' },
  ]);
  const s = JSON.stringify(r);
  for (const leak of ['secret', '@', 'oneday']) assert.equal(s.includes(leak), false, leak);
});

test('hash は小文字・前後の空白なしの sha256 の先頭 32 桁（ASE の envelope-mail と同じ）', () => {
  assert.equal(emailHash('  A@B.test '), h('a@b.test'));
  assert.equal(emailHash('a@b.test').length, 32);
});

test('読む日数は 1〜14（既定 10）・それ以外は null', () => {
  assert.equal(lifecycleDays(undefined), 10);
  assert.equal(lifecycleDays(''), 10);
  assert.equal(lifecycleDays('3'), 3);
  assert.equal(lifecycleDays('14'), 14);
  for (const bad of ['0', '15', '-1', '2.5', 'x']) assert.equal(lifecycleDays(bad), null, bad);
});
