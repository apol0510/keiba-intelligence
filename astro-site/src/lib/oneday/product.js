/**
 * product.js — ワンデイプラン（KEIBA Intelligence ONE DAY）の商品定義・販売時間・入力の検証（純関数）
 *
 * 正本: docs/ONEDAY.md（MKD-0200 / MKD-0202: 1 日 29,800 円・単発・自動更新なし）
 * 🔴 会員の tier・通常版の商品（plans.js）とは独立。購入しても会員の権限は変わらない。
 * 🔴 購入の記録と残席の正本は Stripe の Checkout Session（metadata）。DB を持たない。
 */
import { STYLES, TICKETS, BUDGETS, RACE_COUNT, raceKey } from './engine.js';

export const ONEDAY = Object.freeze({
  id: 'ki_oneday',
  name: 'ONE DAY',
  fullName: 'KEIBA Intelligence ONE DAY',
  priceYen: 29800,
  seatsPerDay: 3,
});
/** 南関版と中央版（MKD-0216: どちらも 29,800 円・各 3 名・有料会員限定）。残席は開催日の slug ごとに数えるので、同じ日でも別々に 3 名。 */
export const MARKETS = Object.freeze({
  nankan: { id: 'nankan', label: '南関' },
  jra: { id: 'jra', label: '中央' },
});
export const isMarket = (m) => typeof m === 'string' && Object.hasOwn(MARKETS, m);
/** slug は南関 `YYYY-MM-DD-<場>`、中央 `YYYY-MM-DD-jra`（全場で 1 つ）。 */
export const marketOf = (slug) => (/-jra$/.test(slug || '') ? 'jra' : 'nankan');
export const SALES_ENV = 'ONEDAY_MEMBER_SALES_ENABLED';
/** 決済画面の有効時間（Stripe の最短 30 分＋余裕）。 */
export const CHECKOUT_MINUTES = 31;
/** 発走までこの分数より近いレースは選べない（決済の途中で発走しないように）。 */
export const LEAD_MINUTES = 45;

const MIN = 60 * 1000;
const jstDate = (ms) => new Date(ms + 9 * 60 * MIN).toISOString().slice(0, 10);

/** 発走時刻（JST）→ epoch ms。形式外は null。 */
export function startMs(date, startTime) {
  const m = /^(\d{1,2}):(\d{2})$/.exec(String(startTime || '').trim());
  if (!m || !/^\d{4}-\d{2}-\d{2}$/.test(date || '')) return null;
  return Date.parse(`${date}T${m[1].padStart(2, '0')}:${m[2]}:00+09:00`);
}

/** その時刻に購入できるレース。 */
export function eligibleRaces(date, races, nowMs) {
  return (races || []).filter((r) => {
    const s = startMs(date, r?.raceInfo?.startTime);
    return s !== null && s >= nowMs + LEAD_MINUTES * MIN && (r.horses || []).length >= 5;
  });
}

/** 受付が閉じる時刻（epoch ms）。3 レース選べる最後の時刻＝後ろから 3 つ目の発走の LEAD_MINUTES 前。 */
export function closesAtMs(date, races) {
  const s = eligibleRaces(date, races, 0).map((r) => startMs(date, r.raceInfo.startTime)).sort((a, b) => b - a);
  return s.length >= RACE_COUNT ? s[RACE_COUNT - 1] - LEAD_MINUTES * MIN : null;
}

/**
 * 販売の状態。
 * @param {{ secretKey?: string, enabled?: boolean, preview?: boolean }} o
 * @returns {'live'|'test'|'closed'} live = 本番で販売中 / test = 確認用（テスト決済だけ）/ closed
 */
export function salesMode({ secretKey = '', enabled = false, preview = false } = {}) {
  const isTestKey = /^(sk|rk)_test_/.test(secretKey);
  if (preview) return isTestKey ? 'test' : 'closed'; // 🔴 プレビューから実課金しない
  return enabled && secretKey && !isTestKey ? 'live' : 'closed';
}

