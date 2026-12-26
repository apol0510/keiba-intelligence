/**
 * stripeCheckout.test.mjs — Checkout 開始 / カスタマーポータルの E2E（ネットワーク不使用）
 *
 * 実行: npm run test:stripe（astro-site 直下から）
 *
 * 🔴 本番 Stripe を叩かない。`stripe` モジュールを差し替えて
 *    **関数が Stripe へ渡す内容**と **認可・fail-closed** を検証する。
 *    Checkout 画面と実決済は外部 write のため対象外。
 *
 * 固定する不変条件（docs/RENEWAL_2026_08.md §6.2）:
 *   1. POST のみ・**ログイン必須**
 *   2. 🔴 email は **セッション由来のものだけ**を使う（クライアントの申告を信用しない）
 *   3. 秘密鍵 / Price ID 未設定は 503（推測で課金しない）
 *   4. metadata に ki_plan / ki_email を入れる（webhook が tier を復元できる）
 *   5. Stripe のエラー内容を呼び出し元へ返さない
 */

import { test, mock, before, beforeEach } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { TIER } from '../auth/tiers.js';
import { signSession, SESSION_COOKIE_NAME } from '../auth/session.js';

const SECRET_KEY = 'sk_test_only_do_not_use_in_production';
const SESSION_SECRET = 'session-secret-for-test-only';
const PRICE_ID = 'price_test_premium';
const ALICE = 'alice@example.com';
const NOW = Date.parse('2026-09-01T00:00:00Z');

/** Stripe へ渡された内容を記録する。 */
const calls = { checkout: [], customers: [], subscriptions: [], promotionCodes: [], portal: [], portalConfigs: [] };
/** Stripe 側に存在するポータル構成（テストごとに差し替える）。 */
const portalState = { configs: [] };
const behavior = { checkoutUrl: 'https://checkout.stripe.test/s/1', customers: [], subscriptions: {}, portalUrl: 'https://portal.stripe.test/p/1', promotionCodes: [], throwOn: null };

before(() => {
  process.env.SESSION_SIGNING_SECRET = SESSION_SECRET;

  mock.module('stripe', {
    defaultExport: class StripeStub {
      constructor(key) { this.key = key; }
      checkout = {
        sessions: {
          create: async (params) => {
            calls.checkout.push(params);
            if (behavior.throwOn === 'checkout') throw new Error('stripe exploded: card_declined');
            return { id: 'cs_test', url: behavior.checkoutUrl };
          },
        },
      };
      customers = {
        list: async (params) => {
          calls.customers.push(params);
          if (behavior.throwOn === 'customers') throw new Error('stripe exploded');
          return { data: behavior.customers };
        },
      };
      subscriptions = {
        list: async (params) => {
          calls.subscriptions.push(params);
          if (behavior.throwOn === 'subscriptions') throw new Error('stripe exploded');
          return { data: behavior.subscriptions[params.customer] || [] };
        },
      };
      promotionCodes = {
        list: async (params) => {
          calls.promotionCodes.push(params);
          if (behavior.throwOn === 'promotionCodes') throw new Error('stripe exploded');
          return { data: behavior.promotionCodes };
        },
      };
      billingPortal = {
        configurations: {
          list: async () => ({ data: portalState.configs.filter((c) => c.active) }),
          create: async (params) => {
            calls.portalConfigs.push({ op: 'create', params });
            const c = { id: `bpc_${portalState.configs.length + 1}`, active: true, login_page: { enabled: false }, ...params };
            portalState.configs.push(c);
            return c;
          },
          update: async (id, params) => {
            calls.portalConfigs.push({ op: 'update', id, params });
            const c = portalState.configs.find((x) => x.id === id);
            Object.assign(c, params);
            return c;
          },
        },
        sessions: {
          create: async (params) => {
            calls.portal.push(params);
            if (behavior.throwOn === 'portal') throw new Error('stripe exploded');
            return { url: behavior.portalUrl };
          },
        },
      };
    },
  });
});

