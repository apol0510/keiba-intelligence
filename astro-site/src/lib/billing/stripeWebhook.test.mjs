/**
 * stripeWebhook.test.mjs — Stripe → 会員状態 → entitlement の E2E（ネットワーク不使用）
 *
 * 実行: npm run test:stripe （astro-site 直下から）
 *   node --experimental-test-module-mocks --test src/lib/billing/stripeWebhook.test.mjs
 *
 * ── 何を通しで確かめるか ────────────────────────────────────
 *   Checkout 完了 → webhook → Airtable 反映 → tier 復元 → セッション発行
 *   → entitlement 付与 → 有料表示 → 解約 → 失効 → entitlement 停止 → 支払い失敗
 *
 * ── なぜ本物の Stripe を叩かないか ──────────────────────────
 *   本番 Stripe への書き込み（Product / Price / Webhook 登録）と実決済は禁止。
 *   代わりに **本物の `stripe` パッケージの署名生成・検証**を使い、
 *   `airtable` と `@netlify/blobs` だけを差し替えて、関数の実コードを動かす。
 *   → 署名検証・冪等・書き込み内容・fail-closed はすべて実物の経路で検証できる。
 *
 * 🔴 Stripe の Checkout 画面と実際のカード決済だけは対象外（外部 write のため）。
 */

import { test, mock, before, beforeEach, after } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import Stripe from 'stripe';

import { TIER, planTypeToTier, applyExpiry } from '../auth/tiers.js';
import { signSession, SESSION_COOKIE_NAME } from '../auth/session.js';
import { resolveEntitlement, viewFlags, applyRevocation, paidPageRedirect } from '../auth/entitlement.js';
import { revocationKey, updateRevocation } from '../auth/revocation.js';
import { customerSessionTier } from '../auth/paidEntitlement.js';

/* ------------------------------------------------------------------
   テスト用の env（🔴 本番の値は一切使わない）
   ------------------------------------------------------------------ */
const WEBHOOK_SECRET = 'whsec_test_only_do_not_use_in_production';
const SECRET_KEY = 'sk_test_only_do_not_use_in_production';
const SESSION_SECRET = 'session-secret-for-test-only';

const ALICE = 'alice@example.com';
const BOB = 'bob@example.com';
const GHOST = 'ghost@example.com'; // Airtable にレコードが無い人

/* ------------------------------------------------------------------
   Airtable / Blobs の差し替え（メモリ上）
   ------------------------------------------------------------------ */
const db = {
  rows: [],
  updates: [],
  selects: [],
  failUpdate: false,
  /** 特定の書き込みだけ失敗させる述語（membership 側だけ落とす検証用）。 */
  failUpdateWhen: null,
  reset() {
    this.rows = [
      { id: 'recALICE', fields: { Email: ALICE, PlanType: 'free-registered', Status: 'active', AccessEnabled: true } },
      { id: 'recBOB', fields: { Email: BOB, PlanType: 'free-registered', Status: 'active', AccessEnabled: true } },
    ];
    this.updates = [];
    this.selects = [];
    this.failUpdate = false;
    this.failUpdateWhen = null;
  },
};

const blobs = { store: new Map(), broken: false, connected: false };

/**
 * 🔴 **本番と同じ形の Lambda イベントを送る。**
 *
 * この関数は v1（Lambda 互換）なので、Blobs の環境は `process.env` ではなく
 * `event.blobs`（base64）と `x-nf-*` ヘッダーで渡ってくる。テストがこれを
 * 送らないと `connectLambda` を呼ばない実装でも緑になり、**本番だけ壊れる**
 * （2026-09-04 の Test Mode 再送で実際に `duplicate:true` が出なかった）。
 */
const LAMBDA_BLOBS = Buffer.from(
  JSON.stringify({ url: 'https://blobs.example.invalid', token: 'test-blobs-token' }),
).toString('base64');
const LAMBDA_BLOBS_HEADERS = {
  'x-nf-site-id': 'site_test',
  'x-nf-deploy-id': 'deploy_test',
};

/** 指定 email に対して行われた更新だけを取り出す。 */
function updatesFor(email) {
  const row = db.rows.find((r) => r.fields.Email === email);
  return row ? db.updates.filter((u) => u.id === row.id) : [];
}

