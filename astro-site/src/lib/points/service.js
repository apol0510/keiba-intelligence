/**
 * service.js — KIポイントの操作（訪問・毎月の付与・KEIBA OWNER の割引コード・プレゼントの交換）
 *
 * 正本: docs/MEMBERSHIP_REWARDS.md §0（AK の POINTS_V2 と同じ規則・台帳は KI 独自）
 * 🔴 会員は session の email だけで決める。クライアントの申告（ポイント数・割引額）は使わない。
 * 🔴 開始残高は旧台帳（Airtable RewardLedger）の、開始日の終わりまでの残高。旧台帳が読めないときは文書を作らない（fail-closed）。
 */

import {
  POINT_RULES, POINTS_V2_START, addDays, emptyDoc, grant, visit, spend, reserveOwner, confirmOwner, cancelOwner,
  expireReservation, reservationOf, normalizeOwnerCode, newOwnerCode, summarize, jstDate,
} from './ledger.js';
import { updateMember, readMember, memberKey, codeKey } from './store.js';
import { summarizeRewards, readAccrualConfig } from '../membership/rewards.js';
import { STORE_RESULT } from '../membership/store.js';
import campaignsSource from '../../data/points/campaigns.json' with { type: 'json' };

const START_END_MS = Date.parse(`${addDays(POINTS_V2_START, 1)}T00:00:00+09:00`);
export const OPENING_EXPIRY = addDays(POINTS_V2_START, POINT_RULES.EXPIRY_DAYS);
export const OWNER_SITE = 'https://keiba.ai-membership-cloud.com';
export const ownerUseUrl = (code) => `${OWNER_SITE}/ki/${encodeURIComponent(code)}`;

/** 旧台帳から、開始日の終わりまでの残高（解約後 90 日を過ぎて失効していれば 0） */
export async function openingPoints(membershipStore, email) {
  if (!membershipStore || !membershipStore.enabled) return 0;
  const [l, p] = await Promise.all([membershipStore.readLedger(email), membershipStore.readProfile(email)]);
  if (l.status === STORE_RESULT.UNAVAILABLE) throw new Error('opening_unavailable');
  const entries = (l.entries || []).filter((e) => Number.isFinite(e.occurredAtMs) && e.occurredAtMs < START_END_MS);
  const s = summarizeRewards({
    entries, accrual: readAccrualConfig({}), ledgerKnown: true,
    cancelledAtIso: p.status === STORE_RESULT.APPLIED ? p.profile?.cancelledAtIso || null : null, nowMs: START_END_MS - 1,
  });
  if (s.status !== 'ready' || s.pointsStatus?.status === 'expired') return 0;
  return Math.max(0, s.balancePoints || 0);
}

function initFor(membershipStore, email, nowMs) {
  return async () => {
    const pts = await openingPoints(membershipStore, email);
    const doc = emptyDoc(nowMs);
    return pts > 0 ? grant(doc, { key: 'opening', pts, reason: 'opening', nowMs, exp: OPENING_EXPIRY, t: 'opening' }).doc : doc;
  };
}

/* ---------------- キャンペーン（§5・データで予約） ---------------- */

/** 開催中のキャンペーン（期間は JST の日付・両端を含む） */
export function activeCampaigns(nowMs, source = campaignsSource) {
  const d = jstDate(nowMs);
  return (Array.isArray(source?.campaigns) ? source.campaigns : []).filter((c) => c && c.id && c.start <= d && d <= c.end);
}

/** 対象に当たるか（all / free / paid / new_paid / dormant） */
export function campaignTargets(c, { tier, doc, startedAtIso = null }) {
  const paid = tier === 'premium' || tier === 'light';
  switch (c.target || 'all') {
    case 'all': return true;
    case 'free': return !paid;
    case 'paid': return paid;
    case 'new_paid': return paid && Boolean(startedAtIso) && startedAtIso.slice(0, 10) >= c.start;
    case 'dormant': {
      const last = doc?.streak?.last || null;
      return !last || last < addDays(c.start, -(Number(c.dormantDays) || 30));
    }
    default: return false;
  }
}

/* ---------------- 訪問 ---------------- */