/**
 * `STRIPE_PORTAL_RETURN_URL` の fixture。
 *
 * 🔴 **本番 URL を書かない。** Netlify の Secret Scanning は
 *    「production env の値」と「リポジトリ内の文字列」の一致を検出する。
 *    値が秘密かどうかは問わない。本番 URL を書くと、その env を production に
 *    設定した瞬間にビルドが `exit code 2` で落ちる（2026-09-06 に発生）。
 *    🔴 `SECRETS_SCAN_OMIT_*` で回避しない。**非本番の fixture を使う**方を守る。
 */
const PORTAL_RETURN_URL_FIXTURE = 'https://portal-return.invalid/mypage';

beforeEach(() => {
  calls.checkout = []; calls.customers = []; calls.subscriptions = []; calls.portal = []; calls.portalConfigs = [];
  calls.promotionCodes = [];
  behavior.promotionCodes = [];
  portalState.configs = [];
  behavior.checkoutUrl = 'https://checkout.stripe.test/s/1';
  behavior.customers = [];
  behavior.subscriptions = {};
  behavior.portalUrl = 'https://portal.stripe.test/p/1';
  behavior.throwOn = null;
  process.env['STRIPE_SECRET_KEY'] = SECRET_KEY;
  process.env['STRIPE_PRICE_PREMIUM'] = PRICE_ID;
  process.env['STRIPE_PORTAL_RETURN_URL'] = PORTAL_RETURN_URL_FIXTURE;
});

function cookieFor(email, tier = TIER.FREE, secret = SESSION_SECRET) {
  const s = signSession({ email, tier, secret, nowMs: Date.now() });
  assert.ok(s.ok, s.reason);
  return `${SESSION_COOKIE_NAME}=${encodeURIComponent(s.token)}`;
}

async function checkout({ cookie, body = { plan: 'premium' }, method = 'POST', origin } = {}) {
  const { handler } = await import('../../../netlify/functions/stripe-create-checkout.js');
  return handler({
    httpMethod: method,
    headers: { cookie: cookie ?? undefined, origin, host: 'keiba-intelligence.jp' },
    body: typeof body === 'string' ? body : JSON.stringify(body),
  });
}

async function portal({ cookie, method = 'POST' } = {}) {
  const { handler } = await import('../../../netlify/functions/stripe-portal.js');
  return handler({
    httpMethod: method,
    headers: { cookie: cookie ?? undefined, host: 'keiba-intelligence.jp' },
    body: '{}',
  });
}

/* ---------- Checkout: 認可 ---------- */

test('🔴 未ログインでは Checkout を開始できない（401・Stripe を叩かない）', async () => {
  const res = await checkout({ cookie: null });
  assert.equal(res.statusCode, 401);
  assert.equal(JSON.parse(res.body).error, 'login_required');
  assert.equal(calls.checkout.length, 0);
});

test('使えるプロモーションコードが無ければ入力欄を出さない・1 件でもあれば出す・確認できなければ従来どおり', async () => {
  const cookie = cookieFor(ALICE);
  assert.equal((await checkout({ cookie })).statusCode, 200);
  assert.deepEqual(calls.promotionCodes[0], { active: true, limit: 1 });
  assert.equal('allow_promotion_codes' in calls.checkout[0], false);

  behavior.promotionCodes = [{ id: 'promo_test' }];
  assert.equal((await checkout({ cookie })).statusCode, 200);
  assert.equal(calls.checkout[1].allow_promotion_codes, true);

  behavior.throwOn = 'promotionCodes';
  assert.equal((await checkout({ cookie })).statusCode, 200, 'コードの確認に失敗しても申込は止めない');
  assert.equal(calls.checkout[2].allow_promotion_codes, true);
});

test('🔴 改竄された Cookie では開始できない', async () => {
  const res = await checkout({ cookie: cookieFor(ALICE, TIER.PREMIUM, 'attacker-secret') });
  assert.equal(res.statusCode, 401);
  assert.equal(calls.checkout.length, 0);
});

test('🔴 署名鍵が無ければ開始できない（fail-closed）', async () => {
  const cookie = cookieFor(ALICE);
  delete process.env.SESSION_SIGNING_SECRET;
  const res = await checkout({ cookie });
  process.env.SESSION_SIGNING_SECRET = SESSION_SECRET;
  assert.equal(res.statusCode, 401);
  assert.equal(calls.checkout.length, 0);
});