before(() => {
  process.env.AIRTABLE_API_KEY = 'key_test';
  process.env.AIRTABLE_BASE_ID = 'app_test';
  process.env.SESSION_SIGNING_SECRET = SESSION_SECRET;
  // KMA は既定 disabled のまま（外部通信させない）
  delete process.env.KMA_ENROLL_ENABLED;
  delete process.env.KMA_ENROLL_WRITE_ENABLED;

  mock.module('airtable', {
    defaultExport: class AirtableStub {
      constructor() {}
      base() {
        return () => ({
          select(opts) {
            db.selects.push(opts);
            return {
              async firstPage() {
                const m = String(opts?.filterByFormula || '').match(/\{Email\} = "(.*)"/);
                const email = m ? m[1].replace(/\\"/g, '"') : null;
                const row = db.rows.find((r) => r.fields.Email === email);
                return row ? [row] : [];
              },
            };
          },
          async update(list) {
            if (db.failUpdate) throw new Error('airtable is down');
            if (db.failUpdateWhen && list.some((u) => db.failUpdateWhen(u.fields || {}))) {
              // Airtable が拒否したときと同じ形（例外）で落とす
              throw new Error('airtable rejected the update');
            }
            for (const u of list) {
              db.updates.push({ id: u.id, fields: { ...u.fields } });
              const row = db.rows.find((r) => r.id === u.id);
              if (row) Object.assign(row.fields, u.fields);
            }
            return list;
          },
        });
      }
    },
  });

  mock.module('@netlify/blobs', {
    namedExports: {
      // 本物と同じ前提: event.blobs と x-nf-* から環境を組み立てる
      connectLambda(event) {
        if (!event?.blobs) throw new Error('missing blobs payload');
        blobs.connected = true;
      },
      getStore() {
        if (blobs.broken) throw new Error('blobs unavailable');
        // 🔴 本番と同じ条件。connectLambda を呼んでいなければ環境が無い
        if (!blobs.connected) {
          const e = new Error(
            'The environment has not been configured to use Netlify Blobs. '
            + 'To use it manually, supply the following properties when creating a store: siteID, token',
          );
          e.name = 'MissingBlobsEnvironmentError';
          throw e;
        }
        return {
          async get(k) { return blobs.store.get(k) ?? null; },
          async set(k, v) { blobs.store.set(k, v); },
        };
      },
    },
  });
});

/**
 * 🔴 **このファイルは ambient な `process.env.MEMBERSHIP_WRITE_ENABLED` に依存しない。**
 *
 * `npm run build` は本番 env を注入した状態でも走る（Netlify）。
 * 既定の挙動（membership を書かない）を検証するテストが ambient のフラグに引きずられると、
 * **本番で WRITE を有効にした瞬間にビルドごと落ちる**（2026-09-01 に実際に発生）。
 *
 * そこで **各テストの開始時に明示的に「未設定」へ揃え**、
 * ファイルの最後に **元の値を復元する**（後続ファイル・本番 env を壊さない）。
 * フラグを立てて検証したいテストは `withWriteFlag('true', ...)` を使う。
 */
const AMBIENT_WRITE_FLAG = process.env.MEMBERSHIP_WRITE_ENABLED;
/**
 * 🔴 membership の store は `process.env` の Airtable 資格情報から組み立てられる。
 *    テスト中に本物の資格情報が見えていると **実 Airtable へ通信してしまう**ので、
 *    毎テストで外し、ファイル終了時に戻す（ambient に依存しない）。
 *    この状態では store は `adapter_missing` で使えない＝書き込み不能となり、
 *    フラグ ON のときは契約どおり FAILED になる。
 */
const AMBIENT_AIRTABLE = {
  key: process.env.AIRTABLE_API_KEY,
  base: process.env.AIRTABLE_BASE_ID,
};

beforeEach(() => {
  db.reset();
  blobs.store.clear();
  blobs.broken = false;
  blobs.connected = false;
  process.env[  'STRIPE_SECRET_KEY'] = SECRET_KEY;
  process.env['STRIPE_WEBHOOK_SECRET'] = WEBHOOK_SECRET;
  // 🔴 既定は「未設定」。ambient に true が入っていても結果を変えない
  delete process.env.MEMBERSHIP_WRITE_ENABLED;
  // 🔴 実 Airtable へ通信させない（store は adapter_missing になる）
  delete process.env.AIRTABLE_API_KEY;
  delete process.env.AIRTABLE_BASE_ID;
});

after(() => {
  // 🔴 単純な delete にしない。ambient の値を必ず戻す
  if (AMBIENT_WRITE_FLAG === undefined) delete process.env.MEMBERSHIP_WRITE_ENABLED;
  else process.env.MEMBERSHIP_WRITE_ENABLED = AMBIENT_WRITE_FLAG;
  if (AMBIENT_AIRTABLE.key === undefined) delete process.env.AIRTABLE_API_KEY;
  else process.env.AIRTABLE_API_KEY = AMBIENT_AIRTABLE.key;
  if (AMBIENT_AIRTABLE.base === undefined) delete process.env.AIRTABLE_BASE_ID;
  else process.env.AIRTABLE_BASE_ID = AMBIENT_AIRTABLE.base;
});

/* ------------------------------------------------------------------
   Stripe イベントの組み立て（署名は本物の SDK で作る）
   ------------------------------------------------------------------ */
const stripe = new Stripe(SECRET_KEY);
let seq = 0;

function makeEvent(type, object, id) {
  return { id: id || `evt_test_${++seq}`, type, data: { object } };
}

/** 本物の署名ヘッダーを作る。 */
function signed(evt, secret = WEBHOOK_SECRET) {
  const payload = JSON.stringify(evt);
  const header = stripe.webhooks.generateTestHeaderString({ payload, secret });
  return { payload, header };
}

async function post(evt, { secret, signature, method = 'POST', raw } = {}) {
  const { handler } = await import('../../../netlify/functions/stripe-webhook.js');
  const { payload, header } = signed(evt, secret || WEBHOOK_SECRET);
  return handler({
    httpMethod: method,
    headers: {
      ...LAMBDA_BLOBS_HEADERS,
      'stripe-signature': signature === undefined ? header : signature,
    },
    body: raw === undefined ? payload : raw,
    isBase64Encoded: false,
    blobs: LAMBDA_BLOBS,
  });
}

/**
 * 実際の Checkout Session に近い形（2026-09-02 の Test Mode 実データより）。
 * 🔴 `currency` / `amount_total` / `line_items` / `created` が揃っていないと
 *    契約価格の記録に進まないため、store の失敗経路を検証できない。
 */
const checkoutCompleted = (email, plan = 'premium', id) =>
  makeEvent('checkout.session.completed', {
    id: 'cs_test_1',
    metadata: { ki_plan: plan, ki_email: email },
    customer_email: email,
    currency: 'jpy',
    amount_total: 3980,
    created: Math.floor(Date.parse('2026-09-02T01:47:55Z') / 1000),
    line_items: { data: [{ price: { id: 'price_test_premium' } }] },
  }, id);

const subUpdated = (email, status, plan = 'premium', id) =>
  makeEvent('customer.subscription.updated', {
    id: 'sub_test_1',
    status,
    metadata: { ki_plan: plan, ki_email: email },
  }, id);

const subDeleted = (email, id) =>
  makeEvent('customer.subscription.deleted', {
    id: 'sub_test_1',
    metadata: { ki_plan: 'premium', ki_email: email },
  }, id);

const paymentFailed = (email, id) =>
  makeEvent('invoice.payment_failed', {
    id: 'in_test_1',
    subscription_details: { metadata: { ki_email: email } },
  }, id);

const PAID_AT_SEC = Math.floor(Date.parse('2026-08-15T00:00:00Z') / 1000);

// 🔴 `amount_paid` は既定で実払いあり。本物の invoice は必ず持っている。
//    ¥0（トライアル・全額割引）を試すときは overrides で 0 を渡す。
const paymentSucceeded = (email, id, invoiceId = 'in_test_1', overrides = {}) =>
  makeEvent('invoice.payment_succeeded', {
    id: invoiceId,
    subscription_details: { metadata: { ki_email: email } },
    lines: { data: [{ price: { recurring: { interval: 'month', interval_count: 1 } } }] },
    status_transitions: { paid_at: PAID_AT_SEC },
    amount_paid: 3980,
    ...overrides,
  }, id);

/* ------------------------------------------------------------------
   entitlement 側（auth / session）へつなぐ
   ------------------------------------------------------------------ */
const NOW = Date.parse('2026-09-01T00:00:00Z');

/** Airtable の現在値から、その会員がログインしたときの見え方を出す。 */
function viewOf(email, { nowMs = NOW, secret = SESSION_SECRET, expiresAt = null } = {}) {
  const row = db.rows.find((r) => r.fields.Email === email);
  const planType = row?.fields?.PlanType ?? '';
  const tier = applyExpiry(planTypeToTier(planType), expiresAt, nowMs);
  const s = signSession({ email, tier, secret: SESSION_SECRET, nowMs });
  assert.ok(s.ok, `セッション発行に失敗: ${s.reason}`);
  const ent = resolveEntitlement({
    cookieHeader: `${SESSION_COOKIE_NAME}=${encodeURIComponent(s.token)}`,
    env: { SESSION_SIGNING_SECRET: secret },
    nowMs,
  });
  return { tier, ent, view: viewFlags(ent) };
}

/* ==================================================================
   1. Checkout → webhook → 反映 → entitlement 付与 → 有料表示
   ================================================================== */

test('E2E: Checkout 完了 → プラン付与 → 有料表示が開く', async () => {
  const before = viewOf(ALICE);
  assert.equal(before.tier, TIER.FREE, '購入前は無料会員');
  assert.equal(before.view.showMarks, true);
  assert.equal(before.view.showBetting, false, '購入前に買い目が見えている');

  const res = await post(checkoutCompleted(ALICE));
  assert.equal(res.statusCode, 200);

  const ups = updatesFor(ALICE);
  assert.equal(ups.length, 1, '更新が 1 回でない');
  assert.deepEqual(ups[0].fields, { PlanType: 'premium', Status: 'active', AccessEnabled: true });
  assert.equal(ups[0].fields.VenueAccess, undefined, '廃止した VenueAccess を書いている');

  const after = viewOf(ALICE);
  assert.equal(after.tier, TIER.PREMIUM);
  assert.equal(after.view.showBetting, true, '購入後に買い目が開かない');
  assert.equal(after.view.showMarks, true);
  assert.equal(after.view.authenticated, true);
});

/* ------------------------------------------------------------------
   会員継続制度の列は、フラグが無ければ一切書かない
   （docs/MEMBERSHIP_DATA_MIGRATION.md §6）

   🔴 **ここのテストは ambient な `process.env` に依存してはいけない。**
      `npm run build` は本番 env を注入した状態でも走る（Netlify）。
      「フラグが未設定であること」を前提に書くと、本番で
      `MEMBERSHIP_WRITE_ENABLED=true` を設定した瞬間に **ビルドごと落ちる**
      （2026-09-01 に実際に発生。WRITE 有効化が 2 回失敗した）。
      そのため **テスト内で値を決め、必ず元へ戻す**。
   ------------------------------------------------------------------ */

/**
 * `MEMBERSHIP_WRITE_ENABLED` を指定の値にしてから fn を実行し、**必ず元へ戻す**。
 *
 * 🔴 `finally` で単純に `delete` しない。
 *    ambient に値が入っていた場合（本番 env を注入したビルド）に、
 *    **後続のテストからその値が消えてしまう**ため、保存した値を復元する。
 *
 * @param {string|undefined} value 'true' などの値。undefined なら「未設定」を作る
 */
async function withWriteFlag(value, fn) {
  const saved = process.env.MEMBERSHIP_WRITE_ENABLED;
  if (value === undefined) delete process.env.MEMBERSHIP_WRITE_ENABLED;
  else process.env.MEMBERSHIP_WRITE_ENABLED = value;
  try {
    return await fn();
  } finally {
    if (saved === undefined) delete process.env.MEMBERSHIP_WRITE_ENABLED;
    else process.env.MEMBERSHIP_WRITE_ENABLED = saved;
  }
}

test('🔴 MEMBERSHIP_WRITE_ENABLED が無ければ membership の列を書かない', async () => {
  await withWriteFlag(undefined, async () => {
  assert.equal(process.env.MEMBERSHIP_WRITE_ENABLED, undefined, 'テスト内で未設定にできていない');

  await post(checkoutCompleted(ALICE));
  await post(subUpdated(ALICE, 'canceled'));

  for (const u of updatesFor(ALICE)) {
    const keys = Object.keys(u.fields).sort();
    assert.deepEqual(
      keys.filter((k) => !['PlanType', 'Status', 'AccessEnabled'].includes(k)),
      [],
      `既存 3 列以外を書いている: ${keys.join(', ')}`,
    );
  }
  });
});

test('🔴 membership が書けなくてもプラン付与（認可）は巻き添えにしない', async () => {
  await withWriteFlag('true', async () => {
    assert.equal(process.env.MEMBERSHIP_WRITE_ENABLED, 'true', 'テスト内で true にできていない');
    const res = await post(checkoutCompleted(ALICE));

    // 🔴 契約: 書き込み不能は 500（再送させる）。ただし認可は巻き戻さない
    assert.equal(res.statusCode, 500, '🔴 書き込み不能を 200 で通している');
    assert.equal(JSON.parse(res.body).error, 'membership_not_recorded');

    const planUpdate = updatesFor(ALICE).find((u) => u.fields.PlanType);
    assert.ok(planUpdate, 'プラン付与が行われていない');
    assert.deepEqual(planUpdate.fields, { PlanType: 'premium', Status: 'active', AccessEnabled: true });

    const after = viewOf(ALICE);
    assert.equal(after.view.showBetting, true, '有料表示が開かない（認可が巻き戻っている）');
  });
});

test('🔴 ambient env が true でも undefined でも結果が変わらない', async () => {
  const saved = process.env.MEMBERSHIP_WRITE_ENABLED;
  try {
    // ambient を人工的に作って、どちらでもヘルパが同じ結果を出すことを見る
    for (const ambient of [undefined, 'true']) {
      // ambient を作る
      if (ambient === undefined) delete process.env.MEMBERSHIP_WRITE_ENABLED;
      else process.env.MEMBERSHIP_WRITE_ENABLED = ambient;

      // ヘルパは ambient に関係なく指定の値を作れる
      await withWriteFlag(undefined, async () => {
        assert.equal(process.env.MEMBERSHIP_WRITE_ENABLED, undefined, `ambient=${ambient} で未設定にできない`);
      });
      await withWriteFlag('true', async () => {
        assert.equal(process.env.MEMBERSHIP_WRITE_ENABLED, 'true', `ambient=${ambient} で true にできない`);
      });

      // 🔴 実行後に ambient が復元されている（本番 env を壊さない）
      assert.equal(process.env.MEMBERSHIP_WRITE_ENABLED, ambient,
        `ambient=${ambient} が復元されていない`);
    }
  } finally {
    if (saved === undefined) delete process.env.MEMBERSHIP_WRITE_ENABLED;
    else process.env.MEMBERSHIP_WRITE_ENABLED = saved;
  }
});

test('🔴 例外が出ても ambient env を復元する', async () => {
  const saved = process.env.MEMBERSHIP_WRITE_ENABLED;
  try {
    process.env.MEMBERSHIP_WRITE_ENABLED = 'true';
    await assert.rejects(
      () => withWriteFlag(undefined, async () => { throw new Error('boom'); }),
      /boom/,
    );
    assert.equal(process.env.MEMBERSHIP_WRITE_ENABLED, 'true', '例外時に復元されていない');
  } finally {
    if (saved === undefined) delete process.env.MEMBERSHIP_WRITE_ENABLED;
    else process.env.MEMBERSHIP_WRITE_ENABLED = saved;
  }
});

test('E2E: 解約 → 失効 → entitlement 停止', async () => {
  await post(checkoutCompleted(ALICE));
  assert.equal(viewOf(ALICE).view.showBetting, true);

  // Customer Portal からの解約は subscription.updated(canceled) で届く
  const res = await post(subUpdated(ALICE, 'canceled'));
  assert.equal(res.statusCode, 200);

  const last = updatesFor(ALICE).at(-1);
  assert.deepEqual(last.fields, { PlanType: TIER.FREE, Status: 'inactive', AccessEnabled: false });

  const after = viewOf(ALICE);
  assert.equal(after.tier, TIER.FREE);
  assert.equal(after.view.showBetting, false, '解約後も買い目が見えている');
  assert.equal(after.view.showMarks, true, '解約後は無料会員として印まで見える');
});

test('E2E: subscription.deleted でも free へ戻る', async () => {
  await post(checkoutCompleted(ALICE));
  const res = await post(subDeleted(ALICE));
  assert.equal(res.statusCode, 200);
  assert.deepEqual(updatesFor(ALICE).at(-1).fields, { PlanType: TIER.FREE, Status: 'inactive', AccessEnabled: false });
  assert.equal(viewOf(ALICE).view.showBetting, false);
});

/* ---------- 退会（即時終了）と全端末の権限停止（docs/WITHDRAWAL_2026_10.md §4） ---------- */

/** webhook と同じ Blobs（テストの Map）を直接読む store。 */
const directStore = { get: async (k) => blobs.store.get(k) ?? null, set: async (k, v) => { blobs.store.set(k, v); } };

/** 退会前から別の端末で使っていた premium の Cookie を、有料ページの入場判定にかける。 */
async function otherDeviceAccess(email, issuedAtMs) {
  const s = signSession({ email, tier: TIER.PREMIUM, secret: SESSION_SECRET, nowMs: issuedAtMs });
  const ent = await applyRevocation(resolveEntitlement({
    cookieHeader: `${SESSION_COOKIE_NAME}=${encodeURIComponent(s.token)}`,
    env: { SESSION_SIGNING_SECRET: SESSION_SECRET },
    nowMs: issuedAtMs + 1000,
  }), { store: directStore });
  return paidPageRedirect(viewFlags(ent), '/free-prediction/nankan');
}

test('🔴 subscription.deleted: 期限が残る別端末の premium セッションも即時に有料ページへ入れない', async () => {
  await post(checkoutCompleted(ALICE));
  const issuedBefore = Date.now() - 60_000;
  assert.equal(await otherDeviceAccess(ALICE, issuedBefore), null, '前提: 終了前は入れる');

  const res = await post(subDeleted(ALICE));
  assert.equal(res.statusCode, 200);
  const rec = JSON.parse(blobs.store.get(revocationKey(ALICE)));
  assert.equal(rec.confirmed, true);
  assert.equal(rec.subscriptionId, 'sub_test_1');
  assert.ok(!JSON.stringify(rec).includes(ALICE), '記録に email を入れない');
  assert.equal(await otherDeviceAccess(ALICE, issuedBefore), '/free-prediction/nankan');
  // 他の会員には影響しない
  assert.equal(await otherDeviceAccess(BOB, issuedBefore), null);
});

test('🔴 updated(canceled) でも同じく全端末で止まる', async () => {
  await post(checkoutCompleted(ALICE));
  const issuedBefore = Date.now() - 60_000;
  await post(subUpdated(ALICE, 'canceled'));
  assert.equal(await otherDeviceAccess(ALICE, issuedBefore), '/free-prediction/nankan');
});

test('🔴 マイページの退会記録（未反映）→ webhook で反映済みになる。時刻は退会時のまま', async () => {
  await updateRevocation(ALICE, { kind: 'withdraw', nowMs: 1_000, subscriptionId: 'sub_test_1' }, { store: directStore });
  await post(subDeleted(ALICE));
  assert.deepEqual(JSON.parse(blobs.store.get(revocationKey(ALICE))), { revokedAtMs: 1_000, confirmed: true, subscriptionId: 'sub_test_1' });
});

test('🔴 webhook 再送でも冪等（同じ event は 1 回だけ・記録も変わらない）', async () => {
  await post(checkoutCompleted(ALICE));
  const evt = subDeleted(ALICE, 'evt_withdraw_dup');
  await post(evt);
  const first = blobs.store.get(revocationKey(ALICE));
  const nUpdates = updatesFor(ALICE).length;
  const again = await post(evt);
  assert.equal(JSON.parse(again.body).duplicate, true);
  assert.equal(blobs.store.get(revocationKey(ALICE)), first);
  assert.equal(updatesFor(ALICE).length, nUpdates);
});

test('🔴 退会記録が書けなければ 500（processed にせず再送で書き直す）', async () => {
  await post(checkoutCompleted(ALICE));
  blobs.broken = true;
  const res = await post(subDeleted(ALICE, 'evt_withdraw_noblobs'));
  assert.equal(res.statusCode, 500);
  // 認可（Airtable）は先に free へ反映済み（不整合側＝有料が残る側には倒れない）
  assert.deepEqual(updatesFor(ALICE).at(-1).fields, { PlanType: TIER.FREE, Status: 'inactive', AccessEnabled: false });
  blobs.broken = false;
  const retry = await post(subDeleted(ALICE, 'evt_withdraw_noblobs'));
  assert.equal(retry.statusCode, 200);
  assert.ok(blobs.store.get(revocationKey(ALICE)));
});

test('🔴 再契約: Checkout 完了で記録は反映済みになり、再契約後のセッションは有料のまま', async () => {
  await updateRevocation(ALICE, { kind: 'withdraw', nowMs: 1_000, subscriptionId: 'sub_old' }, { store: directStore });
  const res = await post(checkoutCompleted(ALICE));
  assert.equal(res.statusCode, 200);
  assert.equal(JSON.parse(blobs.store.get(revocationKey(ALICE))).confirmed, true);
  assert.equal(await otherDeviceAccess(ALICE, Date.now()), null, '再契約後に発行されたセッションが落ちた');
});

test('E2E: subscription.updated(active / trialing) で付与、その他の状態は無視', async () => {
  for (const st of ['active', 'trialing']) {
    db.reset();
    const res = await post(subUpdated(ALICE, st));
    assert.equal(res.statusCode, 200);
    assert.deepEqual(updatesFor(ALICE).at(-1).fields, { PlanType: 'premium', Status: 'active', AccessEnabled: true }, st);
    assert.equal(viewOf(ALICE).view.showBetting, true, st);
  }
  for (const st of ['past_due', 'incomplete', 'paused']) {
    db.reset();
    const res = await post(subUpdated(ALICE, st));
    assert.equal(res.statusCode, 200);
    assert.equal(updatesFor(ALICE).length, 0, `${st} で書き込みが起きた`);
  }
});

/* ------------------------------------------------------------------
   🔴 再契約: 契約が終わった元会員（過去の有効期限が残っている）が Stripe で払ったら有料になる
   ------------------------------------------------------------------ */
const lapse = (fields) => Object.assign(db.rows.find((r) => r.fields.Email === ALICE).fields,
  { PlanType: 'free-registered', Status: 'inactive', AccessEnabled: false, ...fields });
const tierNow = () => customerSessionTier(db.rows.find((r) => r.fields.Email === ALICE).fields, Date.now());

for (const [label, evt] of [['checkout.session.completed', () => checkoutCompleted(ALICE)], ['subscription.updated(active)', () => subUpdated(ALICE, 'active')]]) {
  for (const key of ['ExpirationDate', '有効期限']) {
    test(`🔴 再契約（${label}・過去の ${key}）: 期限を外して有料になる`, async () => {
      lapse({ [key]: '2026-08-31' });
      assert.equal(tierNow(), TIER.FREE);
      const res = await post(evt());
      assert.equal(res.statusCode, 200);
      const last = updatesFor(ALICE).at(-1).fields;
      assert.equal(last[key], null, '🔴 過去の有効期限が残っている');
      assert.equal(tierNow(), TIER.PREMIUM, '🔴 払ったのに有料にならない');
    });
  }
  test(`🔴 ${label}: 未来の有効期限（買い切り 2099-12-31）と期限の無い会員は触らない`, async () => {
    lapse({ ExpirationDate: '2099-12-31' });
    await post(evt());
    assert.equal('ExpirationDate' in updatesFor(ALICE).at(-1).fields, false, '🔴 未来の有効期限を書き換えている');
    assert.equal(db.rows.find((r) => r.fields.Email === ALICE).fields.ExpirationDate, '2099-12-31');
    db.reset();
    await post(evt());
    assert.deepEqual(Object.keys(updatesFor(ALICE).at(-1).fields).sort(), ['AccessEnabled', 'PlanType', 'Status']);
  });
}

test('🔴 payment_failed・解約では有効期限を触らない', async () => {
  lapse({ PlanType: 'premium', Status: 'active', AccessEnabled: true, ExpirationDate: '2026-08-31' });
  await post(paymentFailed(ALICE));
  await post(subUpdated(ALICE, 'canceled'));
  for (const u of updatesFor(ALICE)) assert.equal('ExpirationDate' in u.fields, false);
});

test('E2E: payment_failed は Status だけ変え、アクセスを即時停止しない', async () => {
  await post(checkoutCompleted(ALICE));
  const res = await post(paymentFailed(ALICE));
  assert.equal(res.statusCode, 200);

  const last = updatesFor(ALICE).at(-1);
  assert.deepEqual(last.fields, { Status: 'payment_failed' });
  assert.equal(last.fields.PlanType, undefined, 'PlanType を書き換えている');
  assert.equal(last.fields.AccessEnabled, undefined, 'AccessEnabled を書き換えている');

  // 猶予期間なので買い目は開いたまま（停止は Stripe の dunning に従う）
  assert.equal(viewOf(ALICE).view.showBetting, true, '支払い失敗で即座に停止している');
});

/* ------------------------------------------------------------------
   TBD-10: 認可とリワードを混同しない
   （docs/MEMBERSHIP_REWARDS.md §7.7）
   ------------------------------------------------------------------ */

test('🔴 payment_failed は認可を変えず、リワードの付与も行わない（保留）', async () => {
  await post(checkoutCompleted(ALICE));
  const beforeCount = updatesFor(ALICE).length;

  const res = await post(paymentFailed(ALICE));
  assert.equal(res.statusCode, 200);

  // 認可: Status だけ。PlanType / AccessEnabled は触らない
  const last = updatesFor(ALICE).at(-1);
  assert.deepEqual(last.fields, { Status: 'payment_failed' });
  assert.equal(viewOf(ALICE).view.showBetting, true, 'アクセスを即時停止してはいけない');

  // リワード: 付与の書き込みは起きない（フラグ off なので当然だが、経路としても呼ばない）
  assert.equal(updatesFor(ALICE).length, beforeCount + 1, '付与のための追加書き込みが起きている');
});

test('🔴 payment_succeeded は認可を変えない（付与だけを行う）', async () => {
  await post(checkoutCompleted(ALICE));
  const beforeCount = updatesFor(ALICE).length;
  const beforeView = viewOf(ALICE);

  const res = await post(paymentSucceeded(ALICE));
  assert.equal(res.statusCode, 200);

  // 認可は一切変わらない（フラグ off なので Airtable への書き込みも増えない）
  assert.equal(updatesFor(ALICE).length, beforeCount, '支払い成功で認可を書き換えている');
  assert.equal(viewOf(ALICE).tier, beforeView.tier);
  assert.equal(viewOf(ALICE).view.showBetting, beforeView.view.showBetting);
});

/* ------------------------------------------------------------------
   🔴 付与するのは「お支払いが成功した期間」だけ（利用規約 / §7.7）

   トライアル開始時や全額割引の **¥0 請求**でも Stripe は
   `invoice.payment_succeeded` を出す。金額を見ないと 1 円も払っていない
   期間に 100 pt が付く（2026-09-05 の Test Clock 実測で実際に 1 行増えた）。

   検証の仕組み: `MEMBERSHIP_WRITE_ENABLED=true` かつ Airtable の資格情報が
   無い状態にすると、**付与しようとすれば store が使えず FAILED → 500**、
   **付与しなければ store に触れないので 200** になる。
   これで「store へ行ったかどうか」を応答だけで判定できる。
   ------------------------------------------------------------------ */

test('🔴 ¥0 の請求（トライアル・全額割引）では付与しない', async () => {
  await withWriteFlag('true', async () => {
    const res = await post(
      paymentSucceeded(ALICE, 'evt_zero_amount', 'in_zero', { amount_paid: 0 }),
    );
    assert.equal(res.statusCode, 200,
      '🔴 ¥0 の請求で付与しようとしている（1 円も払っていない期間に 100pt が付く）');
    assert.equal(JSON.parse(res.body).error, undefined);
  });
});

test('🔴 amount_paid が読めなければ付与しない（推測で埋めない）', async () => {
  await withWriteFlag('true', async () => {
    const evt = paymentSucceeded(ALICE, 'evt_no_amount', 'in_no_amount');
    delete evt.data.object.amount_paid;
    const res = await post(evt);
    assert.equal(res.statusCode, 200, '🔴 前提が欠けているのに付与しようとしている');
  });
});

test('🔴 実払いのある請求では従来どおり付与へ進む（ガードが効きすぎていない）', async () => {
  await withWriteFlag('true', async () => {
    const res = await post(paymentSucceeded(ALICE, 'evt_real_pay', 'in_real'));
    // store が使えないので FAILED → 500。 **付与しようとした**ことの証拠
    assert.equal(res.statusCode, 500,
      '🔴 実払いのある請求で付与に進んでいない（ガードが効きすぎている）');
    assert.equal(JSON.parse(res.body).error, 'membership_not_recorded');
  });
});

test('🔴 amountPaidFromInvoice は total / amount_due で代用しない', async () => {
  const { amountPaidFromInvoice } = await import('../../../netlify/functions/stripe-webhook.js');
  assert.equal(amountPaidFromInvoice({ amount_paid: 3980 }), 3980);
  assert.equal(amountPaidFromInvoice({ amount_paid: 0 }), 0);
  // 🔴 total / amount_due があっても amount_paid が無ければ null（推測しない）
  assert.equal(amountPaidFromInvoice({ total: 3980, amount_due: 3980 }), null);
  assert.equal(amountPaidFromInvoice({}), null);
  assert.equal(amountPaidFromInvoice(null), null);
});

/* ------------------------------------------------------------------
   請求期間・支払い時刻が読めないときは付与しない（fail-closed）
   ------------------------------------------------------------------ */

test('🔴 新しい invoice 形（price.recurring が無い）でも付与できる', async () => {
  // 2026-09-02 の Test Mode E2E で実際に届いたペイロードの形。
  // 明細に `price` が無く、`pricing.price_details.price` に id だけが入る。
  // 旧実装は null を返し、リワードが付与されなかった。
  const { priceRefFromInvoice, periodMonthsFromRecurring, periodMonthsFromInvoice, emailFromInvoice } =
    await import('../../../netlify/functions/stripe-webhook.js');

  // 🔴 実在の Price / Customer / Invoice の id は書かない。
  //    Netlify の secrets scanning が env（STRIPE_PRICE_PREMIUM 等）の値を
  //    リポジトリ内に見つけるとビルドが失敗する（2026-09-02 に発生）。
  const real = {
    lines: { data: [{
      parent: { subscription_item_details: { subscription: 'sub_x' }, type: 'subscription_item_details' },
      period: { start: 1788330937, end: 1790922937 },
      pricing: { price_details: { price: 'price_FIXTURE_not_a_real_id', product: 'prod_x' }, type: 'price_details' },
    }] },
    parent: { subscription_details: { metadata: { ki_email: 'a@example.com' }, subscription: 'sub_x' } },
    customer_email: 'billing@example.com',
  };

  // id だけ取り出せる（Price は呼び出し側が取りに行く）
  assert.deepEqual(priceRefFromInvoice(real), { recurring: null, priceId: 'price_FIXTURE_not_a_real_id' });
  // 🔴 period.start / end の差（30 日）から月数を推測しない
  assert.equal(periodMonthsFromInvoice(real), null);
  // 取得した recurring からは判定できる
  assert.equal(periodMonthsFromRecurring({ interval: 'month', interval_count: 1 }), 1);

  // メールの場所も API 版で違う
  assert.equal(emailFromInvoice(real), 'a@example.com', 'parent 配下の metadata を見ていない');
  assert.equal(emailFromInvoice({ subscription_details: { metadata: { ki_email: 'old@example.com' } } }), 'old@example.com');
  assert.equal(emailFromInvoice({ customer_email: 'fb@example.com' }), 'fb@example.com');
  assert.equal(emailFromInvoice({}), null);

  // 旧形は今までどおり読める
  assert.deepEqual(
    priceRefFromInvoice({ lines: { data: [{ price: { id: 'price_old', recurring: { interval: 'year', interval_count: 1 } } }] } }),
    { recurring: { interval: 'year', interval_count: 1 }, priceId: 'price_old' },
  );
});

test('🔴 未知の請求間隔では付与しない（月額へ fallback しない）', async () => {
  const { periodMonthsFromInvoice } = await import('../../../netlify/functions/stripe-webhook.js');

  const rec = (recurring) => ({ lines: { data: [{ price: { recurring } }] } });

  // 判定できるもの（interval と interval_count が **両方** 揃っている場合だけ）
  assert.equal(periodMonthsFromInvoice(rec({ interval: 'month', interval_count: 1 })), 1);
  assert.equal(periodMonthsFromInvoice(rec({ interval: 'year', interval_count: 1 })), 12);
  assert.equal(periodMonthsFromInvoice(rec({ interval: 'month', interval_count: 3 })), 3,
    '四半期払いは 3 か月ぶん（月額へ潰さない）');
  assert.equal(periodMonthsFromInvoice(rec({ interval: 'year', interval_count: 2 })), 24);

  // 🔴 判定できないものは null（＝付与しない）
  for (const bad of [
    {},
    { lines: { data: [] } },
    { lines: { data: [{ price: {} }] } },
    rec({ interval: 'week', interval_count: 1 }),
    rec({ interval: 'day', interval_count: 1 }),
    rec({ interval: 'quarter', interval_count: 1 }),
    rec({ interval: 'month', interval_count: 0 }),
    rec({ interval: 'month', interval_count: -1 }),
    rec({ interval: 'month', interval_count: 1.5 }),
  ]) {
    assert.equal(periodMonthsFromInvoice(bad), null, `月額へ fallback している: ${JSON.stringify(bad)}`);
  }
});

test('🔴 interval_count が欠落していたら 1 で補わず付与しない', async () => {
  const { periodMonthsFromInvoice } = await import('../../../netlify/functions/stripe-webhook.js');
  const rec = (recurring) => ({ lines: { data: [{ price: { recurring } }] } });

  // 🔴 「月額なのだから 1 だろう」と補完してはいけない。
  //    実際が四半期・半年払いだった場合、付与量と継続月数が過少なまま確定してしまう。
  for (const missing of [
    rec({ interval: 'month' }),
    rec({ interval: 'year' }),
    rec({ interval: 'month', interval_count: null }),
    rec({ interval: 'month', interval_count: undefined }),
    rec({ interval: 'month', interval_count: '1' }),
    rec({ interval: 'year', interval_count: '' }),
  ]) {
    assert.equal(periodMonthsFromInvoice(missing), null,
      `interval_count 欠落を 1 で補っている: ${JSON.stringify(missing)}`);
  }
});

test('🔴 interval_count 欠落の webhook を受けても 200・付与なし・認可不変', async () => {
  await post(checkoutCompleted(ALICE));
  const before = updatesFor(ALICE).length;

  const res = await post(
    paymentSucceeded(ALICE, 'evt_no_count', 'in_no_count', {
      lines: { data: [{ price: { recurring: { interval: 'month' } } }] }, // interval_count なし
    }),
  );
  assert.equal(res.statusCode, 200, 'Stripe に再送させ続けない');
  assert.equal(updatesFor(ALICE).length, before, '認可を書き換えている');
  assert.equal(viewOf(ALICE).view.showBetting, true, '認可の挙動が変わっている');
});

test('🔴 支払い時刻は Stripe の paid_at を使い、無ければ付与しない', async () => {
  const { paidAtMsFromInvoice } = await import('../../../netlify/functions/stripe-webhook.js');

  assert.equal(paidAtMsFromInvoice({ status_transitions: { paid_at: PAID_AT_SEC } }), PAID_AT_SEC * 1000);

  // 🔴 受信時刻（Date.now）で代用しない
  for (const bad of [
    {},
    { status_transitions: {} },
    { status_transitions: { paid_at: null } },
    { status_transitions: { paid_at: 0 } },
    { status_transitions: { paid_at: 'x' } },
  ]) {
    assert.equal(paidAtMsFromInvoice(bad), null, `推測で時刻を作っている: ${JSON.stringify(bad)}`);
  }
});

test('🔴 未知の間隔 / paid_at 欠落でも 200 を返し、認可は変えない', async () => {
  await post(checkoutCompleted(ALICE));
  const before = updatesFor(ALICE).length;

  const unknownInterval = await post(
    paymentSucceeded(ALICE, 'evt_unknown_interval', 'in_x1', {
      lines: { data: [{ price: { recurring: { interval: 'week' } } }] },
    }),
  );
  assert.equal(unknownInterval.statusCode, 200, 'Stripe に再送させ続けない');

  const noPaidAt = await post(
    paymentSucceeded(ALICE, 'evt_no_paid_at', 'in_x2', { status_transitions: {} }),
  );
  assert.equal(noPaidAt.statusCode, 200);

  assert.equal(updatesFor(ALICE).length, before, '認可を書き換えている');
  assert.equal(viewOf(ALICE).view.showBetting, true);
});

/* ------------------------------------------------------------------
   契約価格（継続価格ロック）は metadata.ki_price_id から復元する
   ------------------------------------------------------------------ */

test('🔴 契約価格は 3,980 / jpy / Test Price ID として組み立てられる', async () => {
  const { contractPriceFromCheckoutSession } = await import('../membership/priceLock.js');

  // 🔴 Stripe の webhook ペイロードは line_items を展開しない。
  //    実データ（2026-09-02 Test Mode）と同じ形で検証する。
  const session = {
    id: 'cs_test_1',
    currency: 'jpy',
    amount_total: 3980,
    created: Math.floor(Date.parse('2026-09-02T01:47:55Z') / 1000),
    metadata: { ki_plan: 'premium', ki_email: ALICE, ki_price_id: 'price_test_premium' },
  };
  const c = contractPriceFromCheckoutSession(session, { nowIso: '2026-09-02T01:47:55.000Z' });
  assert.ok(c, '🔴 line_items が無いと契約価格を作れていない（今回の不具合）');
  assert.equal(c.amountYen, 3980);
  assert.equal(c.currency, 'jpy');
  assert.equal(c.priceId, 'price_test_premium');
});

test('🔴 metadata が欠けていたら推測補完しない', async () => {
  const { contractPriceFromCheckoutSession } = await import('../membership/priceLock.js');
  const base = {
    currency: 'jpy',
    amount_total: 3980,
    created: 1788313675,
    metadata: { ki_plan: 'premium', ki_email: ALICE },
  };
  // Price ID が無い → null（¥3,980 だけで作らない）
  assert.equal(contractPriceFromCheckoutSession(base, { nowIso: '2026-09-02T00:00:00.000Z' }), null);
  // 金額が無い → null
  assert.equal(contractPriceFromCheckoutSession(
    { ...base, amount_total: null, metadata: { ...base.metadata, ki_price_id: 'price_x' } },
    { nowIso: '2026-09-02T00:00:00.000Z' },
  ), null);
  // JPY 以外 → null（通貨の最小単位を推測しない）
  assert.equal(contractPriceFromCheckoutSession(
    { ...base, currency: 'usd', metadata: { ...base.metadata, ki_price_id: 'price_x' } },
    { nowIso: '2026-09-02T00:00:00.000Z' },
  ), null);
});

test('🔴 checkout 関数が metadata に ki_price_id を入れている（送信側の契約）', () => {
  const src = readFileSync(
    new URL('../../../netlify/functions/stripe-create-checkout.js', import.meta.url), 'utf8');
  // `...entry` / `...source` は計測専用の ki_entry / ki_source（固定列挙値・checkoutEntry.js / firstSource.js）。ki_plan / ki_email / ki_price_id は不変
  assert.match(src, /metadata: \{ ki_plan: plan\.id, ki_email: ent\.email, ki_price_id: priceId, \.\.\.entry, \.\.\.source \}/);
  assert.match(src, /subscription_data: \{\n\s*metadata: \{ ki_plan: plan\.id, ki_email: ent\.email, ki_price_id: priceId, \.\.\.entry, \.\.\.source \}/);
  assert.match(src, /const priceId = priceIdFor\(plan, process\.env\)/,
    '🔴 priceId をサーバー側で確定していない');
});

/* ------------------------------------------------------------------
   Airtable の単一選択（singleSelect）の制約
   （2026-09-02 の Test Mode E2E で 500 handler_failed を招いた盲点）
   ------------------------------------------------------------------ */

/**
 * 🔴 `PlanType` / `Status` は Airtable の **単一選択**である。
 *    登録されていない選択肢を書くと Airtable が 422 で拒否し、
 *    `applyPlan` が例外を投げて webhook が 500 になる。
 *    モックは値を素通しするため、この制約はテストで**再現できていなかった**。
 *    ここでは「コードが書く値の集合」を Airtable の選択肢と突き合わせて固定する。
 *
 * 🔴 この一覧を増やすときは **Airtable 側にも選択肢を追加**すること。
 */
const AIRTABLE_CHOICES = Object.freeze({
  // 2026-09-02 時点の実スキーマ（read-only で確認済み）
  PlanType: ['free-registered', 'light', 'pro', 'premium', 'free'],
  Status: ['pending', 'active', 'cancelled', 'expired', 'suspended', 'unpaid',
    'refunded', 'withdrawn', 'test', 'inactive', 'payment_failed'],
});

test('🔴 webhook が書く PlanType / Status は Airtable の選択肢に存在する', async () => {
  // 実際にイベントを流して、書き込まれた値を集める
  await post(checkoutCompleted(ALICE));
  await post(subUpdated(ALICE, 'canceled'));
  await post(subDeleted(ALICE));
  await post(paymentFailed(ALICE));
  for (const st of ['active', 'trialing']) await post(subUpdated(ALICE, st));

  const written = { PlanType: new Set(), Status: new Set() };
  for (const u of updatesFor(ALICE)) {
    for (const k of ['PlanType', 'Status']) {
      if (u.fields[k] != null) written[k].add(u.fields[k]);
    }
  }

  for (const k of ['PlanType', 'Status']) {
    assert.ok(written[k].size > 0, `${k} の書き込みが観測できていない`);
    for (const v of written[k]) {
      assert.ok(
        AIRTABLE_CHOICES[k].includes(v),
        `🔴 Airtable の ${k} に選択肢「${v}」が無い → 実環境で 422 になり webhook が 500 になる`,
      );
    }
  }
});

/* ------------------------------------------------------------------
   membership の失敗を「成功扱い」にしない（再送で復旧できる契約）
   ------------------------------------------------------------------ */

test('🔴 membership 失敗のイベントは processed にしない（何度でも再送で復旧できる）', async () => {
  await withWriteFlag('true', async () => {
    const first = await post(checkoutCompleted(ALICE, 'premium', 'evt_ms_fail'));
    assert.equal(first.statusCode, 500);

    // 🔴 processed にしていないので、再送が duplicate 扱いされない
    for (let i = 0; i < 3; i++) {
      const retry = await post(checkoutCompleted(ALICE, 'premium', 'evt_ms_fail'));
      assert.equal(JSON.parse(retry.body).duplicate, undefined,
        '🔴 duplicate 扱いされ、付与が永久に失われる');
      assert.equal(retry.statusCode, 500, '書き込み不能が続く間は 500 のまま');
    }
  });

  // 書き込み不能が解消（フラグ off ＝ やることが無い）なら 200 になり processed になる
  const ok = await post(checkoutCompleted(ALICE, 'premium', 'evt_ms_fail'));
  assert.equal(ok.statusCode, 200);
  const dup = await post(checkoutCompleted(ALICE, 'premium', 'evt_ms_fail'));
  assert.equal(JSON.parse(dup.body).duplicate, true, '成功後は processed になる');
});

test('🔴 フラグ true で store が使えないときは FAILED（200 で通さない）', async () => {
  // MEMBERSHIP_WRITE_ENABLED=true だが Airtable の資格情報が無い
  //  → adapter が作れない（adapter_missing）＝ 書き込み不能
  await withWriteFlag('true', async () => {
    {
      const res = await post(checkoutCompleted(ALICE, 'premium', 'evt_store_down'));
      assert.equal(res.statusCode, 500, '🔴 書き込み不能を 200 で通している（付与を取りこぼす）');
      assert.equal(JSON.parse(res.body).error, 'membership_not_recorded');

      // 認可（プラン付与）は完了している
      const planUpdate = updatesFor(ALICE).find((u) => u.fields.PlanType);
      assert.deepEqual(planUpdate.fields, { PlanType: 'premium', Status: 'active', AccessEnabled: true });

      // 🔴 processed にしていないので再送で復旧できる
      const retry = await post(checkoutCompleted(ALICE, 'premium', 'evt_store_down'));
      assert.equal(JSON.parse(retry.body).duplicate, undefined, '🔴 duplicate 扱いで永久に失われる');
    }
  });
});

test('🔴 契約: フラグ true のときの store 応答 → 結果の対応', async () => {
  const { default: fs } = await import('node:fs');
  const src = fs.readFileSync(
    new URL('../../../netlify/functions/stripe-webhook.js', import.meta.url), 'utf8',
  );
  // applied / already だけが OK。それ以外はすべて FAILED
  assert.match(src, /status === 'applied' \|\| status === 'already'\) return MEMBERSHIP_RESULT\.OK;/);
  assert.match(src, /return MEMBERSHIP_RESULT\.FAILED;\n\}/);
  // 🔴 「やることが無い」として許す理由リストを持たない（schema_missing 等を通さない）
  assert.equal(src.includes('EXPECTED_UNAVAILABLE'), false,
    '🔴 書き込み不能を SKIPPED として通す抜け道が残っている');
  for (const reason of ['schema_missing', 'not_configured', 'adapter_missing']) {
    assert.equal(
      new RegExp(`'${reason}'[^\\n]*SKIPPED`).test(src), false,
      `🔴 ${reason} を SKIPPED 扱いしている`,
    );
  }
  // store が使えないときは FAILED
  assert.match(src, /if \(!store\.enabled\) \{[\s\S]{0,200}?return MEMBERSHIP_RESULT\.FAILED;/);
});

test('🔴 フラグ未設定（やることが無い）は失敗にしない', async () => {
  const res = await post(checkoutCompleted(ALICE, 'premium', 'evt_ms_skip'));
  assert.equal(res.statusCode, 200);
  // processed になっているので再送は duplicate
  const again = await post(checkoutCompleted(ALICE, 'premium', 'evt_ms_skip'));
  assert.equal(JSON.parse(again.body).duplicate, true);
});

test('🔴 同じ invoice の payment_succeeded を再送しても二重処理しない', async () => {
  await post(checkoutCompleted(ALICE));
  const first = await post(paymentSucceeded(ALICE, 'evt_paid_1'));
  assert.equal(first.statusCode, 200);

  // 同じ event.id → 冪等（重複として無視）
  const dup = await post(paymentSucceeded(ALICE, 'evt_paid_1'));
  assert.equal(JSON.parse(dup.body).duplicate, true);

  // 別の event.id でも同じ invoice なら、付与側の冪等キー（invoice id）で防がれる
  const again = await post(paymentSucceeded(ALICE, 'evt_paid_2', 'in_test_1'));
  assert.equal(again.statusCode, 200);
});

/* ==================================================================
   2. 冪等性・二重付与防止・他会員混入
   ================================================================== */

test('🔴 冪等: 同じ event.id を二度処理しない', async () => {
  const evt = checkoutCompleted(ALICE, 'premium', 'evt_dup_1');
  const a = await post(evt);
  const b = await post(evt);

  assert.equal(a.statusCode, 200);
  assert.equal(b.statusCode, 200);
  assert.equal(JSON.parse(b.body).duplicate, true, '2 回目が duplicate と応答していない');
  assert.equal(updatesFor(ALICE).length, 1, '二重に書き込まれた');
});

test('🔴 冪等: event.id が違えば別イベントとして処理する', async () => {
  await post(checkoutCompleted(ALICE, 'premium', 'evt_a'));
  await post(checkoutCompleted(ALICE, 'premium', 'evt_b'));
  assert.equal(updatesFor(ALICE).length, 2);
});

test('🔴 冪等: 処理に失敗したイベントは「処理済み」にしない（再送で復旧できる）', async () => {
  const evt = checkoutCompleted(ALICE, 'premium', 'evt_retry_1');

  db.failUpdate = true;
  const first = await post(evt);
  assert.equal(first.statusCode, 500, '失敗時に 500 を返していない');
  assert.equal(updatesFor(ALICE).length, 0);

  // Stripe の再送
  db.failUpdate = false;
  const retry = await post(evt);
  assert.equal(retry.statusCode, 200);
  assert.equal(JSON.parse(retry.body).duplicate, undefined, '失敗したイベントが処理済み扱いになっている');
  assert.equal(updatesFor(ALICE).length, 1, '再送で反映されない（更新が失われる）');
});

test('🔴 他会員に混入しない: 別 email の付与が互いに影響しない', async () => {
  await post(checkoutCompleted(ALICE, 'premium', 'evt_alice'));
  await post(checkoutCompleted(BOB, 'premium', 'evt_bob'));

  assert.equal(updatesFor(ALICE).length, 1);
  assert.equal(updatesFor(BOB).length, 1);
  assert.equal(updatesFor(ALICE)[0].id, 'recALICE');
  assert.equal(updatesFor(BOB)[0].id, 'recBOB');

  // ALICE だけ解約しても BOB は有料のまま
  await post(subUpdated(ALICE, 'canceled', 'premium', 'evt_alice_cancel'));
  assert.equal(viewOf(ALICE).view.showBetting, false);
  assert.equal(viewOf(BOB).view.showBetting, true, '他会員の権限が巻き添えで消えた');
});

test('顧客レコードが無ければ作らない（書き込み 0・200）', async () => {
  const res = await post(checkoutCompleted(GHOST));
  assert.equal(res.statusCode, 200);
  assert.equal(db.updates.length, 0, '存在しない会員に書き込んだ');
});

test('Blobs が使えなくても処理は続く（at-least-once）', async () => {
  blobs.broken = true;
  const evt = checkoutCompleted(ALICE, 'premium', 'evt_noblobs');
  const a = await post(evt);
  const b = await post(evt);
  assert.equal(a.statusCode, 200);
  assert.equal(b.statusCode, 200);
  // 記録できないので二重処理は起きうる。ただし書き込む値は同じなので状態は壊れない
  const ups = updatesFor(ALICE);
  assert.ok(ups.length >= 1);
  for (const u of ups) {
    assert.deepEqual(u.fields, { PlanType: 'premium', Status: 'active', AccessEnabled: true });
  }
  assert.equal(viewOf(ALICE).view.showBetting, true);
});

/* ==================================================================
   3. fail-closed（署名・設定・入力）
   ================================================================== */

test('🔴 署名が不正なら 400 で、一切書き込まない', async () => {
  const res = await post(checkoutCompleted(ALICE), { signature: 't=1,v1=deadbeef' });
  assert.equal(res.statusCode, 400);
  assert.equal(JSON.parse(res.body).error, 'invalid_signature');
  assert.equal(db.updates.length, 0);
});

test('🔴 署名ヘッダーが無ければ 400', async () => {
  const res = await post(checkoutCompleted(ALICE), { signature: null });
  assert.equal(res.statusCode, 400);
  assert.equal(db.updates.length, 0);
});

test('🔴 別の秘密で署名されたイベントを受け付けない', async () => {
  const res = await post(checkoutCompleted(ALICE), { secret: 'whsec_attacker' });
  assert.equal(res.statusCode, 400);
  assert.equal(db.updates.length, 0);
});

test('🔴 本文が改竄されていれば 400（署名は本文に対して検証される）', async () => {
  const evt = checkoutCompleted(ALICE);
  const tampered = JSON.stringify({ ...evt, data: { object: { metadata: { ki_plan: 'premium', ki_email: BOB } } } });
  const res = await post(evt, { raw: tampered });
  assert.equal(res.statusCode, 400);
  assert.equal(db.updates.length, 0);
});

test('🔴 WEBHOOK_SECRET 未設定なら 503（無検証で書き込まない）', async () => {
  delete process.env['STRIPE_WEBHOOK_SECRET'];
  const res = await post(checkoutCompleted(ALICE));
  assert.equal(res.statusCode, 503);
  assert.equal(JSON.parse(res.body).error, 'not_configured');
  assert.equal(db.updates.length, 0);
});

test('🔴 SECRET_KEY 未設定なら 503', async () => {
  delete process.env['STRIPE_SECRET_KEY'];
  const res = await post(checkoutCompleted(ALICE));
  assert.equal(res.statusCode, 503);
  assert.equal(db.updates.length, 0);
});

test('POST 以外は 405', async () => {
  const res = await post(checkoutCompleted(ALICE), { method: 'GET' });
  assert.equal(res.statusCode, 405);
  assert.equal(db.updates.length, 0);
});

test('🔴 未知のプラン / email 欠落では付与しない', async () => {
  const noPlan = makeEvent('checkout.session.completed', { metadata: { ki_email: ALICE } }, 'evt_noplan');
  assert.equal((await post(noPlan)).statusCode, 200);

  const badPlan = checkoutCompleted(ALICE, 'admin', 'evt_badplan');
  assert.equal((await post(badPlan)).statusCode, 200);

  const noEmail = makeEvent('checkout.session.completed', { metadata: { ki_plan: 'premium' } }, 'evt_noemail');
  assert.equal((await post(noEmail)).statusCode, 200);

  // ライトは保留中なので metadata から復元できない＝新規付与されない
  const light = checkoutCompleted(ALICE, 'light', 'evt_light');
  assert.equal((await post(light)).statusCode, 200);

  assert.equal(db.updates.length, 0, '付与してはいけない条件で書き込んだ');
});

test('未知のイベント種別は無視して 200', async () => {
  const res = await post(makeEvent('customer.created', { id: 'cus_x' }, 'evt_unknown'));
  assert.equal(res.statusCode, 200);
  assert.equal(db.updates.length, 0);
});

test('🔴 内部エラーの詳細を応答に出さない', async () => {
  db.failUpdate = true;
  const res = await post(checkoutCompleted(ALICE, 'premium', 'evt_err'));
  assert.equal(res.statusCode, 500);
  const body = res.body;
  assert.equal(JSON.parse(body).error, 'handler_failed');
  assert.ok(!/airtable is down|stack|Error:/i.test(body), '内部エラーが漏れている');
});

/* ==================================================================
   4. auth / session 側の fail-closed
   ================================================================== */

test('🔴 署名鍵が無ければ、付与済みでも guest（fail-closed）', async () => {
  await post(checkoutCompleted(ALICE));
  const { ent } = viewOf(ALICE, { secret: '' });
  assert.equal(ent.tier, TIER.GUEST);
  assert.equal(ent.showBetting, false);
  assert.equal(ent.reason, 'secret_missing');
});

test('🔴 別の鍵で署名された Cookie は通らない', async () => {
  await post(checkoutCompleted(ALICE));
  const s = signSession({ email: ALICE, tier: TIER.PREMIUM, secret: 'attacker-secret', nowMs: NOW });
  const ent = resolveEntitlement({
    cookieHeader: `${SESSION_COOKIE_NAME}=${encodeURIComponent(s.token)}`,
    env: { SESSION_SIGNING_SECRET: SESSION_SECRET },
    nowMs: NOW,
  });
  assert.equal(ent.tier, TIER.GUEST);
  assert.equal(ent.showBetting, false);
});

test('🔴 有効期限を過ぎた有料会員は free へ落ちる', async () => {
  await post(checkoutCompleted(ALICE));
  const expired = viewOf(ALICE, { expiresAt: '2026-08-01', nowMs: NOW });
  assert.equal(expired.tier, TIER.FREE);
  assert.equal(expired.view.showBetting, false);
});

test('セッションの期限切れは guest（付与状態に関係なく）', async () => {
  await post(checkoutCompleted(ALICE));
  const s = signSession({ email: ALICE, tier: TIER.PREMIUM, secret: SESSION_SECRET, nowMs: NOW, ttlSeconds: 60 });
  const ent = resolveEntitlement({
    cookieHeader: `${SESSION_COOKIE_NAME}=${encodeURIComponent(s.token)}`,
    env: { SESSION_SIGNING_SECRET: SESSION_SECRET },
    nowMs: NOW + 61 * 1000,
  });
  assert.equal(ent.tier, TIER.GUEST);
  assert.equal(ent.showBetting, false);
});

test('viewFlags は email を含めない（UI へ PII を渡さない）', async () => {
  await post(checkoutCompleted(ALICE));
  const { view } = viewOf(ALICE);
  assert.equal(Object.prototype.hasOwnProperty.call(view, 'email'), false);
});

/* ------------------------------------------------------------------
   ビルドを不安定にしていた原因を塞いだことを固定する

   🔴 `node --test` は**テストファイルを子プロセスで実行し、結果を IPC で受け取る**。
      このファイルは webhook ハンドラの console 出力（✅/⚠️/❌）を大量に出すため、
      その生の stdout が IPC のメッセージ境界を壊し、親側の
      `#proccessRawBuffer` で

        uncaughtException: Unable to deserialize cloned data due to
                           invalid or unsupported version.

      が出て **48 件 pass でもファイル単位で fail** になっていた
      （2026-09-02 `4aadb0a8` / 2026-09-03 `9b5b2048` の Netlify ビルド失敗）。

   🔴 対策は **`--test` を使わずファイルを直接実行する**こと。
      直接実行なら子プロセスも IPC も無いので、この経路自体が消える。
      失敗時の終了コードは `node:test` が立てるので、ビルドの門番は弱くならない。
   ------------------------------------------------------------------ */

test('🔴 test:stripe は --test を使わない（IPC 経由の不安定さを持ち込まない）', () => {
  const pkg = JSON.parse(
    readFileSync(new URL('../../../package.json', import.meta.url), 'utf8'),
  );
  const cmd = pkg.scripts['test:stripe'];
  assert.ok(cmd, 'test:stripe が無い');
  assert.equal(
    / --test(\s|$)/.test(cmd), false,
    '🔴 --test を使うと Unable to deserialize cloned data が再発する',
  );
  assert.match(cmd, /--experimental-test-module-mocks/, 'モジュールモックの flag が要る');
  for (const f of ['stripeWebhook.test.mjs', 'stripeCheckout.test.mjs']) {
    assert.ok(cmd.includes(f), `${f} が実行対象から外れている`);
  }
});

/* ==================================================================
   継続月数の起点（MembershipStartedAt）— TBD-9 / §7.6

   🔴 **「列が空だから書く」ではいけない。**
      起点が空の会員へ更新請求が来たとき、その支払日を入れると
      継続月数が実際より短くなる。書いてよいのは Stripe 側で
      **初回請求と確定できる invoice だけ**（`billing_reason === 'subscription_create'`）。

   membership store は `airtable` パッケージではなく **生 fetch** で
   `api.airtable.com` を叩く。ここだけ差し替えて **実コードを通す**。
   ================================================================== */

/** membership store 用の Airtable（`fetch` 経由）を差し替える。 */
function withMembershipAirtable(rows, fn) {
  const realFetch = globalThis.fetch;
  const saved = { key: process.env.AIRTABLE_API_KEY, base: process.env.AIRTABLE_BASE_ID };
  const state = { rows: rows.map((r) => ({ ...r, fields: { ...r.fields } })), patches: [], posts: [] };

  globalThis.fetch = async (url, init = {}) => {
    const u = String(url);
    if (!u.includes('api.airtable.com')) return realFetch(url, init);
    const method = init.method || 'GET';
    const json = (data) => ({ ok: true, status: 200, async json() { return data; }, async text() { return ''; } });

    if (method === 'GET') {
      const m = decodeURIComponent(u).match(/LOWER\(\{Email\}\) = "([^"]*)"/);
      const email = (m ? m[1] : '').toLowerCase();
      const row = state.rows.find((r) => String(r.fields.Email || '').toLowerCase() === email);
      return json({ records: row ? [row] : [] });
    }
    if (method === 'PATCH') {
      const body = JSON.parse(init.body);
      const id = decodeURIComponent(u).split('/').pop();
      state.patches.push({ id, fields: { ...body.fields } });
      const row = state.rows.find((r) => r.id === id);
      if (row) Object.assign(row.fields, body.fields);
      return json({ records: [] });
    }
    // 🔴 POST（台帳への追記）も記録する。記録しないと
    //    「積まれていないこと」を主張するテストが**素通りする**
    if (method === 'POST') {
      const body = JSON.parse(init.body || '{}');
      state.posts.push({ url: u, records: body.records || [] });
    }
    return json({ records: [{ id: 'recNEW', fields: {} }] });
  };

  process.env.AIRTABLE_API_KEY = 'pat_test_only_not_a_real_key';
  process.env.AIRTABLE_BASE_ID = 'app_test_only';

  const restore = () => {
    globalThis.fetch = realFetch;
    if (saved.key === undefined) delete process.env.AIRTABLE_API_KEY;
    else process.env.AIRTABLE_API_KEY = saved.key;
    if (saved.base === undefined) delete process.env.AIRTABLE_BASE_ID;
    else process.env.AIRTABLE_BASE_ID = saved.base;
  };
  return Promise.resolve(fn(state)).finally(restore);
}

