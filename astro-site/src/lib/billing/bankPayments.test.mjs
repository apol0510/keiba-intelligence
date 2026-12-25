/**
 * bankPayments.test.mjs — 銀行振込の入金確認の画面（/admin/payments）
 *
 * 実行: npm run test:bank-payments （🔴 ハンドラが console を使うので `node --test` では動かさない）
 * ネットワークは使わない。fetch（Airtable・確認メールの関数）と Blobs を差し替え、関数の実コードを動かす。
 */
import { test, mock, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { PAYMENT_STATE, bankPlanFor, paymentState, preparePatch, finishPatch } from './bankPayments.js';

const NOW = Date.now();
const day = (n) => new Date(NOW + n * 864e5).toISOString();
const addr = (l) => [l, 'example.com'].join('@');
const ID = 'rec00000000000001';
const KEY = 'k'.repeat(40);
const waiting = (o = {}) => ({ Email: addr('a'), Name: '入金 花子', Plan: 'pro', PlanType: 'pro', plan_type: 'yearly', Status: 'pending', PaymentMethod: 'Bank Transfer', ...o });
const ended = (o = {}) => ({ Email: addr('b'), Name: '更新 太郎', Plan: 'pro', PlanType: 'pro', plan_type: 'monthly-jra', Status: 'inactive', PaymentMethod: 'Bank Transfer', PaymentEmailSent: true, ExpirationDate: day(-90), CancelledAt: '2026-06-01', ...o });

const db = { rec: null, log: [], mail: 'ok', failFinish: false, locks: new Map() };
mock.module('@netlify/blobs', {
  namedExports: {
    connectLambda() {},
    getStore: () => ({
      async set(k, v, o = {}) { if (o.onlyIfNew && db.locks.has(k)) return { modified: false }; db.locks.set(k, v); return { modified: true }; },
      async get(k) { return db.locks.get(k) ?? null; },
      async delete(k) { db.locks.delete(k); },
    }),
  },
});
const realFetch = globalThis.fetch;
const json = (b, status = 200) => new Response(JSON.stringify(b), { status });
const out = () => json({ id: ID, createdTime: '2026-12-01T00:00:00.000Z', fields: db.rec });
globalThis.fetch = async (url, init = {}) => {
  const u = String(url); const method = init.method || 'GET';
  if (u.includes('/send-payment-confirmation-auto')) {
    db.log.push(['MAIL', { status: db.rec.Status, sentFlag: db.rec.PaymentEmailSent === true }]);
    if (db.mail === 'fail') return json({ error: 'x' }, 500);
    if (db.mail === 'ok') Object.assign(db.rec, { PaymentEmailSent: true, AccessEnabled: true, ExpirationDate: day(365), 有効期限: day(365) });
    return json({ success: true, expirationDate: day(365).slice(0, 10) });
  }
  if (!u.startsWith('https://api.airtable.com/v0/appTEST/Customers')) throw new Error(`unexpected fetch ${u}`);
  if (method === 'GET') return u.includes('filterByFormula') ? (db.log.push(['FIND', new URL(u).searchParams.get('filterByFormula')]), json({ records: [{ id: ID, createdTime: '2026-12-01T00:00:00.000Z', fields: db.rec }] })) : out();
  const { fields } = JSON.parse(init.body);
  if (fields.Status === 'active' && db.failFinish) return json({}, 500);
  db.log.push(['PATCH', fields]);
  for (const [k, v] of Object.entries(fields)) { if (v === null || v === false) delete db.rec[k]; else db.rec[k] = v; }
  return out();
};
const realConsole = { log: console.log, warn: console.warn, error: console.error }; const logs = [];
for (const k of Object.keys(realConsole)) console[k] = (...a) => logs.push(a.join(' '));
Object.assign(process.env, { AIRTABLE_API_KEY: 'k', AIRTABLE_BASE_ID: 'appTEST', KI_ADMIN_API_KEY: KEY });
after(() => { globalThis.fetch = realFetch; Object.assign(console, realConsole); });
beforeEach(() => { Object.assign(db, { rec: waiting(), log: [], mail: 'ok', failFinish: false }); db.locks.clear(); logs.length = 0; });

const { handler } = await import('../../../netlify/functions/admin-bank-payments.js');
const call = async (body, { key = KEY, host = 'keiba-intelligence.jp' } = {}) => {
  const r = await handler({ httpMethod: 'POST', headers: { host, ...(key ? { 'x-ki-admin-key': key } : {}) }, body: JSON.stringify(body) });
  return { status: r.statusCode, ...JSON.parse(r.body) };
};
const kinds = () => db.log.map((l) => l[0]);

test('状態: 入金待ち・途中・利用中・それ以外', () => {
  assert.equal(paymentState(waiting(), NOW), PAYMENT_STATE.WAITING);
  assert.equal(paymentState(waiting({ PaymentEmailSent: true, ExpirationDate: day(300) }), NOW), PAYMENT_STATE.FINISHING);
  assert.equal(paymentState(waiting({ Status: 'active', ExpirationDate: day(300) }), NOW), PAYMENT_STATE.ACTIVE);
  assert.equal(paymentState({ PlanType: 'premium', Status: 'active' }, NOW), PAYMENT_STATE.ACTIVE, 'カード払いの会員');
  assert.equal(paymentState({ PlanType: 'free-registered', Status: 'active' }, NOW), PAYMENT_STATE.OTHER);
  assert.equal(paymentState(ended(), NOW), PAYMENT_STATE.OTHER);
});

test('プラン: 入金待ちは申込のまま・再契約と無料会員は年払い', () => {
  assert.equal(bankPlanFor(waiting({ plan_type: 'lifetime' }), NOW), 'lifetime');
  assert.equal(bankPlanFor(waiting({ plan_type: 'unknown' }), NOW), 'yearly');
  assert.equal(bankPlanFor(ended(), NOW), 'yearly');
  assert.deepEqual(preparePatch(waiting(), { nowMs: NOW }), {}, '通常の申込は何も変えない');
  assert.deepEqual(preparePatch(waiting({ PlanType: 'light', Plan: 'light', plan_type: 'light' }), { nowMs: NOW }), {}, '申し込まれたプランを変えない');
  assert.deepEqual(preparePatch(ended(), { nowMs: NOW }), { plan_type: 'yearly', Status: 'pending', PaymentEmailSent: false, CancelledAt: null });
  assert.deepEqual(finishPatch({ PaymentEmailSent: true, AccessEnabled: true }), { Status: 'active' });
});

test('🔴 鍵が無い・違う: 403 で、何も読まない', async () => {
  for (const key of ['', 'x'.repeat(40)]) assert.equal((await call({ action: 'list' }, { key })).status, 403);
  assert.deepEqual(db.log, []);
});

test('一覧と検索', async () => {
  const l = await call({ action: 'list' });
  assert.deepEqual([l.status, l.payments[0].state, l.payments[0].planType], [200, 'waiting', 'yearly']);
  await call({ action: 'search', email: ` ${addr('A').toUpperCase()} ` });
  assert.deepEqual(db.log, [['FIND', 'AND({PaymentMethod} = "Bank Transfer", {Status} = "pending")'], ['FIND', `LOWER({Email}) = "${addr('a')}"`]]);
  assert.equal((await call({ action: 'search', email: '" , 1=1' })).status, 400);
});

test('🔴 入金確認: メールが先・Status=active は最後（Automation と二重に送らない）', async () => {
  const r = await call({ action: 'confirm', recordId: ID });
  assert.deepEqual([r.status, r.payment.state], [200, 'active']);
  assert.deepEqual(kinds(), ['MAIL', 'PATCH']);
  assert.deepEqual(db.log[0][1], { status: 'pending', sentFlag: false });
  assert.deepEqual(db.log[1][1], { Status: 'active' });
  assert.equal(db.locks.size, 0);
  const again = await call({ action: 'confirm', recordId: ID });
  assert.deepEqual([again.status, again.error], [409, 'already_active']);
  assert.equal(kinds().filter((k) => k === 'MAIL').length, 1);
  assert.ok(!logs.join('\n').includes('example.com') && !logs.join('\n').includes('花子'), 'ログにお客様の情報を出さない');
});

test('再契約: 前回の送信済みの印を外してから送り、年払いで有効にする', async () => {
  db.rec = ended();
  const r = await call({ action: 'confirm', recordId: ID });
  assert.deepEqual([r.status, r.payment.state, db.rec.plan_type, 'CancelledAt' in db.rec], [200, 'active', 'yearly', false]);
  assert.deepEqual(kinds(), ['PATCH', 'MAIL', 'PATCH']);
  assert.deepEqual(db.log[1][1], { status: 'pending', sentFlag: false });
});

test('無料会員からの振込: お名前が要る', async () => {
  db.rec = { Email: addr('c'), PlanType: 'free-registered', Status: 'active', AccessEnabled: true };
  assert.equal((await call({ action: 'confirm', recordId: ID })).error, 'name_required');
  assert.deepEqual(db.log, []);
  const r = await call({ action: 'confirm', recordId: ID, name: '無料 次郎' });
  assert.deepEqual([r.status, r.payment.state, db.rec.Name, db.rec.PlanType, db.rec.PaymentMethod], [200, 'active', '無料 次郎', 'pro', 'Bank Transfer']);
});

test('途中の失敗: メールが送れなければ有効にしない・最後だけ落ちたら次は送らずに完了する', async () => {
  db.mail = 'fail';
  assert.equal((await call({ action: 'confirm', recordId: ID })).error, 'mail_failed');
  assert.equal(db.rec.Status, 'pending');
  db.mail = 'ok'; db.failFinish = true;
  assert.equal((await call({ action: 'confirm', recordId: ID })).status, 502);
  db.failFinish = false; db.log = [];
  assert.equal((await call({ action: 'confirm', recordId: ID })).status, 200);
  assert.deepEqual(kinds(), ['PATCH'], 'メールは送り直さない');
});

test('メールの関数の書き込みだけ落ちた: 送信済みの印と有効期限を最後に埋める', async () => {
  db.mail = 'no-write';
  assert.equal((await call({ action: 'confirm', recordId: ID })).status, 200);
  assert.deepEqual([db.rec.PaymentEmailSent, db.rec.AccessEnabled, db.rec.ExpirationDate], [true, true, day(365).slice(0, 10)]);
});

test('🔴 同時の 2 回押し: 片方だけが進む・止まったままの印は 1 分で外れる', async () => {
  const rs = await Promise.all([call({ action: 'confirm', recordId: ID }), call({ action: 'confirm', recordId: ID })]);
  assert.deepEqual(rs.map((r) => r.status).sort(), [200, 409]);
  assert.equal(kinds().filter((k) => k === 'MAIL').length, 1);
  db.rec = waiting(); db.locks.set(ID, String(Date.now() - 61000));
  assert.equal((await call({ action: 'confirm', recordId: ID })).status, 200);
});

test('🔴 プレビューからは送らない・書かない', async () => {
  assert.equal((await call({ action: 'confirm', recordId: ID }, { host: 'deploy-preview-1--keiba-intelligence.netlify.app' })).status, 503);
  assert.deepEqual(db.log, []);
});

test('画面: 鍵はヘッダーで送り、お客様の入力を HTML として入れない・検索に出さない', () => {
  const s = readFileSync(new URL('../../pages/admin/payments/index.astro', import.meta.url), 'utf8');
  assert.match(s, /adminFetch\(/); assert.match(s, /X-Robots-Tag/); assert.doesNotMatch(s, /innerHTML|insertAdjacentHTML/);
});