test('POST 以外・壊れた本文は Stripe を叩かない', async () => {
  assert.equal((await checkout({ cookie: cookieFor(ALICE), method: 'GET' })).statusCode, 405);
  assert.equal((await checkout({ cookie: cookieFor(ALICE), method: 'OPTIONS' })).statusCode, 200);
  assert.equal((await checkout({ cookie: cookieFor(ALICE), body: '{壊れ' })).statusCode, 400);
  assert.equal(calls.checkout.length, 0);
});

/* ---------- Checkout: 正常系と渡す内容 ---------- */

test('E2E: ログイン済みなら Checkout URL が返り、metadata が webhook と噛み合う', async () => {
  const res = await checkout({ cookie: cookieFor(ALICE) });
  assert.equal(res.statusCode, 200);
  assert.equal(JSON.parse(res.body).url, behavior.checkoutUrl);

  const p = calls.checkout[0];
  assert.equal(p.mode, 'subscription');
  assert.deepEqual(p.line_items, [{ price: PRICE_ID, quantity: 1 }]);
  assert.deepEqual(p.metadata, { ki_plan: 'premium', ki_email: ALICE, ki_price_id: PRICE_ID });
  assert.deepEqual(p.subscription_data.metadata, { ki_plan: 'premium', ki_email: ALICE, ki_price_id: PRICE_ID });
  // 🔴 metadata の Price ID は line_items と同じ（＝サーバー側で確定した値）
  assert.equal(p.metadata.ki_price_id, p.line_items[0].price);
  assert.equal(p.customer_email, ALICE);
  assert.match(p.success_url, /\/mypage\?checkout=success$/);
  assert.match(p.cancel_url, /\/pricing\?checkout=cancelled$/);
  // 🔴 金額をコードから送らない（請求額の正本は Stripe の Price）
  assert.equal(p.line_items[0].price_data, undefined);
  assert.equal(p.amount, undefined);
});

/* ---------- Checkout: 申込元の分類 ki_entry（CHECKOUT_ATTRIBUTION_2026_10.md） ---------- */

/** Airtable の顧客レコードを差し替えて Checkout を開く（ネットワーク不使用）。 */
async function checkoutWithCustomer(fieldsOrBehavior, extra = {}) {
  const savedFetch = globalThis.fetch;
  const airtableCalls = [];
  process.env.AIRTABLE_API_KEY = 'key_test';
  process.env.AIRTABLE_BASE_ID = 'app_test';
  globalThis.fetch = async (url, init) => {
    airtableCalls.push({ url: String(url), init });
    if (fieldsOrBehavior === 'throw') throw new Error('airtable down');
    if (fieldsOrBehavior === 'error') return { ok: false, status: 500, json: async () => ({}) };
    return { ok: true, json: async () => ({ records: fieldsOrBehavior ? [{ id: 'recX', fields: { Email: ALICE, Name: 'Alice', ...fieldsOrBehavior } }] : [] }) };
  };
  try {
    const res = await checkout({ cookie: cookieFor(ALICE), ...extra });
    return { res, p: calls.checkout[0], airtableCalls };
  } finally {
    globalThis.fetch = savedFetch;
    delete process.env.AIRTABLE_API_KEY;
    delete process.env.AIRTABLE_BASE_ID;
  }
}

const ENTRY_ENUM = ['new', 'free', 'pending', 'lapsed', 'withdrawn'];

for (const [label, fields, expected] of [
  ['登録 24 時間以内 → new', { PlanType: 'free-registered', Status: 'active', CreatedAt: new Date(Date.now() - 3600e3).toISOString() }, 'new'],
  ['無料会員 → free', { PlanType: 'free-registered', Status: 'active', CreatedAt: '2026-01-01T00:00:00.000Z' }, 'free'],
  ['入金確認前 → pending', { PlanType: 'premium', Status: 'pending' }, 'pending'],
  ['期限切れの元会員 → lapsed', { PlanType: 'premium', Status: 'active', ExpirationDate: '2026-01-31' }, 'lapsed'],
  ['退会・契約終了 → withdrawn', { PlanType: 'free', Status: 'inactive', CancelledAt: '2026-10-07' }, 'withdrawn'],
]) {
  test(`ki_entry: ${label}（session / subscription の両方・列挙値だけ）`, async () => {
    const { res, p, airtableCalls } = await checkoutWithCustomer(fields);
    assert.equal(res.statusCode, 200);
    assert.equal(p.metadata.ki_entry, expected);
    assert.equal(p.subscription_data.metadata.ki_entry, expected);
    assert.ok(ENTRY_ENUM.includes(p.metadata.ki_entry));
    // 既存の metadata は不変
    assert.equal(p.metadata.ki_plan, 'premium');
    assert.equal(p.metadata.ki_email, ALICE);
    assert.equal(p.metadata.ki_price_id, PRICE_ID);
    // 🔴 読むのは本人（セッションの email）の 1 件だけ・GET のみ
    assert.equal(airtableCalls.length, 1);
    assert.equal(airtableCalls[0].init.method, 'GET');
    assert.ok(airtableCalls[0].url.includes(encodeURIComponent(`{Email} = "${ALICE}"`)));
  });
}