/** `MembershipStartedAt` を書いた PATCH だけ取り出す。 */
const startPatches = (state) => state.patches.filter((p) => 'MembershipStartedAt' in p.fields);

/** 支払い成功の invoice に `billing_reason` を載せる。 */
const paidWithReason = (email, evtId, invoiceId, billing_reason) =>
  paymentSucceeded(email, evtId, invoiceId, billing_reason === undefined ? {} : { billing_reason });

const ROW = (fields = {}) => [{ id: 'recALICE', fields: { Email: ALICE, PlanType: 'premium', Status: 'active', ...fields } }];
/** PAID_AT_SEC = 2026-08-15T00:00:00Z → JST では同日 09:00 */
const PAID_DAY = '2026-08-15';

test('🔴 初回請求 + 空欄 → 支払い成功日を保存する', async () => {
  await withWriteFlag('true', () => withMembershipAirtable(ROW(), async (state) => {
    const res = await post(paidWithReason(ALICE, 'evt_ms_1', 'in_ms_1', 'subscription_create'));
    assert.equal(res.statusCode, 200, res.body);
    const p = startPatches(state);
    assert.equal(p.length, 1, '🔴 起点が保存されていない');
    assert.equal(p[0].fields.MembershipStartedAt, PAID_DAY);
    assert.deepEqual(Object.keys(p[0].fields), ['MembershipStartedAt'], '他の列を巻き添えにしている');
  }));
});

