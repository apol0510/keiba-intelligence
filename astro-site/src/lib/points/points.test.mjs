/**
 * KIポイント（docs/MEMBERSHIP_REWARDS.md §0・AK POINTS_V2 と同じ規則）の回帰テスト
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import {
  emptyDoc, grant, visit, spend, reserveOwner, confirmOwner, cancelOwner, expireReservation,
  balanceOf, slotOf, jstDate, normalizeOwnerCode, newOwnerCode, POINT_RULES, summarize,
} from './ledger.js';
import { memoryPointsStore, updateMember, memberKey } from './store.js';
import {
  recordVisit, grantPaidMonthly, issueOwnerCode, lookupOwnerCode, settleOwnerCode, spendForGift, refundGift, runDaily,
  pointsSummary, activeCampaigns, campaignTargets, OPENING_EXPIRY,
} from './service.js';
import { verifyKoSignature, signKo } from './http.js';

const at = (iso) => Date.parse(iso); // ISO（+09:00 付き）
const DAY = 86400000;
const noMembership = { enabled: false };

describe('時間帯と日付（JST）', () => {
  test('朝 0:00–10:59・昼 11:00–15:59・夜 16:00–23:59', () => {
    assert.equal(slotOf(at('2026-12-03T00:00:00+09:00')), 'am');
    assert.equal(slotOf(at('2026-12-03T10:59:59+09:00')), 'am');
    assert.equal(slotOf(at('2026-12-03T11:00:00+09:00')), 'pm');
    assert.equal(slotOf(at('2026-12-03T15:59:59+09:00')), 'pm');
    assert.equal(slotOf(at('2026-12-03T16:00:00+09:00')), 'ev');
    assert.equal(slotOf(at('2026-12-03T23:59:59+09:00')), 'ev');
    assert.equal(jstDate(at('2026-12-03T00:30:00+09:00')), '2026-12-03');
  });
});

describe('ログインポイント', () => {
  test('同じ時間帯は 1 回・朝昼夜で各 10・コンプリートで +10（1 日 40）', () => {
    let d = emptyDoc(0);
    const r1 = visit(d, { nowMs: at('2026-12-03T08:00:00+09:00') });
    assert.deepEqual(r1.granted.map((g) => g.pts), [10]);
    d = r1.doc;
    assert.equal(visit(d, { nowMs: at('2026-12-03T09:00:00+09:00') }).granted.length, 0);
    d = visit(d, { nowMs: at('2026-12-03T12:00:00+09:00') }).doc;
    const r3 = visit(d, { nowMs: at('2026-12-03T20:00:00+09:00') });
    assert.deepEqual(r3.granted.map((g) => g.reason), ['login_ev', 'complete']);
    assert.equal(balanceOf(r3.doc, at('2026-12-03T21:00:00+09:00')), 40);
  });

  test('7 日連続で +100・途切れたら 1 から・30 日で +500（210 日目は両方）', () => {
    let d = emptyDoc(0);
    let bonus = [];
    for (let i = 0; i < 7; i++) {
      const r = visit(d, { nowMs: at('2026-12-01T08:00:00+09:00') + i * DAY });
      d = r.doc;
      bonus.push(...r.granted.filter((g) => g.reason.startsWith('streak')));
    }
    assert.deepEqual(bonus.map((g) => g.pts), [100]);
    assert.equal(d.streak.n, 7);
    // 1 日空ける
    d = visit(d, { nowMs: at('2026-12-09T08:00:00+09:00') }).doc;
    assert.equal(d.streak.n, 1);
    // 210 日目
    d.streak = { last: '2027-06-01', n: 209 };
    const r = visit(d, { nowMs: at('2027-06-02T08:00:00+09:00') });
    assert.deepEqual(r.granted.filter((g) => g.reason.startsWith('streak')).map((g) => g.pts).sort((a, b) => a - b), [100, 500]);
  });

  test('キャンペーンの倍率（掛け合わせない）と訪問特典は 1 回', () => {
    const r = visit(emptyDoc(0), { nowMs: at('2026-12-03T08:00:00+09:00'), multiplier: 3, bonuses: [{ id: 'xmas', pts: 300 }] });
    assert.deepEqual(r.granted.map((g) => g.pts), [30, 300]);
    const r2 = visit(r.doc, { nowMs: at('2026-12-03T12:00:00+09:00'), multiplier: 3, bonuses: [{ id: 'xmas', pts: 300 }] });
    assert.deepEqual(r2.granted.map((g) => g.pts), [30]);
  });

  test('サーバー: 同時の訪問でも 1 回だけ（条件付き書き込み）', async () => {
    const store = memoryPointsStore();
    const nowMs = at('2026-12-03T08:00:00+09:00');
    await Promise.all(Array.from({ length: 5 }, () => recordVisit({ store, membershipStore: noMembership, email: 'A@example.com', tier: 'free', nowMs, campaigns: [] })));
    const s = await pointsSummary({ store, membershipStore: noMembership, email: 'a@example.com', nowMs });
    assert.equal(s.balance, 10);
    assert.ok(!JSON.stringify([...store._map.keys()]).includes('example'), 'キーにメールアドレスを入れない');
  });
});

describe('期限（付与ごと 365 日・近い順に使う）', () => {
  test('期限を過ぎた分は失効し、使うときは期限の近い順', () => {
    let d = grant(emptyDoc(0), { key: 'a', pts: 100, reason: 'x', nowMs: at('2026-01-10T08:00:00+09:00') }).doc;
    d = grant(d, { key: 'b', pts: 50, reason: 'x', nowMs: at('2026-06-10T08:00:00+09:00') }).doc;
    assert.equal(d.lots[0].exp, '2027-01-10');
    assert.equal(balanceOf(d, at('2027-01-10T23:00:00+09:00')), 150);
    assert.equal(balanceOf(d, at('2027-01-11T00:00:00+09:00')), 50);
    const s = spend(d, { key: 'g1', pts: 120, reason: 'gift', nowMs: at('2026-07-01T08:00:00+09:00') });
    assert.ok(s.ok);
    assert.deepEqual(s.doc.lots, [{ exp: '2027-06-10', pts: 30 }]);
    assert.equal(spend(s.doc, { key: 'g1', pts: 120, reason: 'gift', nowMs: 0 }).already, true);
  });

  test('開始残高は開始日から 365 日（2027-12-02）', async () => {
    const store = memoryPointsStore();
    const membershipStore = {
      enabled: true,
      readLedger: async () => ({ status: 'applied', entries: [
        { entryId: 'x1', type: 'accrual', points: 100, occurredAtMs: at('2026-10-01T00:00:00+09:00') },
        { entryId: 'x2', type: 'accrual', points: 100, occurredAtMs: at('2026-12-05T00:00:00+09:00') },
      ] }),
      readProfile: async () => ({ status: 'applied', profile: null }),
    };
    const nowMs = at('2026-12-10T08:00:00+09:00');
    const s = await pointsSummary({ store, membershipStore, email: 'b@example.com', nowMs });
    assert.equal(OPENING_EXPIRY, '2027-12-02');
    assert.equal(s.balance, 100, '開始日より後の旧台帳の付与は数えない');
    assert.deepEqual(s.lots, [{ exp: '2027-12-02', pts: 100 }]);
  });

  test('旧台帳が読めないときは文書を作らない（fail-closed）', async () => {
    const store = memoryPointsStore();
    const membershipStore = { enabled: true, readLedger: async () => ({ status: 'unavailable' }), readProfile: async () => ({ status: 'unavailable' }) };
    await assert.rejects(recordVisit({ store, membershipStore, email: 'c@example.com', tier: 'free', nowMs: Date.now(), campaigns: [] }));
    assert.equal(store._map.size, 0);
  });
});

describe('有料の毎月 1,000pt', () => {
  test('暦月ごとに 1 回（定期処理を何度回しても 1 回）', async () => {
    const store = memoryPointsStore();
    const nowMs = at('2026-12-03T00:10:00+09:00');
    for (let i = 0; i < 3; i++) await runDaily({ store, membershipStore: noMembership, paidEmails: ['p@example.com'], nowMs });
    assert.equal((await pointsSummary({ store, membershipStore: noMembership, email: 'p@example.com', nowMs })).balance, 1000);
    await grantPaidMonthly({ store, membershipStore: noMembership, email: 'p@example.com', nowMs: at('2027-01-01T00:10:00+09:00') });
    assert.equal((await pointsSummary({ store, membershipStore: noMembership, email: 'p@example.com', nowMs: at('2027-01-01T01:00:00+09:00') })).balance, 2000);
  });
});

describe('KEIBA OWNER の割引コード（共通の受け口 §7）', () => {
  const seed = async (store, email, pts, nowMs) => updateMember(store, email, {
    init: async () => emptyDoc(nowMs),
    fn: (d) => grant(d, { key: 'seed', pts, reason: 'x', nowMs }),
  });

  test('コード形式（0/O/1/I なし）と正規化', () => {
    for (let i = 0; i < 50; i++) assert.match(newOwnerCode(), /^KI-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/);
    assert.equal(normalizeOwnerCode('ki abcd efgh'), 'KI-ABCD-EFGH');
    assert.equal(normalizeOwnerCode('KI-0000-AAAA'), null);
  });

  test('予約 → 確認 → 確定（冪等）・別の注文は 409・会員の情報は返さない', async () => {
    const store = memoryPointsStore();
    const nowMs = at('2026-12-03T08:00:00+09:00');
    await seed(store, 'o@example.com', 12340, nowMs);
    const iss = await issueOwnerCode({ store, membershipStore: noMembership, email: 'o@example.com', nowMs });
    assert.ok(iss.ok);
    assert.equal(iss.discount, 12340);
    assert.equal(iss.url, `https://keiba.ai-membership-cloud.com/ki/${iss.code}`);
    const again = await issueOwnerCode({ store, membershipStore: noMembership, email: 'o@example.com', nowMs });
    assert.equal(again.code, iss.code, '有効なコードがあればそれを返す');
    assert.equal((await pointsSummary({ store, membershipStore: noMembership, email: 'o@example.com', nowMs })).balance, 0);

    const look = await lookupOwnerCode({ store, code: iss.code.toLowerCase(), nowMs });
    assert.equal(look.status, 200);
    assert.deepEqual(Object.keys(look.body).sort(), ['code', 'discount', 'expiresAt', 'points', 'source', 'status', 'valid']);
    assert.equal(look.body.valid, true);
    assert.equal(look.body.source, 'ki');
    assert.equal(look.body.status, 'reserved');
    assert.ok(!JSON.stringify(look.body).includes('example'));

    assert.equal((await settleOwnerCode({ store, action: 'confirm', code: iss.code, orderId: 'ord-1', nowMs })).status, 200);
    assert.equal((await settleOwnerCode({ store, action: 'confirm', code: iss.code, orderId: 'ord-1', nowMs })).status, 200);
    assert.equal((await settleOwnerCode({ store, action: 'confirm', code: iss.code, orderId: 'ord-2', nowMs })).status, 409);
    const used = await lookupOwnerCode({ store, code: iss.code, nowMs });
    assert.equal(used.body.valid, false);
    assert.equal(used.body.status, 'used');

    // 確定後の取消でも返す
    assert.equal((await settleOwnerCode({ store, action: 'cancel', code: iss.code, orderId: 'ord-1', nowMs })).status, 200);
    assert.equal((await pointsSummary({ store, membershipStore: noMembership, email: 'o@example.com', nowMs })).balance, 12340);
    assert.equal((await settleOwnerCode({ store, action: 'cancel', code: iss.code, orderId: 'ord-1', nowMs })).status, 200);
    assert.equal((await pointsSummary({ store, membershipStore: noMembership, email: 'o@example.com', nowMs })).balance, 12340, '二重に返さない');
  });

  test('上限 398,000・30 日で期限切れ返還（元の期限が過ぎていれば返す日から 30 日）', async () => {
    const store = memoryPointsStore();
    const nowMs = at('2026-12-03T08:00:00+09:00');
    await seed(store, 'big@example.com', 500000, nowMs);
    const iss = await issueOwnerCode({ store, membershipStore: noMembership, email: 'big@example.com', nowMs });
    assert.equal(iss.points, POINT_RULES.OWNER_MAX_POINTS);
    assert.equal((await pointsSummary({ store, membershipStore: noMembership, email: 'big@example.com', nowMs })).balance, 102000);
    const later = nowMs + 31 * DAY;
    const r = await runDaily({ store, membershipStore: noMembership, paidEmails: [], nowMs: later });
    assert.equal(r.released, 1);
    assert.equal((await lookupOwnerCode({ store, code: iss.code, nowMs: later })).body.status, 'expired');
    assert.equal((await pointsSummary({ store, membershipStore: noMembership, email: 'big@example.com', nowMs: later })).balance, 500000);
    assert.equal((await settleOwnerCode({ store, action: 'confirm', code: iss.code, orderId: 'o', nowMs: later })).status, 410);

    // 予約したポイントの期限が返す前に切れていた
    let d = grant(emptyDoc(0), { key: 'k', pts: 100, reason: 'x', nowMs: at('2026-01-10T08:00:00+09:00') }).doc;
    d = reserveOwner(d, { nowMs: at('2027-01-01T08:00:00+09:00'), code: 'KI-AAAA-BBBB' }).doc;
    d = cancelOwner(d, { code: 'KI-AAAA-BBBB', orderId: 'x', nowMs: at('2027-01-20T08:00:00+09:00') }).doc;
    assert.deepEqual(d.lots, [{ exp: '2027-02-19', pts: 100 }]);
  });

  test('ポイントが無ければ発行しない・不明なコードは 404・形式違いは 400', async () => {
    const store = memoryPointsStore();
    const nowMs = Date.now();
    assert.equal((await issueOwnerCode({ store, membershipStore: noMembership, email: 'z@example.com', nowMs })).error, 'no_points');
    assert.equal((await lookupOwnerCode({ store, code: 'KI-AAAA-AAAA', nowMs })).status, 404);
    assert.equal((await lookupOwnerCode({ store, code: 'bad', nowMs })).status, 400);
    assert.equal((await settleOwnerCode({ store, action: 'confirm', code: 'KI-AAAA-AAAA', orderId: '', nowMs })).status, 400);
  });

  test('署名: 正しい署名だけ・300 秒・改ざんは拒否', () => {
    const nowMs = 1764800000000;
    const ts = String(Math.floor(nowMs / 1000));
    const body = JSON.stringify({ action: 'confirm', code: 'KI-AAAA-BBBB', orderId: 'o1' });
    const sig = signKo('s3cret', ts, body);
    assert.equal(verifyKoSignature({ secret: 's3cret', timestamp: ts, signature: sig, body, nowMs }), true);
    assert.equal(verifyKoSignature({ secret: 's3cret', timestamp: ts, signature: sig, body: body + ' ', nowMs }), false);
    assert.equal(verifyKoSignature({ secret: 'other', timestamp: ts, signature: sig, body, nowMs }), false);
    assert.equal(verifyKoSignature({ secret: 's3cret', timestamp: ts, signature: sig, body, nowMs: nowMs + 301000 }), false);
    assert.equal(verifyKoSignature({ secret: '', timestamp: ts, signature: sig, body, nowMs }), false);
  });
});

describe('プレゼントの交換', () => {
  test('同じ申込は 1 回だけ引く・足りなければ引かない', async () => {
    const store = memoryPointsStore();
    const nowMs = at('2026-12-03T08:00:00+09:00');
    await grantPaidMonthly({ store, membershipStore: noMembership, email: 'g@example.com', nowMs });
    assert.ok((await spendForGift({ store, membershipStore: noMembership, email: 'g@example.com', redemptionId: 'r1', pts: 600, nowMs })).ok);
    assert.ok((await spendForGift({ store, membershipStore: noMembership, email: 'g@example.com', redemptionId: 'r1', pts: 600, nowMs })).already);
    assert.equal((await spendForGift({ store, membershipStore: noMembership, email: 'g@example.com', redemptionId: 'r2', pts: 600, nowMs })).error, 'insufficient_points');
    assert.equal((await pointsSummary({ store, membershipStore: noMembership, email: 'g@example.com', nowMs })).balance, 400);
  });

  test('交換の取り消しで使ったポイントを 1 回だけ返す（2026-12-10）・使っていない申込には返さない', async () => {
    const store = memoryPointsStore();
    const nowMs = at('2026-12-03T08:00:00+09:00');
    await grantPaidMonthly({ store, membershipStore: noMembership, email: 'g@example.com', nowMs });
    await spendForGift({ store, membershipStore: noMembership, email: 'g@example.com', redemptionId: 'r1', pts: 600, nowMs });
    const later = nowMs + DAY;
    assert.equal((await refundGift({ store, email: 'g@example.com', redemptionId: 'r9', pts: 600, nowMs: later })).error, 'not_spent');
    assert.equal((await refundGift({ store, email: 'nobody@example.com', redemptionId: 'r1', pts: 600, nowMs: later })).error, 'not_spent');
    assert.ok((await refundGift({ store, email: 'g@example.com', redemptionId: 'r1', pts: 600, nowMs: later })).ok);
    assert.ok((await refundGift({ store, email: 'g@example.com', redemptionId: 'r1', pts: 600, nowMs: later })).already);
    assert.equal((await pointsSummary({ store, membershipStore: noMembership, email: 'g@example.com', nowMs: later })).balance, 1000);
  });
});

describe('キャンペーン', () => {
  test('期間（JST の日付・両端を含む）と対象', () => {
    const src = { campaigns: [{ id: 'c1', start: '2026-12-24', end: '2026-12-25', type: 'login_multiplier', multiplier: 2, target: 'all' }] };
    assert.equal(activeCampaigns(at('2026-12-23T23:59:00+09:00'), src).length, 0);
    assert.equal(activeCampaigns(at('2026-12-25T23:59:00+09:00'), src).length, 1);
    const c = { start: '2026-12-24', target: 'dormant', dormantDays: 30 };
    assert.equal(campaignTargets(c, { tier: 'free', doc: { streak: { last: '2026-10-01' } } }), true);
    assert.equal(campaignTargets(c, { tier: 'free', doc: { streak: { last: '2026-12-20' } } }), false);
    assert.equal(campaignTargets({ ...c, target: 'paid' }, { tier: 'premium', doc: null }), true);
    assert.equal(campaignTargets({ ...c, target: 'paid' }, { tier: 'free', doc: null }), false);
  });

  test('summarize は予約中のコードと期限の近いポイントを出す', () => {
    const nowMs = at('2026-12-03T08:00:00+09:00');
    let d = grant(emptyDoc(0), { key: 'k', pts: 100, reason: 'x', nowMs, exp: '2026-12-20' }).doc;
    const s = summarize(d, nowMs);
    assert.deepEqual(s.expiring, [{ exp: '2026-12-20', pts: 100 }]);
    d = reserveOwner(d, { nowMs, code: 'KI-AAAA-BBBB' }).doc;
    assert.equal(summarize(d, nowMs).reservation.code, 'KI-AAAA-BBBB');
    assert.equal(expireReservation(d, nowMs + 31 * DAY).changed, true);
    assert.equal(memberKey('X@Example.com '), memberKey('x@example.com'));
    assert.equal(confirmOwner(d, { code: 'KI-ZZZZ-ZZZZ', orderId: 'o', nowMs }).error, 'not_found');
  });
});