test('🔴 ki_entry は列挙値だけ: 顧客の他の値（氏名・日付・Status 文字列）を metadata に入れない', async () => {
  const { p } = await checkoutWithCustomer({ PlanType: 'free-registered', Status: 'active', CreatedAt: '2026-01-01T00:00:00.000Z' });
  const extraKeys = Object.keys(p.metadata).filter((k) => !['ki_plan', 'ki_email', 'ki_price_id'].includes(k));
  assert.deepEqual(extraKeys, ['ki_entry']);
  assert.ok(ENTRY_ENUM.includes(p.metadata.ki_entry));
  const json = JSON.stringify(p);
  for (const leaked of ['Alice', '2026-01-01', 'recX', 'free-registered']) assert.equal(json.includes(leaked), false, leaked);
});

test('🔴 本文で ki_entry を申告しても使わない（サーバー側の顧客レコードだけで決める）', async () => {
  const { p } = await checkoutWithCustomer(null, { body: { plan: 'premium', ki_entry: 'withdrawn', entry: 'lapsed', metadata: { ki_entry: 'x' } } });
  assert.equal('ki_entry' in p.metadata, false, '顧客が見つからないのに申告値が入った');
  assert.equal('ki_entry' in p.subscription_data.metadata, false);
});

for (const [label, behaviorOrFields] of [
  ['Airtable が例外', 'throw'],
  ['Airtable が 500', 'error'],
  ['有料の閲覧権がある（プラン変更）', { PlanType: 'premium', Status: 'active' }],
  ['未知の Status', { PlanType: 'free-registered', Status: 'suspended' }],
]) {
  test(`ki_entry: ${label} → 付けない・Checkout は止めない`, async () => {
    const { res, p } = await checkoutWithCustomer(behaviorOrFields);
    assert.equal(res.statusCode, 200);
    assert.deepEqual(p.metadata, { ki_plan: 'premium', ki_email: ALICE, ki_price_id: PRICE_ID });
    assert.deepEqual(p.subscription_data.metadata, { ki_plan: 'premium', ki_email: ALICE, ki_price_id: PRICE_ID });
  });
}

/* ---------- Checkout: 最初の流入元 ki_source（CHECKOUT_ATTRIBUTION_2026_10.md §6） ---------- */

for (const v of ['search', 'youtube', 'ai', 'referral', 'email', 'direct']) {
  test(`ki_source: Cookie ki_fsrc=${v} → session / subscription の両方に ${v}（ki_entry と並ぶ）`, async () => {
    const { res, p } = await checkoutWithCustomer(
      { PlanType: 'free-registered', Status: 'active', CreatedAt: '2026-01-01T00:00:00.000Z' },
      { cookie: `${cookieFor(ALICE)}; ki_fsrc=${v}` },
    );
    assert.equal(res.statusCode, 200);
    assert.equal(p.metadata.ki_source, v);
    assert.equal(p.subscription_data.metadata.ki_source, v);
    assert.equal(p.metadata.ki_entry, 'free');
    assert.equal(p.metadata.ki_plan, 'premium');
    assert.equal(p.metadata.ki_price_id, PRICE_ID);
  });
}

