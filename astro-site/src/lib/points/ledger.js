/**
 * ledger.js — KIポイント（2026-12-02 MK 決定「KIもAKと同じにして」）の台帳（純関数・I/O なし）
 *
 * 正本: docs/MEMBERSHIP_REWARDS.md §0（KIポイント）／AK の docs/POINTS_V2.md §2〜§7（同じ規則）
 *
 * - 1pt＝1円分の KEIBA OWNER 購入割引（買い切り 398,000 円まで）。米・コーヒーの交換にも使える（KI だけ）。
 * - 付与ごとに期限（獲得日 JST から 365 日）を持ち、期限の近いまとまり（lot）から使う。期限日を過ぎた分は失効。
 * - すべての付与・利用は冪等キーを持つ（同じキーの 2 回目は何もしない）。
 *
 * 会員 1 人の文書（doc）:
 *   { v, lots: [{ exp: 'YYYY-MM-DD', pts }], hist: [...], keys: { key: atMs }, visits: { date: ['am','pm','ev'] },
 *     streak: { last, n }, res: 予約中の KO コード | null, codes: [過去のコード], openedAt }
 */

import { randomBytes } from 'node:crypto';

export const POINT_RULES = Object.freeze({
  SLOT_POINTS: 10,
  COMPLETE_POINTS: 10,
  STREAK7_POINTS: 100,
  STREAK30_POINTS: 500,
  PAID_MONTHLY_POINTS: 1000,
  EXPIRY_DAYS: 365,
  RELEASE_GRACE_DAYS: 30,
  CODE_DAYS: 30,
  OWNER_MAX_POINTS: 398000,
});

/** 新制度の開始日（JST）。既存の残高はこの日の残高を引き継ぎ、期限は開始日から 365 日 */
export const POINTS_V2_START = '2026-12-02';

const JST = 9 * 3600000;
const DAY = 86400000;
export const jstDate = (ms) => new Date(ms + JST).toISOString().slice(0, 10);
export const addDays = (date, n) => new Date(Date.parse(`${date}T00:00:00Z`) + n * DAY).toISOString().slice(0, 10);

/** 時間帯（JST）: 朝 0:00–10:59 / 昼 11:00–15:59 / 夜 16:00–23:59 */
export function slotOf(ms) {
  const h = new Date(ms + JST).getUTCHours();
  return h < 11 ? 'am' : h < 16 ? 'pm' : 'ev';
}
export const SLOTS = Object.freeze(['am', 'pm', 'ev']);

const HIST_MAX = 1500;
const KEY_KEEP_DAYS = 400;

export function emptyDoc(nowMs) {
  return { v: 1, lots: [], hist: [], keys: {}, visits: {}, streak: { last: null, n: 0 }, res: null, codes: [], openedAt: nowMs };
}

const clone = (doc) => JSON.parse(JSON.stringify(doc));
const push = (doc, e) => {
  doc.hist.push(e);
  if (doc.hist.length > HIST_MAX) doc.hist.splice(0, doc.hist.length - HIST_MAX);
};

/** 期限を過ぎた lot を失効させる（履歴に expire を残す） */
export function expireLots(doc, nowMs) {
  const today = jstDate(nowMs);
  const keep = [];
  for (const l of doc.lots) {
    if (l.pts <= 0) continue;
    if (l.exp < today) push(doc, { t: 'expire', pts: -l.pts, exp: l.exp, at: nowMs });
    else keep.push(l);
  }
  doc.lots = keep.sort((a, b) => (a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : 0));
  return doc;
}

export function balanceOf(doc, nowMs) {
  const today = jstDate(nowMs);
  return (doc?.lots || []).filter((l) => l.exp >= today).reduce((s, l) => s + l.pts, 0);
}

/** 30 日以内に失効するポイント（近い順） */
export function expiringSoon(doc, nowMs, days = 30) {
  const today = jstDate(nowMs);
  const until = addDays(today, days);
  return (doc?.lots || []).filter((l) => l.exp >= today && l.exp <= until && l.pts > 0).map((l) => ({ exp: l.exp, pts: l.pts }));
}

function addLot(doc, exp, pts) {
  const l = doc.lots.find((x) => x.exp === exp);
  if (l) l.pts += pts;
  else doc.lots.push({ exp, pts });
  doc.lots.sort((a, b) => (a.exp < b.exp ? -1 : a.exp > b.exp ? 1 : 0));
}

function pruneKeys(doc, nowMs) {
  const cut = nowMs - KEY_KEEP_DAYS * DAY;
  for (const [k, at] of Object.entries(doc.keys)) if (at < cut && !k.startsWith('opening') && !k.startsWith('paid:')) delete doc.keys[k];
  const vcut = addDays(jstDate(nowMs), -10);
  for (const d of Object.keys(doc.visits)) if (d < vcut) delete doc.visits[d];
}

