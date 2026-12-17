/** 活性化率の記録・集計・集計口の認可（docs/measurements/ACTIVATION_2026_12.md） */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { generateKeyPairSync, sign } from 'node:crypto';
import { recordPremiumView, contractsOf, summarizeActivation, readers, viewPrefix, weekOf, VIEW_MARK_COOKIE } from './activation.js';
import { verifyGithubOidc } from './githubOidc.js';
import { memberKey } from '../points/store.js';
import activationStats from '../../../netlify/functions/activation-stats.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const HOUR = 3600000;
const DAY = 24 * HOUR;
const NOW = Date.parse('2027-01-14T10:00:00+09:00');
const at = (s) => Date.parse(`${s}+09:00`);

function fakeBlobs() {
  const m = new Map();
  return {
    m,
    writes: 0,
    async setJSON(k, v, { onlyIfNew } = {}) { this.writes += 1; if (onlyIfNew && m.has(k)) return { modified: false }; m.set(k, v); return { modified: true }; },
    async get(k) { return m.get(k) ?? null; },
    async list({ prefix }) { return { blobs: [...m.keys()].filter((k) => k.startsWith(prefix)).map((key) => ({ key })) }; },
  };
}
function fakeAstro(host = 'keiba-intelligence.jp') {
  const jar = new Map();
  return {
    jar,
    request: { headers: new Headers({ host }) },
    cookies: { get: (n) => (jar.has(n) ? { value: jar.get(n) } : undefined), set: (n, v) => jar.set(n, v) },
  };
}
const PAID = { showBetting: true, email: 'Member@Example.com', preview: false };

test('記録: 会員 × 日 で 1 回・最初の時刻だけ・メールアドレスを保存しない', async () => {
  const store = fakeBlobs();
  const astro = fakeAstro();
  const t = at('2026-12-20T09:00:00');
  assert.equal(await recordPremiumView(astro, PAID, { store, nowMs: t }), 'recorded');
  assert.equal(await recordPremiumView(astro, PAID, { store, nowMs: t + HOUR }), 'skipped');
  assert.equal(store.writes, 1, '印があれば書き込みもしない');
  assert.equal(await recordPremiumView(fakeAstro(), { ...PAID, email: ' member@example.com' }, { store, nowMs: t + 2 * HOUR }), 'recorded');
  assert.deepEqual([...store.m.entries()], [[`${viewPrefix('member@example.com')}2026-12-20`, { at: t }]], '別の端末でも最初の時刻を残す');
  assert.equal(await recordPremiumView(astro, PAID, { store, nowMs: t + DAY }), 'recorded');
  assert.equal(store.m.size, 2);
  assert.ok(!/example|@/i.test(JSON.stringify([...store.m]) + astro.jar.get(VIEW_MARK_COOKIE)));
});

test('記録: 無料・プレビュー・本番以外のホストでは書かない', async () => {
  const store = fakeBlobs();
  await recordPremiumView(fakeAstro(), { ...PAID, showBetting: false }, { store });
  await recordPremiumView(fakeAstro(), { ...PAID, preview: true }, { store });
  await recordPremiumView(fakeAstro('deploy-preview-1--keiba-intelligence.netlify.app'), PAID, { store });
  await recordPremiumView(fakeAstro(), null, { store });
  assert.equal(store.writes, 0);
});

test('記録: 保存の失敗・遅延で例外を出さず、待ち時間も超えない（印も付けない）', async () => {
  const astro = fakeAstro();
  assert.equal(await recordPremiumView(astro, PAID, { store: { setJSON: async () => { throw new Error('down'); } } }), 'failed');
  const t0 = Date.now();
  assert.equal(await recordPremiumView(astro, PAID, { store: { setJSON: () => new Promise(() => {}) }, timeoutMs: 30 }), 'failed');
  assert.ok(Date.now() - t0 < 500);
  assert.equal(astro.jar.size, 0);
});

const sub = (email, join, end = null, extra = {}) => ({
  status: end ? 'canceled' : 'active', start_date: at(join) / 1000, ended_at: end ? at(end) / 1000 : null,
  metadata: { ki_plan: 'premium', ki_email: email }, ...extra,
});

test('契約: 他事業の契約と、支払いが成立しなかった契約を除く', () => {
  const rows = contractsOf([
    sub('a@example.com', '2026-12-20T09:00:00'),
    sub('b@example.com', '2026-12-20T09:00:00', null, { status: 'incomplete_expired' }),
    sub('c@example.com', '2026-12-20T09:00:00', null, { metadata: { plan: 'other' } }),
  ]);
  assert.deepEqual(rows.map((r) => r.email), ['a@example.com']);
});