test('🔴 初回請求 + 既存値 → 上書きしない（PATCH を投げない）', async () => {
  await withWriteFlag('true', () => withMembershipAirtable(ROW({ MembershipStartedAt: '2025-04-01' }), async (state) => {
    const res = await post(paidWithReason(ALICE, 'evt_ms_2', 'in_ms_2', 'subscription_create'));
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(startPatches(state).length, 0, '🔴 起点を上書きしている');
    assert.equal(state.rows[0].fields.MembershipStartedAt, '2025-04-01');
  }));
});

test('🔴 更新請求 + 空欄 → 保存しない（更新日を起点にしない）', async () => {
  await withWriteFlag('true', () => withMembershipAirtable(ROW(), async (state) => {
    const res = await post(paidWithReason(ALICE, 'evt_ms_3', 'in_ms_3', 'subscription_cycle'));
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(startPatches(state).length, 0,
      '🔴 更新請求の支払日が起点として入った（継続月数が実際より短くなる）');
    assert.equal(state.rows[0].fields.MembershipStartedAt, undefined);
  }));
});

test('🔴 更新請求 + 既存値 → 上書きしない', async () => {
  await withWriteFlag('true', () => withMembershipAirtable(ROW({ MembershipStartedAt: '2025-04-01' }), async (state) => {
    const res = await post(paidWithReason(ALICE, 'evt_ms_4', 'in_ms_4', 'subscription_cycle'));
    assert.equal(res.statusCode, 200, res.body);
    assert.equal(startPatches(state).length, 0);
    assert.equal(state.rows[0].fields.MembershipStartedAt, '2025-04-01');
  }));
});

