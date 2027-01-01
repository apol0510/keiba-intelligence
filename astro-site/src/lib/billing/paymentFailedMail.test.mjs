/** 決済失敗の案内メール（ネットワーク不使用）。正本: docs/measurements/PAID_CHURN_2026_12.md */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { notifyPaymentFailed, paymentFailedMail, shouldNotifyPaymentFailed } from './paymentFailedMail.js';

const BASE = 'https://keiba-intelligence.jp';
const invoice = (o = {}) => ({ id: 'in_1', billing_reason: 'subscription_cycle', attempt_count: 1, ...o });
function setup(status = 202) {
  const m = new Map(); const sent = [];
  return {
    m, sent,
    store: {
      async setJSON(k, v, o) { if (o?.onlyIfNew && m.has(k)) return { modified: false }; m.set(k, v); return { modified: true }; },
      async delete(k) { m.delete(k); },
    },
    fetchImpl: async (url, init) => { sent.push(JSON.parse(init.body)); if (status === 'throw') throw new Error('network'); return { ok: status < 300, status }; },
  };
}
const run = (s, o = {}) => notifyPaymentFailed({ invoice: invoice(), email: 'a@example.com', store: s.store, fetchImpl: s.fetchImpl, base: BASE, env: { SENDGRID_API_KEY: 'x' }, ...o });

test('更新の失敗で本人だけに 1 通・同じ請求の再試行では送らない・次の請求ではまた送る', async () => {
  const s = setup();
  assert.equal(await run(s), 'sent');
  assert.equal(await run(s, { invoice: invoice({ attempt_count: 2 }) }), 'already');
  assert.equal(await run(s, { invoice: invoice({ id: 'in_2' }) }), 'sent');
  assert.equal(s.sent.length, 2);
  assert.deepEqual(s.sent[0].personalizations, [{ to: [{ email: 'a@example.com' }] }]);
  assert.equal(JSON.stringify([...s.m]).includes('@'), false, '記録にメールアドレスを残さない');
});

test('同時に届いた通知でも 1 通', async () => {
  const s = setup();
  assert.deepEqual((await Promise.all([run(s), run(s)])).sort(), ['already', 'sent']);
});

test('初回の申し込みの失敗・最後の失敗・記録先が無いときは送らない', async () => {
  const s = setup();
  assert.equal(await run(s, { invoice: invoice({ billing_reason: 'subscription_create' }) }), 'skipped');
  assert.equal(await run(s, { invoice: invoice({ attempt_count: 9 }) }), 'skipped');
  assert.equal(await run(s, { store: null }), 'skipped');
  assert.equal(s.sent.length, 0);
  assert.equal(shouldNotifyPaymentFailed(invoice({ attempt_count: 8 })), true);
});

test('送信を断られたら次の通知で送り直す・届いたか分からないときは送り直さない', async () => {
  const refused = setup(500);
  assert.equal(await run(refused), 'failed');
  assert.equal(refused.m.size, 0);
  const unknown = setup('throw');
  assert.equal(await run(unknown), 'failed');
  assert.equal(await run(unknown), 'already');
});

test('本文: 更新する場所と返信先があり、解約・金額を書かない', () => {
  const mail = paymentFailedMail('a@example.com', BASE);
  assert.ok(mail.text.includes(`${BASE}/mypage`) && mail.html.includes(`${BASE}/mypage`));
  assert.equal(/解約|退会|円/.test(mail.subject + mail.text + mail.html), false);
});

test('webhook: プレビューでは送らない・会員台帳に居る人だけ', () => {
  const src = readFileSync(new URL('../../../netlify/functions/stripe-webhook.js', import.meta.url), 'utf8');
  const block = src.slice(src.indexOf("case 'invoice.payment_failed'"), src.indexOf('default:', src.indexOf("case 'invoice.payment_failed'")));
  assert.match(block, /if \(known && !isMailSendBlocked\(event\.headers\)\)/);
  assert.ok(block.indexOf('applyPlan') < block.indexOf('notifyPaymentFailed'));
});