test('集計: 48 時間の境目・計測開始前・14 日以内の終了を数え、会員を識別できる値を出さない', async () => {
  const activationStore = fakeBlobs();
  const pointsStore = fakeBlobs();
  const view = (email, s) => activationStore.m.set(`${viewPrefix(email)}${s.slice(0, 10)}`, { at: at(s) });
  const login = (email, s) => pointsStore.m.set(memberKey(email), { hist: [{ key: `login:${s}`, at: at(s) }, { key: 'paid:2026-12', at: at(s) }] });
  view('z@example.com', '2026-12-18T12:00:00'); // 最初の記録 → 計測開始は 12-19
  view('in@example.com', '2026-12-23T09:00:00'); // ちょうど 48 時間
  view('late@example.com', '2026-12-23T09:00:01');
  login('pre@example.com', '2026-12-06T08:00:00');
  const contracts = contractsOf([
    sub('old@example.com', '2026-11-20T09:00:00'), // 対象期間より前
    sub('pre@example.com', '2026-12-05T09:00:00'), // 活性化率の計測開始前
    sub('in@example.com', '2026-12-21T09:00:00'),
    sub('late@example.com', '2026-12-21T09:00:00', '2026-12-25T09:00:00'),
    sub('new@example.com', '2027-01-13T09:00:00'), // まだ 48 時間たっていない
    sub('old@example.com', '2026-12-22T09:00:00'), // 再加入
  ]);
  const r = await readers({ activationStore, pointsStore, pointsKeyOf: memberKey });
  assert.equal(r.instrumentedFrom, '2026-12-19');
  const s = await summarizeActivation({ contracts, ...r, nowMs: NOW });
  assert.deepEqual(s.totals, { joined: 5, activation_rate_pct: 33.3, activation_due: 3, site_visit_48h_pct: 25, site_visit_due: 4, early_churn_pct: 25, early_churn_due: 4 });
  assert.deepEqual(s.relation.prediction_view_48h, { yes: { contracts: 1, ended_14d: 0 }, no: { contracts: 2, ended_14d: 1 } });
  assert.deepEqual(s.relation.site_visit_48h, { yes: { contracts: 1, ended_14d: 0 }, no: { contracts: 3, ended_14d: 1 } });
  assert.deepEqual(s.weeks.map((w) => [w.week, w.joined, w.rejoined]), [['2026-11-30', 1, 0], ['2026-12-21', 3, 1], ['2027-01-11', 1, 0]]);
  assert.ok(!/@|example/.test(JSON.stringify(s)));
});

test('集計: 記録が無い間は活性化率を 0% ではなく null にする', async () => {
  const r = await readers({ activationStore: fakeBlobs(), pointsStore: fakeBlobs(), pointsKeyOf: memberKey });
  const s = await summarizeActivation({ contracts: contractsOf([sub('a@example.com', '2026-12-20T09:00:00')]), ...r, nowMs: NOW });
  assert.equal(s.instrumented_from, null);
  assert.equal(s.totals.activation_rate_pct, null);
  assert.equal(s.totals.site_visit_48h_pct, 0);
});

test('週は JST の月曜始まり', () => {
  assert.equal(weekOf(at('2026-12-20T23:59:00')), '2026-12-14');
  assert.equal(weekOf(at('2026-12-21T00:00:00')), '2026-12-21');
});

// ---------------------------------------------------------------- 集計口の認可

const { publicKey, privateKey } = generateKeyPairSync('rsa', { modulusLength: 2048 });
const other = generateKeyPairSync('rsa', { modulusLength: 2048 });
const fetchImpl = async () => ({ ok: true, json: async () => ({ keys: [{ ...publicKey.export({ format: 'jwk' }), kid: 'k1' }] }) });
const REPO = 'apol0510/keiba-intelligence';
const CLAIMS = {
  iss: 'https://token.actions.githubusercontent.com', aud: 'ki-activation-stats', exp: NOW / 1000 + 300, nbf: NOW / 1000 - 10,
  repository: REPO, ref: 'refs/heads/main', workflow_ref: `${REPO}/.github/workflows/activation-weekly.yml@refs/heads/main`,
};
const b64 = (o) => Buffer.from(JSON.stringify(o)).toString('base64url');
function jwt(claims, { key = privateKey, header = { alg: 'RS256', kid: 'k1' } } = {}) {
  const body = `${b64(header)}.${b64(claims)}`;
  return `${body}.${sign('RSA-SHA256', Buffer.from(body), key).toString('base64url')}`;
}
const check = (token) => verifyGithubOidc(token, { audience: 'ki-activation-stats', workflow: 'activation-weekly.yml', nowMs: NOW, fetchImpl });

test('🔴 集計口: 本 repo の main のこの workflow だけを通す', async () => {
  assert.equal(await check(jwt(CLAIMS)), true);
  const bad = {
    repository: 'someone/keiba-intelligence', ref: 'refs/pull/1/merge', aud: 'other', iss: 'https://example.com', exp: NOW / 1000 - 1,
    workflow_ref: `${REPO}/.github/workflows/pr-ci.yml@refs/heads/main`,
  };
  for (const [k, v] of Object.entries(bad)) assert.equal(await check(jwt({ ...CLAIMS, [k]: v })), false, k);
  assert.equal(await check(jwt(CLAIMS, { key: other.privateKey })), false, '別の鍵の署名');
  assert.equal(await check(jwt(CLAIMS, { header: { alg: 'none', kid: 'k1' } })), false, 'alg none');
  assert.equal(await check(''), false);
  assert.equal(await check('a.b.c'), false);
});

test('🔴 集計口: token が無ければ 403・GET 以外は 405', async () => {
  const url = 'https://keiba-intelligence.jp/.netlify/functions/activation-stats';
  assert.equal((await activationStats(new Request(url))).status, 403);
  assert.equal((await activationStats(new Request(url, { method: 'POST' }))).status, 405);
});

test('配線: 有料の 3 ページすべてが、入場判定の後に記録し GA4 イベントを出す', () => {
  for (const f of ['nankan/index.astro', 'jra/index.astro', '[slug].astro']) {
    const src = fs.readFileSync(path.join(ROOT, 'src/pages/prediction', f), 'utf8');
    const gate = src.indexOf('if (denied) return Astro.redirect');
    assert.ok(gate > 0 && src.indexOf('await recordPremiumView(Astro, entitlement)') > gate, f);
    assert.ok(src.includes('<PremiumViewEvent board='), f);
  }
});