export async function recordVisit({ store, membershipStore, email, tier, startedAtIso = null, nowMs = Date.now(), campaigns = null }) {
  const list = (campaigns ?? activeCampaigns(nowMs));
  return updateMember(store, email, {
    init: initFor(membershipStore, email, nowMs),
    fn: (doc) => {
      const hit = list.filter((c) => campaignTargets(c, { tier, doc, startedAtIso }));
      const multiplier = Math.max(1, ...hit.filter((c) => c.type === 'login_multiplier').map((c) => Number(c.multiplier) || 1));
      const bonuses = hit.filter((c) => c.type === 'visit_bonus' && Number.isInteger(c.pts) && c.pts > 0).map((c) => ({ id: c.id, pts: c.pts }));
      const r = visit(doc, { nowMs, multiplier, bonuses });
      return { doc: r.granted.length ? r.doc : doc, granted: r.granted, summary: summarize(r.granted.length ? r.doc : doc, nowMs) };
    },
  });
}

/* ---------------- 毎月の継続（有料） ---------------- */

export async function grantPaidMonthly({ store, membershipStore, email, nowMs = Date.now() }) {
  const month = jstDate(nowMs).slice(0, 7);
  return updateMember(store, email, {
    init: initFor(membershipStore, email, nowMs),
    fn: (doc) => {
      const r = grant(doc, { key: `paid:${month}`, pts: POINT_RULES.PAID_MONTHLY_POINTS, reason: 'paid_monthly', nowMs });
      return { doc: r.doc, applied: r.applied };
    },
  });
}

/* ---------------- 画面 ---------------- */

export async function pointsSummary({ store, membershipStore, email, nowMs = Date.now() }) {
  const doc = await readMember(store, email);
  if (doc) return summarize(expireReservation(doc, nowMs).doc, nowMs);
  // まだ文書が無い会員: 開始残高だけを見せる（書かない）
  const init = await initFor(membershipStore, email, nowMs)();
  return summarize(init, nowMs);
}

/* ---------------- KEIBA OWNER の割引コード（共通の受け口 §7） ---------------- */

export async function issueOwnerCode({ store, membershipStore, email, nowMs = Date.now() }) {
  const existing = await readMember(store, email);
  const live = existing ? expireReservation(existing, nowMs).doc.res : null;
  if (live && live.status === 'reserved') return { ok: true, code: live.code, points: live.pts, discount: live.pts, expiresAtMs: live.expiresAtMs, url: ownerUseUrl(live.code), already: true };
  let code = null;
  for (let i = 0; i < 5 && !code; i++) {
    const c = newOwnerCode();
    if (await store.putIfNew(codeKey(c), { m: memberKey(email), at: nowMs })) code = c;
  }
  if (!code) throw new Error('code_unavailable');
  const r = await updateMember(store, email, {
    init: initFor(membershipStore, email, nowMs),
    fn: (doc) => {
      const x = reserveOwner(doc, { nowMs, code });
      return { doc: x.doc, x };
    },
  });
  if (!r.x.ok) return { ok: false, error: r.x.error };
  const res = r.x.res;
  if (res.code === code) await store.put(`open/${code}`, { m: memberKey(email), exp: res.expiresAtMs }).catch(() => {});
  return { ok: true, code: res.code, points: res.pts, discount: res.pts, expiresAtMs: res.expiresAtMs, url: ownerUseUrl(res.code), already: Boolean(r.x.already) };
}

const iso = (ms) => (ms ? new Date(ms + 9 * 3600000).toISOString().replace('Z', '+09:00').replace(/\.\d{3}/, '') : null);

/** 確認 API（公開・読むだけ）: 会員の情報は返さない */
export async function lookupOwnerCode({ store, code: input, nowMs = Date.now() }) {
  const code = normalizeOwnerCode(input);
  if (!code) return { status: 400, body: { valid: false, error: 'invalid_code' } };
  const idx = await store.get(codeKey(code));
  if (!idx) return { status: 404, body: { valid: false, error: 'not_found' } };
  const m = await store.get(idx.data.m);
  const r = m ? reservationOf(m.data, code) : null;
  if (!r) return { status: 404, body: { valid: false, error: 'not_found' } };
  const status = r.status === 'reserved' && nowMs > r.expiresAtMs ? 'expired' : r.status;
  return {
    status: 200,
    body: { valid: status === 'reserved', code, source: 'ki', points: r.pts, discount: r.pts, status, expiresAt: iso(r.expiresAtMs) },
  };
}