test('🔴 billing_reason の欠落・未知・旧値 → 保存しない（推測で初回とみなさない）', async () => {
  const cases = [
    ['欠落', undefined],
    ['null', null],
    ['旧値 subscription（初回と更新を区別しない）', 'subscription'],
    ['未知の将来値', 'subscription_something_new'],
    ['subscription_update', 'subscription_update'],
    ['manual', 'manual'],
  ];
  let n = 0;
  for (const [label, reason] of cases) {
    n += 1;
    await withWriteFlag('true', () => withMembershipAirtable(ROW(), async (state) => {
      const res = await post(paidWithReason(ALICE, `evt_ms_5_${n}`, `in_ms_5_${n}`, reason));
      assert.equal(res.statusCode, 200, res.body);
      assert.equal(startPatches(state).length, 0, `🔴 ${label} で起点を書いている`);
    }));
  }
});

test('🔴 同じ初回請求が再送されても冪等（2 回目は PATCH を投げない）', async () => {
  await withWriteFlag('true', () => withMembershipAirtable(ROW(), async (state) => {
    const first = await post(paidWithReason(ALICE, 'evt_ms_6', 'in_ms_6', 'subscription_create'));
    assert.equal(first.statusCode, 200, first.body);
    assert.equal(startPatches(state).length, 1);

    // 🔴 Stripe の再送（同じ event id）。列は既に埋まっている
    const again = await post(paidWithReason(ALICE, 'evt_ms_6', 'in_ms_6', 'subscription_create'));
    assert.equal(again.statusCode, 200, again.body);
    assert.equal(startPatches(state).length, 1, '🔴 再送で PATCH が増えている');
    assert.equal(state.rows[0].fields.MembershipStartedAt, PAID_DAY);

    // 🔴 別 event id での再送（冪等キーが効かない経路）でも増えない
    const third = await post(paidWithReason(ALICE, 'evt_ms_6b', 'in_ms_6', 'subscription_create'));
    assert.equal(third.statusCode, 200, third.body);
    assert.equal(startPatches(state).length, 1, '🔴 別 event の再送で起点が書き換わっている');
  }));
});