for (const [label, extraCookie] of [
  ['Cookie なし', ''],
  ['列挙値でない', '; ki_fsrc=https%3A%2F%2Fexample.com'],
  ['メールアドレスらしい値', `; ki_fsrc=${encodeURIComponent(ALICE)}`],
  ['空', '; ki_fsrc='],
]) {
  test(`ki_source: ${label} → 付けない・Checkout は止めない`, async () => {
    const { res, p } = await checkoutWithCustomer(null, { cookie: `${cookieFor(ALICE)}${extraCookie}` });
    assert.equal(res.statusCode, 200);
    assert.deepEqual(p.metadata, { ki_plan: 'premium', ki_email: ALICE, ki_price_id: PRICE_ID });
    assert.deepEqual(p.subscription_data.metadata, { ki_plan: 'premium', ki_email: ALICE, ki_price_id: PRICE_ID });
  });
}

test('🔴 本文で ki_source を申告しても使わない（Cookie の列挙値だけ）', async () => {
  const { p } = await checkoutWithCustomer(null, { body: { plan: 'premium', ki_source: 'youtube', source: 'ai', metadata: { ki_source: 'x' } } });
  assert.equal('ki_source' in p.metadata, false);
  assert.equal('ki_source' in p.subscription_data.metadata, false);
});

test('🔴 ki_price_id はサーバー側で確定した priceId（クライアント申告を使わない）', async () => {
  const res = await checkout({
    cookie: cookieFor(ALICE),
    // クライアントが別の Price を申告してくる
    body: {
      plan: 'premium',
      price: 'price_attacker', priceId: 'price_attacker',
      ki_price_id: 'price_attacker',
      metadata: { ki_price_id: 'price_attacker' },
    },
  });
  assert.equal(res.statusCode, 200);
  const p = calls.checkout[0];
  assert.equal(p.metadata.ki_price_id, PRICE_ID, '🔴 クライアント申告の Price を使っている');
  assert.equal(p.line_items[0].price, PRICE_ID);
  assert.equal(JSON.stringify(p).includes('price_attacker'), false, '🔴 申告値が混入している');
});

test('🔴 Price ID が env に無ければ Checkout を作らない（推測補完しない）', async () => {
  const saved = process.env['STRIPE_PRICE_PREMIUM'];
  delete process.env['STRIPE_PRICE_PREMIUM'];
  try {
    calls.checkout = [];
    const res = await checkout({ cookie: cookieFor(ALICE) });
    assert.equal(res.statusCode, 503, 'Price 未設定で課金導線が開いている');
    assert.equal(JSON.parse(res.body).error, 'plan_not_configured');
    assert.equal(calls.checkout.length, 0, 'Stripe を叩いている');
  } finally {
    if (saved !== undefined) process.env['STRIPE_PRICE_PREMIUM'] = saved;
  }
});

test('🔴 email はセッション由来だけ。本文の申告を無視する', async () => {
  const res = await checkout({
    cookie: cookieFor(ALICE),
    body: { plan: 'premium', email: 'victim@example.com', customer_email: 'victim@example.com' },
  });
  assert.equal(res.statusCode, 200);
  const p = calls.checkout[0];
  assert.equal(p.customer_email, ALICE, '他人の email で購入できてしまう');
  assert.equal(p.metadata.ki_email, ALICE);
  assert.equal(JSON.stringify(p).includes('victim@example.com'), false);
});

test('🔴 未知のプランは 400（保留中のライトも開始できない）', async () => {
  for (const plan of ['light', 'admin', '', undefined, 123]) {
    calls.checkout = [];
    const res = await checkout({ cookie: cookieFor(ALICE), body: { plan } });
    assert.equal(res.statusCode, 400, `plan=${plan}`);
    assert.equal(calls.checkout.length, 0);
  }
});

test('🔴 秘密鍵 / Price ID 未設定は 503（推測で課金しない）', async () => {
  delete process.env['STRIPE_SECRET_KEY'];
  let res = await checkout({ cookie: cookieFor(ALICE) });
  assert.equal(res.statusCode, 503);
  assert.equal(JSON.parse(res.body).error, 'billing_not_configured');

  process.env['STRIPE_SECRET_KEY'] = SECRET_KEY;
  delete process.env['STRIPE_PRICE_PREMIUM'];
  res = await checkout({ cookie: cookieFor(ALICE) });
  assert.equal(res.statusCode, 503);
  assert.equal(JSON.parse(res.body).error, 'plan_not_configured');
  assert.equal(calls.checkout.length, 0);
});