/**
 * 付与（冪等）。exp を省略すると獲得日から 365 日。
 * @returns {{ doc, applied: boolean }}
 */
export function grant(doc0, { key, pts, reason, nowMs, exp = null, t = 'grant' }) {
  if (!key || !Number.isInteger(pts) || pts <= 0) return { doc: doc0, applied: false };
  if (doc0.keys[key]) return { doc: doc0, applied: false };
  const doc = clone(doc0);
  const e = exp || addDays(jstDate(nowMs), POINT_RULES.EXPIRY_DAYS);
  addLot(doc, e, pts);
  doc.keys[key] = nowMs;
  push(doc, { t, pts, reason, key, exp: e, at: nowMs });
  pruneKeys(doc, nowMs);
  return { doc, applied: true };
}

/** 期限の近い順に pts を取り出す。足りなければ null */
function take(doc, pts, nowMs) {
  expireLots(doc, nowMs);
  if (balanceOf(doc, nowMs) < pts) return null;
  const from = [];
  let rest = pts;
  for (const l of doc.lots) {
    if (rest <= 0) break;
    const n = Math.min(l.pts, rest);
    if (n <= 0) continue;
    l.pts -= n;
    rest -= n;
    from.push({ exp: l.exp, pts: n });
  }
  doc.lots = doc.lots.filter((l) => l.pts > 0);
  return from;
}

/** 返す（予約した lot へ戻す。期限が過ぎていれば返す日から 30 日） */
function giveBack(doc, from, nowMs) {
  const today = jstDate(nowMs);
  for (const f of from) addLot(doc, f.exp >= today ? f.exp : addDays(today, POINT_RULES.RELEASE_GRACE_DAYS), f.pts);
}

/** 使う（プレゼントの交換など・冪等） */
export function spend(doc0, { key, pts, reason, nowMs }) {
  if (!key || !Number.isInteger(pts) || pts <= 0) return { doc: doc0, ok: false, error: 'invalid_points' };
  if (doc0.keys[key]) return { doc: doc0, ok: true, already: true };
  const doc = clone(doc0);
  const from = take(doc, pts, nowMs);
  if (!from) return { doc: doc0, ok: false, error: 'insufficient_points' };
  doc.keys[key] = nowMs;
  push(doc, { t: 'spend', pts: -pts, reason, key, from, at: nowMs });
  return { doc, ok: true };
}