/** 確定・取消（KO から・署名は呼び出し側で確かめる） */
export async function settleOwnerCode({ store, action, code: input, orderId, nowMs = Date.now() }) {
  const code = normalizeOwnerCode(input);
  if (!code || (action !== 'confirm' && action !== 'cancel') || typeof orderId !== 'string' || !orderId || orderId.length > 100) {
    return { status: 400, body: { ok: false, error: 'invalid_request' } };
  }
  const idx = await store.get(codeKey(code));
  if (!idx) return { status: 404, body: { ok: false, error: 'not_found' } };
  const key = idx.data.m;
  for (let i = 0; i < 5; i++) {
    const cur = await store.get(key);
    if (!cur) return { status: 404, body: { ok: false, error: 'not_found' } };
    const base = action === 'confirm' ? expireReservation(cur.data, nowMs).doc : cur.data;
    const x = action === 'confirm' ? confirmOwner(base, { code, orderId, nowMs }) : cancelOwner(base, { code, orderId, nowMs });
    if (!x.ok) {
      if (base !== cur.data) await store.put(key, base, { etag: cur.etag });
      const status = x.error === 'conflict' ? 409 : x.error === 'not_found' ? 404 : 410;
      return { status, body: { ok: false, error: x.error } };
    }
    if (x.doc === cur.data || await store.put(key, x.doc, { etag: cur.etag })) {
      await store.del(`open/${code}`).catch(() => {});
      const r = reservationOf(x.doc, code);
      return { status: 200, body: { ok: true, code, status: r?.status || null, points: r?.pts ?? null } };
    }
  }
  throw new Error('points_conflict');
}

/* ---------------- 毎日の定期処理 ---------------- */

/**
 * 30 日を過ぎた予約を返す（open/ の索引だけを見る）・有料会員へ今月の 1,000pt。
 * @param {string[]} paidEmails その月に有料の契約が有効な会員
 */
export async function runDaily({ store, membershipStore, paidEmails = [], nowMs = Date.now() }) {
  let released = 0;
  let paid = 0;
  for (const k of await store.list('open/')) {
    const code = k.slice(5);
    const idx = await store.get(k);
    if (!idx) continue;
    if (nowMs <= (idx.data.exp || 0)) continue;
    for (let i = 0; i < 5; i++) {
      const cur = await store.get(idx.data.m);
      if (!cur) break;
      const x = expireReservation(cur.data, nowMs);
      if (!x.changed) break;
      if (await store.put(idx.data.m, x.doc, { etag: cur.etag })) { released++; break; }
    }
    const still = await store.get(idx.data.m);
    const r = still ? reservationOf(still.data, code) : null;
    if (!r || r.status !== 'reserved') await store.del(k);
  }
  for (const email of paidEmails) {
    const r = await grantPaidMonthly({ store, membershipStore, email, nowMs });
    if (r.applied) paid++;
  }
  return { released, paid };
}

/* ---------------- プレゼントの交換（米・コーヒー） ---------------- */

/** プレゼントの交換でポイントを使う（冪等キー gift:<申込 ID>） */
export async function spendForGift({ store, membershipStore, email, redemptionId, pts, nowMs = Date.now() }) {
  return updateMember(store, email, {
    init: initFor(membershipStore, email, nowMs),
    fn: (doc) => {
      if (doc.keys[`gift:${redemptionId}`]) return { doc, ok: true, already: true };
      const x = spend(doc, { key: `gift:${redemptionId}`, pts, reason: 'gift', nowMs });
      return { doc: x.doc, ok: x.ok, error: x.error, already: x.already };
    },
  });
}

/**
 * 景品交換の取り消しでポイントを返す（2026-12-10 MK 決定: 現物の景品交換を終了し、申込済みは発送せず返還）。
 * 冪等キー gift_refund:<申込 ID>。その申込でポイントを使っていない（gift:<申込 ID> が無い）ときは返さない。
 * 返したポイントは返した日から 365 日有効（KEIBA OWNER のご購入代金に使える）。
 */
export async function refundGift({ store, email, redemptionId, pts, nowMs = Date.now() }) {
  const cur = await readMember(store, email);
  if (!cur?.keys?.[`gift:${redemptionId}`]) return { ok: false, error: 'not_spent' };
  return updateMember(store, email, {
    init: async () => cur,
    fn: (doc) => {
      if (!doc.keys?.[`gift:${redemptionId}`]) return { doc, ok: false, error: 'not_spent' };
      const key = `gift_refund:${redemptionId}`;
      if (doc.keys[key]) return { doc, ok: true, already: true };
      const x = grant(doc, { key, pts, reason: 'gift_refund', nowMs });
      return { doc: x.doc, ok: x.applied, error: x.applied ? undefined : 'bad_points' };
    },
  });
}

export async function giftSpent({ store, email, redemptionId }) {
  const doc = await readMember(store, email);
  return Boolean(doc?.keys?.[`gift:${redemptionId}`]);
}