/* ==================================================================
   買い切り・永久会員には継続ポイントを積まない（§7.10.4）

   🔴 **意図的な非付与を「書込失敗」と区別する。**
      区別しないと `membershipResultFromStore()` が FAILED を返し、
      webhook が 500 → **Stripe が同じイベントを再送し続ける**。
   ================================================================== */

const LIFETIME_ROW = (fields = {}) => [{
  id: 'recLIFE',
  fields: {
    Email: ALICE,
    // 🔴 買い切り・永久会員の実データ形（有効期限は 2099-12-31 固定）
    PlanType: 'premium', plan_type: 'lifetime', Status: 'active',
    AccessEnabled: true, ExpirationDate: '2099-12-31',
    ...fields,
  },
}];

/** Customers への PATCH のうち、認可・契約に関わる列を触ったもの。 */
const ENTITLEMENT_FIELDS = ['PlanType', 'plan_type', 'Status', 'AccessEnabled', 'ExpirationDate',
  'ContractPriceYen', 'ContractPriceId', 'ContractCurrency', 'ContractStartedAt'];

for (const reason of ['subscription_create', 'subscription_cycle']) {
  test(`🔴 買い切り会員の invoice.payment_succeeded（${reason}）: 積まない・失敗にしない`, async () => {
    await withWriteFlag('true', () => withMembershipAirtable(LIFETIME_ROW(), async (state) => {
      const res = await post(paidWithReason(ALICE, `evt_life_${reason}`, `in_life_${reason}`, reason));

      // 1. webhook を失敗扱いにしない（＝ Stripe に再送を要求しない）
      assert.equal(res.statusCode, 200, `🔴 ${res.statusCode} を返している（Stripe が再送し続ける）`);
      const body = JSON.parse(res.body);
      assert.notEqual(body.error, 'membership_not_recorded', '🔴 書込失敗として扱っている');

      // 2. RewardLedger へ書かれない（🔴 POST を見る。PATCH ではない）
      const ledgerWrites = state.posts.filter((p) => p.url.includes('RewardLedger'));
      assert.equal(ledgerWrites.length, 0, '🔴 買い切り会員の台帳へ積んでいる');

      // 3. 🔴 起点（MembershipStartedAt）も書かない
      //    書くと、買い切り会員に「加入日」が入って継続月数の根拠が汚れる
      assert.equal(state.patches.filter((p) => 'MembershipStartedAt' in p.fields).length, 0,
        '🔴 買い切り会員に起点を書いている');
      assert.equal(state.rows[0].fields.MembershipStartedAt, undefined);

      // 4. 認可・契約・永久閲覧権限が不変
      for (const p of state.patches) {
        for (const f of ENTITLEMENT_FIELDS) {
          assert.equal(f in p.fields, false, `🔴 ${f} を書き換えている`);
        }
      }
      const row = state.rows[0].fields;
      assert.equal(row.plan_type, 'lifetime');
      assert.equal(row.PlanType, 'premium');
      assert.equal(row.Status, 'active');
      assert.equal(row.AccessEnabled, true);
      assert.equal(row.ExpirationDate, '2099-12-31', '🔴 永久閲覧の有効期限が変わっている');
    }));
  });
}