test('🔴 Stripe の例外内容を呼び出し元へ返さない', async () => {
  behavior.throwOn = 'checkout';
  const res = await checkout({ cookie: cookieFor(ALICE) });
  assert.equal(res.statusCode, 502);
  assert.equal(JSON.parse(res.body).error, 'checkout_unavailable');
  assert.ok(!/card_declined|exploded|Error:/i.test(res.body));
});

test('URL が返らなければ 502', async () => {
  behavior.checkoutUrl = undefined;
  const res = await checkout({ cookie: cookieFor(ALICE) });
  assert.equal(res.statusCode, 502);
});

test('許可外の Origin へ CORS を開かない', async () => {
  const res = await checkout({ cookie: cookieFor(ALICE), origin: 'https://evil.example' });
  assert.equal(res.headers['Access-Control-Allow-Origin'], 'https://keiba-intelligence.jp');
});

/* ---------- Customer Portal（カード変更・請求履歴。🔴 解約はできない） ---------- */

test('🔴 未ログインではポータルを開けない', async () => {
  const res = await portal({ cookie: null });
  assert.equal(res.statusCode, 401);
  assert.equal(calls.customers.length, 0);
});

test('E2E: 有料会員はポータル URL を受け取れる（解約できない構成で開く）', async () => {
  behavior.customers = [{ id: 'cus_alice' }];
  const res = await portal({ cookie: cookieFor(ALICE, TIER.PREMIUM) });
  assert.equal(res.statusCode, 200);
  assert.equal(JSON.parse(res.body).url, behavior.portalUrl);

  // 🔴 顧客はセッションの email で引く（クライアント申告を使わない）
  assert.deepEqual(calls.customers[0], { email: ALICE, limit: 1 });
  assert.equal(calls.portal[0].customer, 'cus_alice');
  assert.equal(calls.portal[0].return_url, PORTAL_RETURN_URL_FIXTURE);

  // 🔴 KI 管理の構成（解約・プラン変更・メール変更なし）で開く
  const cfg = portalState.configs.find((c) => c.id === calls.portal[0].configuration);
  assert.ok(cfg, 'ポータルを構成なし（アカウント既定）で開いた');
  assert.equal(cfg.features.subscription_cancel.enabled, false);
  assert.equal(cfg.features.subscription_update.enabled, false);
  assert.equal(cfg.features.payment_method_update.enabled, true);
  assert.equal(cfg.features.invoice_history.enabled, true);
  assert.ok(!cfg.features.customer_update.allowed_updates.includes('email'));
});

test('🔴 ポータル構成は作り直さない（2 回目以降は既存を使う）', async () => {
  behavior.customers = [{ id: 'cus_alice' }];
  await portal({ cookie: cookieFor(ALICE, TIER.PREMIUM) });
  await portal({ cookie: cookieFor(ALICE, TIER.PREMIUM) });
  assert.equal(calls.portalConfigs.filter((c) => c.op === 'create').length, 1);
  assert.equal(calls.portal[0].configuration, calls.portal[1].configuration);
});

test('🔴 KI の構成が解約可能に変えられていたら、開く前に解約不可へ戻す', async () => {
  behavior.customers = [{ id: 'cus_alice' }];
  portalState.configs = [{
    id: 'bpc_tampered', active: true, login_page: { enabled: false },
    metadata: { ki_portal: 'no-cancel-v1' },
    features: { subscription_cancel: { enabled: true, mode: 'at_period_end' }, subscription_update: { enabled: false }, customer_update: { enabled: false, allowed_updates: [] } },
  }];
  const res = await portal({ cookie: cookieFor(ALICE, TIER.PREMIUM) });
  assert.equal(res.statusCode, 200);
  assert.equal(calls.portalConfigs[0].op, 'update');
  assert.equal(portalState.configs[0].features.subscription_cancel.enabled, false);
  assert.equal(calls.portal[0].configuration, 'bpc_tampered');
});