/** 基準時刻。確認用では、開催が終わった後も画面を見られるよう「その開催日の 8:00」にする。 */
export function saleClock({ mode, raceDate, nowMs }) {
  return mode === 'test' ? Date.parse(`${raceDate}T08:00:00+09:00`) : nowMs;
}

/** 今日の開催を、いま販売できるか。 */
export function saleState({ mode, raceDate, races, nowMs, seatsLeft = ONEDAY.seatsPerDay }) {
  if (!raceDate) return { open: false, reason: 'no_race_day', races: [] };
  const at = saleClock({ mode, raceDate, nowMs });
  if (jstDate(at) !== raceDate) return { open: false, reason: 'no_race_day', races: [] };
  const list = eligibleRaces(raceDate, races, at);
  if (list.length < RACE_COUNT) return { open: false, reason: 'closed_today', races: list };
  if (seatsLeft <= 0) return { open: false, reason: 'sold_out', races: list };
  return { open: mode !== 'closed', reason: mode === 'closed' ? 'not_started' : null, races: list };
}

/** 申込フォームの入力を検証する。駄目なら null。 */
export function parseOrder(body, races) {
  const b = body && typeof body === 'object' ? body : {};
  const style = Object.hasOwn(STYLES, b.style) ? b.style : null;
  const budget = BUDGETS.includes(Number(b.budget)) ? Number(b.budget) : null;
  const tickets = [...new Set(Array.isArray(b.tickets) ? b.tickets : [])];
  const raceNumbers = [...new Set((Array.isArray(b.races) ? b.races : []).map(Number))].sort((x, y) => x - y);
  if (!style || !budget) return null;
  if (tickets.some((t) => !Object.hasOwn(TICKETS, t))) return null;
  const known = new Set((races || []).map(raceKey));
  if (raceNumbers.length && (raceNumbers.length !== RACE_COUNT || raceNumbers.some((n) => !known.has(n)))) return null;
  return { style, budget, tickets, raceNumbers };
}

export function toMetadata(order, { slug, atMs }) {
  return {
    ki_product: ONEDAY.id, ki_day: slug, ki_at: String(atMs), ki_style: order.style, ki_budget: String(order.budget),
    ki_tickets: order.tickets.join(','), ki_races: order.raceNumbers.join(','),
  };
}

/** Stripe の metadata から注文を戻す。ワンデイの購入でなければ null。 */
export function fromMetadata(md) {
  if (md?.ki_product !== ONEDAY.id || !/^\d{4}-\d{2}-\d{2}-[a-z]+$/.test(md.ki_day || '')) return null;
  const split = (s) => String(s || '').split(',').filter(Boolean);
  const order = { style: md.ki_style, budget: Number(md.ki_budget), tickets: split(md.ki_tickets), raceNumbers: split(md.ki_races).map(Number) };
  if (!Object.hasOwn(STYLES, order.style) || !BUDGETS.includes(order.budget) || order.tickets.some((t) => !Object.hasOwn(TICKETS, t))) return null;
  return { slug: md.ki_day, atMs: Number(md.ki_at) || 0, order };
}

export const SESSION_ID_RE = /^cs_(test|live)_[A-Za-z0-9]{10,200}$/;

/** その開催日の席を使っている Session（支払い済み＋決済画面を開いている人）。古い順。 */
export function seatHolders(sessions, slug, nowMs) {
  return (sessions || []).filter((s) => s?.metadata?.ki_product === ONEDAY.id && s.metadata.ki_day === slug
    && (s.payment_status === 'paid' || (s.status === 'open' && (s.expires_at || 0) * 1000 > nowMs)))
    .sort((a, b) => a.created - b.created || String(a.id).localeCompare(String(b.id)));
}

/** 直近 36 時間の Session を読む（開催日の販売ぶんを必ず含む）。 */
export async function listRecentSessions(stripe, nowMs) {
  const out = [];
  const params = { limit: 100, created: { gte: Math.floor(nowMs / 1000) - 36 * 3600 } };
  for await (const s of stripe.checkout.sessions.list(params)) { out.push(s); if (out.length >= 1000) break; }
  return out;
}