test('🔴 買い切り会員へ再送が来ても毎回 200（無限再送にならない）', async () => {
  await withWriteFlag('true', () => withMembershipAirtable(LIFETIME_ROW(), async (state) => {
    for (const evt of ['evt_life_retry', 'evt_life_retry', 'evt_life_retry2']) {
      const res = await post(paidWithReason(ALICE, evt, 'in_life_retry', 'subscription_cycle'));
      assert.equal(res.statusCode, 200, `🔴 ${evt} で ${res.statusCode}`);
    }
    assert.equal(state.patches.filter((p) => 'MembershipStartedAt' in p.fields).length, 0,
      '更新請求では起点も書かない');
  }));
});

test('🔴 買い切りでない会員は従来どおり積む（遮断が広がっていない）', async () => {
  await withWriteFlag('true', () => withMembershipAirtable(
    [{ id: 'recALICE', fields: { Email: ALICE, PlanType: 'premium', plan_type: 'monthly-nankan', Status: 'active' } }],
    async (state) => {
      const res = await post(paidWithReason(ALICE, 'evt_not_life', 'in_not_life', 'subscription_cycle'));
      assert.equal(res.statusCode, 200);
      assert.notEqual(JSON.parse(res.body).error, 'membership_not_recorded');
      // 🔴 遮断が広がっていないこと＝こちらは台帳へ積まれている
      assert.equal(state.posts.filter((p) => p.url.includes('RewardLedger')).length, 1,
        '🔴 買い切りでない会員まで止めている');
    },
  ));
});

test('🔴 買い切り会員には起点（MembershipStartedAt）も書かない', async () => {
  for (const reason of ['subscription_create', 'subscription_cycle']) {
    await withWriteFlag('true', () => withMembershipAirtable(LIFETIME_ROW(), async (state) => {
      const res = await post(paidWithReason(ALICE, `evt_life_start_${reason}`, `in_life_start_${reason}`, reason));
      assert.equal(res.statusCode, 200, reason);
      const startPatch = state.patches.filter((p) => 'MembershipStartedAt' in p.fields);
      assert.equal(startPatch.length, 0,
        `🔴 ${reason} で買い切り会員に起点を書いている（継続月数の根拠が汚れる）`);
      assert.equal(state.rows[0].fields.MembershipStartedAt, undefined);
    }));
  }
});