test('🔴 解約可能な構成しか用意できなければポータルを開かない（502）', async () => {
  behavior.customers = [{ id: 'cus_alice' }];
  portalState.configs = [{
    id: 'bpc_stuck', active: true, login_page: { enabled: false },
    metadata: { ki_portal: 'no-cancel-v1' },
    features: { subscription_cancel: { enabled: true } },
  }];
  // update しても直らない Stripe を再現
  const orig = portalState.configs[0];
  Object.defineProperty(orig, 'features', { get: () => ({ subscription_cancel: { enabled: true } }), set: () => {} });
  const res = await portal({ cookie: cookieFor(ALICE, TIER.PREMIUM) });
  assert.equal(res.statusCode, 502);
  assert.equal(calls.portal.length, 0, '解約できる構成でポータルを開いた');
});

test('🔴 アカウント既定の構成（KI の印なし）は使わない', async () => {
  behavior.customers = [{ id: 'cus_alice' }];
  portalState.configs = [{
    id: 'bpc_default', active: true, is_default: true, login_page: { enabled: true }, metadata: {},
    features: { subscription_cancel: { enabled: true } },
  }];
  await portal({ cookie: cookieFor(ALICE, TIER.PREMIUM) });
  assert.notEqual(calls.portal[0].configuration, 'bpc_default');
});

test('🔴 Stripe 顧客が無ければ 404（他人の顧客を開かせない）', async () => {
  behavior.customers = [];
  const res = await portal({ cookie: cookieFor(ALICE, TIER.PREMIUM) });
  assert.equal(res.statusCode, 404);
  assert.equal(JSON.parse(res.body).error, 'no_subscription');
  assert.equal(calls.portal.length, 0);
});

test('🔴 秘密鍵未設定は 503 / Stripe 例外は 502（内容を返さない）', async () => {
  delete process.env['STRIPE_SECRET_KEY'];
  assert.equal((await portal({ cookie: cookieFor(ALICE, TIER.PREMIUM) })).statusCode, 503);

  process.env['STRIPE_SECRET_KEY'] = SECRET_KEY;
  behavior.customers = [{ id: 'cus_alice' }];
  behavior.throwOn = 'portal';
  const res = await portal({ cookie: cookieFor(ALICE, TIER.PREMIUM) });
  assert.equal(res.statusCode, 502);
  assert.ok(!/exploded|Error:/i.test(res.body));
});

/* ------------------------------------------------------------------
   🔴 二重契約・二重課金の防止
   ------------------------------------------------------------------ */
for (const status of ['active', 'trialing', 'past_due']) {
  test(`🔴 同じ email に ${status} の契約があれば 409・Checkout を作らない`, async () => {
    behavior.customers = [{ id: 'cus_old' }, { id: 'cus_a' }];
    behavior.subscriptions = { cus_a: [{ id: 'sub_1', status }] };
    const res = await checkout({ cookie: cookieFor(ALICE, TIER.PREMIUM) });
    assert.equal(res.statusCode, 409);
    assert.equal(JSON.parse(res.body).error, 'already_subscribed');
    assert.equal(calls.checkout.length, 0, '🔴 2 本目の Checkout を作っている');
    assert.equal(calls.customers[0].email, ALICE);
  });
}

test('終了した契約（canceled / unpaid / incomplete_expired）だけなら再契約できる', async () => {
  behavior.customers = [{ id: 'cus_a' }];
  behavior.subscriptions = { cus_a: [{ status: 'canceled' }, { status: 'unpaid' }, { status: 'incomplete_expired' }] };
  const res = await checkout({ cookie: cookieFor(ALICE) });
  assert.equal(res.statusCode, 200);
  assert.equal(calls.checkout.length, 1);
});

for (const where of ['customers', 'subscriptions']) {
  test(`🔴 既存契約を確認できない（${where} の失敗）ときは作らない（502・fail-closed）`, async () => {
    behavior.customers = [{ id: 'cus_a' }];
    behavior.throwOn = where;
    const res = await checkout({ cookie: cookieFor(ALICE) });
    assert.equal(res.statusCode, 502);
    assert.equal(JSON.parse(res.body).error, 'checkout_unavailable');
    assert.ok(!res.body.includes('exploded'));
    assert.equal(calls.checkout.length, 0);
  });
}

test('料金ページは 409 already_subscribed で申込を作らず、お支払い管理を案内する', () => {
  const src = readFileSync(new URL('../../pages/pricing.astro', import.meta.url), 'utf8');
  assert.match(src, /res\.status === 409 && data\.error === 'already_subscribed'/);
  assert.match(src, /すでにご契約中です/);
});