/** 訪問（ログイン状態でページを開いた）。campaign = { multiplier, bonus: [{ id, pts }] } */
export function visit(doc0, { nowMs, multiplier = 1, bonuses = [] }) {
  const date = jstDate(nowMs);
  const slot = slotOf(nowMs);
  const m = Number.isInteger(multiplier) && multiplier > 1 ? multiplier : 1;
  let doc = doc0;
  const granted = [];
  const g = (key, pts, reason) => {
    const r = grant(doc, { key, pts, reason, nowMs });
    if (r.applied) granted.push({ reason, pts });
    doc = r.doc;
    return r.applied;
  };
  if (!g(`login:${date}:${slot}`, POINT_RULES.SLOT_POINTS * m, `login_${slot}`)) {
    // 同じ時間帯の 2 回目以降でも、キャンペーンの訪問特典だけは受け取れる
    for (const b of bonuses) g(`camp:${b.id}`, b.pts, `campaign`);
    return { doc, granted, slot, date };
  }
  doc = clone(doc);
  const seen = new Set(doc.visits[date] || []);
  seen.add(slot);
  doc.visits[date] = SLOTS.filter((s) => seen.has(s));
  if (doc.visits[date].length === 3) g(`complete:${date}`, POINT_RULES.COMPLETE_POINTS * m, 'complete');
  // 連続: その日に 1 回以上受け取った日。前の日に受け取っていなければ 1 から
  doc = clone(doc);
  if (doc.streak.last !== date) {
    doc.streak = { last: date, n: doc.streak.last === addDays(date, -1) ? doc.streak.n + 1 : 1 };
    const n = doc.streak.n;
    if (n % 7 === 0) g(`streak7:${date}`, POINT_RULES.STREAK7_POINTS, 'streak7');
    if (n % 30 === 0) g(`streak30:${date}`, POINT_RULES.STREAK30_POINTS, 'streak30');
  }
  for (const b of bonuses) g(`camp:${b.id}`, b.pts, 'campaign');
  return { doc, granted, slot, date };
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
export function newOwnerCode() {
  const s = [...randomBytes(8)].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return `KI-${s.slice(0, 4)}-${s.slice(4)}`;
}
const CODE_RE = /^KI-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;
export function normalizeOwnerCode(v) {
  if (typeof v !== 'string') return null;
  const raw = v.toUpperCase().replace(/[\s\-‐−ー―]/g, '');
  const body = raw.startsWith('KI') ? raw.slice(2) : raw;
  if (body.length !== 8) return null;
  const code = `KI-${body.slice(0, 4)}-${body.slice(4)}`;
  return CODE_RE.test(code) ? code : null;
}

/** 予約が期限切れなら返す（status = expired） */
export function expireReservation(doc0, nowMs) {
  const r = doc0.res;
  if (!r || r.status !== 'reserved' || nowMs <= r.expiresAtMs) return { doc: doc0, changed: false };
  const doc = clone(doc0);
  giveBack(doc, doc.res.from, nowMs);
  doc.res.status = 'expired';
  push(doc, { t: 'release', pts: doc.res.pts, reason: 'code_expired', code: doc.res.code, at: nowMs });
  doc.codes.unshift(doc.res);
  doc.codes = doc.codes.slice(0, 20);
  doc.res = null;
  return { doc, changed: true };
}

/**
 * KEIBA OWNER の割引コードを予約する。有効な予約があればそれを返す（1 会員 1 つ）。
 * 保有ポイントの全部（上限 398,000）を予約する。
 */
export function reserveOwner(doc0, { nowMs, code }) {
  let { doc } = expireReservation(doc0, nowMs);
  if (doc.res && doc.res.status === 'reserved') return { doc, ok: true, res: doc.res, already: true };
  doc = clone(doc);
  expireLots(doc, nowMs);
  const pts = Math.min(balanceOf(doc, nowMs), POINT_RULES.OWNER_MAX_POINTS);
  if (pts <= 0) return { doc: doc0, ok: false, error: 'no_points' };
  const from = take(doc, pts, nowMs);
  doc.res = { code, pts, from, atMs: nowMs, expiresAtMs: nowMs + POINT_RULES.CODE_DAYS * DAY, status: 'reserved', orderId: null };
  push(doc, { t: 'reserve', pts: -pts, code, at: nowMs });
  return { doc, ok: true, res: doc.res };
}

const findCode = (doc, code) => (doc.res && doc.res.code === code ? doc.res : (doc.codes || []).find((c) => c.code === code) || null);
export const reservationOf = findCode;

/** KO の入金確認で利用確定（冪等・別の注文で確定済みなら conflict） */
export function confirmOwner(doc0, { code, orderId, nowMs }) {
  const r = findCode(doc0, code);
  if (!r) return { doc: doc0, ok: false, error: 'not_found' };
  if (r.status === 'used') return r.orderId === orderId ? { doc: doc0, ok: true, already: true } : { doc: doc0, ok: false, error: 'conflict' };
  if (r.status !== 'reserved') return { doc: doc0, ok: false, error: r.status };
  const doc = clone(doc0);
  doc.res.status = 'used';
  doc.res.orderId = orderId;
  doc.res.usedAtMs = nowMs;
  push(doc, { t: 'confirm', pts: 0, code, orderId, at: nowMs });
  doc.codes.unshift(doc.res);
  doc.codes = doc.codes.slice(0, 20);
  doc.res = null;
  return { doc, ok: true };
}

/** KO の注文の取り消しで返す（利用確定の後でも・冪等） */
export function cancelOwner(doc0, { code, orderId, nowMs }) {
  const r = findCode(doc0, code);
  if (!r) return { doc: doc0, ok: false, error: 'not_found' };
  if (r.status === 'released' || r.status === 'expired') return { doc: doc0, ok: true, already: true };
  if (r.status === 'used' && r.orderId && orderId && r.orderId !== orderId) return { doc: doc0, ok: false, error: 'conflict' };
  const doc = clone(doc0);
  const target = findCode(doc, code);
  giveBack(doc, target.from, nowMs);
  target.status = 'released';
  target.releasedAtMs = nowMs;
  push(doc, { t: 'release', pts: target.pts, reason: 'order_canceled', code, orderId, at: nowMs });
  if (doc.res && doc.res.code === code) {
    doc.codes.unshift(doc.res);
    doc.codes = doc.codes.slice(0, 20);
    doc.res = null;
  }
  return { doc, ok: true };
}

/** 画面用の要約 */
export function summarize(doc, nowMs) {
  const date = jstDate(nowMs);
  return Object.freeze({
    balance: balanceOf(doc, nowMs),
    today: Object.freeze({ date, slots: [...(doc.visits[date] || [])], complete: (doc.visits[date] || []).length === 3 }),
    streak: doc.streak.last === date || doc.streak.last === addDays(date, -1) ? doc.streak.n : 0,
    expiring: expiringSoon(doc, nowMs, 30),
    lots: doc.lots.filter((l) => l.exp >= date).map((l) => ({ exp: l.exp, pts: l.pts })),
    reservation: doc.res && doc.res.status === 'reserved' && nowMs <= doc.res.expiresAtMs ? { code: doc.res.code, pts: doc.res.pts, expiresAtMs: doc.res.expiresAtMs } : null,
    history: [...doc.hist].reverse().slice(0, 30),
  });
}
