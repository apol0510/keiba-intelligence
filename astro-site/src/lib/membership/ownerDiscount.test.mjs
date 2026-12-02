/**
 * KIリワード → KEIBA OWNER の割引コード（MK 2026-12-02・docs/MEMBERSHIP_REWARDS.md §7.11）
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  OWNER_DISCOUNT_PER_POINT, OWNER_ITEM_ID, OWNER_MAX_POINTS, ownerCodeOf, normalizeOwnerCode, ownerDiscountOf,
  maxOwnerPoints, validateOwnerRedeem, issuedOwnerCodes,
} from './ownerDiscount.js';
import { handleOwnerRedeem, lookupOwnerCode } from './ownerRedeemHandler.js';
import { handleRedeem } from './redeemHandler.js';
import { createInMemoryMembershipStore, createDisabledMembershipStore, readOnlyMembershipStore } from './store.js';
import { buildAccrualEntry, summarizeRewards, ACCRUAL } from './rewards.js';
import catalogSource from '../../data/membership/rewardCatalog.json' with { type: 'json' };

const ME = 'me@example.test';
const NOW = Date.parse('2026-12-02T03:00:00Z');

function ledgerWithPoints(points, email = ME) {
  return Array.from({ length: points / ACCRUAL.monthlyPoints }, (_, i) => buildAccrualEntry({
    email, periodRef: `inv_${email}_${i}`, occurredAtMs: Date.parse('2025-01-01T00:00:00Z') + i * 86400000, accrual: ACCRUAL,
  }));
}
const storeWith = (points) => createInMemoryMembershipStore({
  profiles: { [ME]: { membershipStartedAtIso: '2025-01-01', cancelledAtIso: null } },
  ledgers: { [ME]: ledgerWithPoints(points) },
  redemptions: { [ME]: [] },
});
const balanceOf = async (store) => summarizeRewards({
  entries: (await store.readLedger(ME)).entries, accrual: ACCRUAL, ledgerKnown: true, nowMs: NOW,
}).balancePoints;
const issue = (store, points, requestId = 'o-req-000000000001') => handleOwnerRedeem({
  store, email: ME, input: { points, requestId }, config: {}, nowMs: NOW,
});

describe('割引の計算・コード', () => {
  test('1pt あたり 40 円引き（MK 12-02）・100pt 単位・上限は買い切り代金まで', () => {
    assert.equal(OWNER_DISCOUNT_PER_POINT, 40);
    assert.equal(ownerDiscountOf(1200), 48000);
    assert.equal(maxOwnerPoints(1250), 1200);
    assert.equal(maxOwnerPoints(99), 0);
    assert.ok(OWNER_MAX_POINTS * 40 <= 398000);
    assert.equal(maxOwnerPoints(999999), OWNER_MAX_POINTS);
  });
  test('コードは申込ごとに決まり、入力の揺れを吸収する', () => {
    const c = ownerCodeOf('me@example.test:keiba-owner-discount:o-1');
    assert.match(c, /^KI-[A-Z2-9]{4}-[A-Z2-9]{4}$/);
    assert.equal(ownerCodeOf('me@example.test:keiba-owner-discount:o-1'), c);
    assert.notEqual(ownerCodeOf('me@example.test:keiba-owner-discount:o-2'), c);
    assert.equal(normalizeOwnerCode(c.toLowerCase().replace(/-/g, ' ')), c);
    assert.equal(normalizeOwnerCode('KI-1234-56'), null);
  });
  test('使うポイントの検証', () => {
    const summary = { status: 'ready', balancePoints: 600, pointsStatus: { status: 'active' } };
    assert.equal(validateOwnerRedeem({ summary, points: 600 }).ok, true);
    assert.equal(validateOwnerRedeem({ summary, points: 700 }).error, 'insufficient_points');
    assert.equal(validateOwnerRedeem({ summary, points: 150 }).error, 'invalid_points');
    assert.equal(validateOwnerRedeem({ summary: { status: 'pending' }, points: 100 }).error, 'balance_unknown');
  });
});

describe('割引コードの発行（台帳から引く・冪等）', () => {
  test('発行するとポイントが減り、同じ申込の再送は同じコードを返す（二重に引かない）', async () => {
    const store = storeWith(1200);
    const r = await issue(store, 1200);
    assert.equal(r.statusCode, 200);
    assert.equal(r.body.discount, 48000);
    assert.match(r.body.url, /^https:\/\/keiba\.ai-membership-cloud\.com\/ki\/KI-/);
    assert.equal(await balanceOf(store), 0);
    const again = await issue(store, 1200);
    assert.equal(again.body.code, r.body.code);
    assert.equal(await balanceOf(store), 0);
    const recs = (await store.readRedemptions(ME)).records;
    assert.equal(recs.length, 1);
    assert.equal(recs[0].status, 'shipped', '発送待ち（approved）の監視に乗せない');
    assert.equal(recs[0].itemId, OWNER_ITEM_ID);
    assert.equal(issuedOwnerCodes(recs)[0].code, r.body.code);
  });
  test('残高より多いポイント・ログインなしは発行しない', async () => {
    const store = storeWith(600);
    assert.equal((await issue(store, 700)).body.error, 'insufficient_points');
    assert.equal(await balanceOf(store), 600);
    assert.equal((await handleOwnerRedeem({ store, email: null, input: { points: 100, requestId: 'o-req-000000000009' } })).statusCode, 401);
  });
  test('記念品の月でも使える（自社サービスの値引きで、景品の S-2 の対象ではない）', async () => {
    const store = storeWith(1200); // 12 か月目
    const r = await issue(store, 600);
    assert.equal(r.statusCode, 200);
    assert.equal(await balanceOf(store), 600);
  });
  test('プレゼントの交換と残高を共有する（割引に使ったぶんは交換できない）', async () => {
    const store = storeWith(600);
    await issue(store, 600);
    const gift = catalogSource.items.find((i) => i.costPoints === 600);
    if (!gift) return;
    const r = await handleRedeem({
      store, catalogSource, email: ME, nowMs: Date.parse('2026-12-20T00:00:00Z'), config: {},
      input: { itemId: gift.id, requestId: 'req-gift-00000001', shipping: { recipientName: '受取 太郎', postalCode: '1000001', address: '東京都千代田区千代田1-1' } },
    });
    assert.equal(r.statusCode, 400);
  });
  test('保存先が使えないときは発行しない（fail-closed）', async () => {
    const r = await handleOwnerRedeem({ store: createDisabledMembershipStore(), email: ME, input: { points: 100, requestId: 'o-req-000000000002' } });
    assert.equal(r.statusCode, 503);
    const ro = await handleOwnerRedeem({ store: readOnlyMembershipStore(storeWith(600)), email: ME, input: { points: 100, requestId: 'o-req-000000000003' }, nowMs: NOW });
    assert.equal(ro.statusCode, 503);
  });
});

describe('KEIBA OWNER からのコードの確認', () => {
  test('発行済みのコードは割引額とポイント数だけを返す（会員の情報を出さない）', async () => {
    const store = storeWith(1200);
    const { body } = await issue(store, 1000);
    const r = await lookupOwnerCode({ store, code: body.code.toLowerCase() });
    assert.equal(r.statusCode, 200);
    assert.deepEqual(r.body, { valid: true, code: body.code, points: 1000, discount: 40000 });
    assert.equal(JSON.stringify(r.body).includes('@'), false);
  });
  test('存在しない・形が違うコードは無効', async () => {
    const store = storeWith(600);
    assert.equal((await lookupOwnerCode({ store, code: 'KI-AAAA-BBBB' })).statusCode, 404);
    assert.equal((await lookupOwnerCode({ store, code: 'nope' })).statusCode, 400);
    assert.equal((await lookupOwnerCode({ store: createDisabledMembershipStore(), code: 'KI-AAAA-BBBB' })).statusCode, 503);
  });
});
