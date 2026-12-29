/**
 * checkout.js — ワンデイの Checkout Session を作る（API ルート /oneday/checkout から呼ぶ）
 *
 * 正本: docs/ONEDAY.md §5
 * 🔴 金額・販売時間・残席はサーバーで決める。mode は payment（自動更新なし）。
 * 🔴 `ki_plan` / `ki_email` を付けない（webhook の会員付与に入らない＝通常版の権限に触れない）。
 * `ki_source`（最初の流入元の固定の列挙値・計測専用）は通常版と同じ規則で足す（docs/measurements/CHECKOUT_ATTRIBUTION_2026_10.md §6）。
 */
import { ONEDAY, CHECKOUT_MINUTES, saleState, saleClock, parseOrder, toMetadata, marketOf, seatHolders, listRecentSessions } from './product.js';
import { STYLES } from './engine.js';
import { firstSourceMetadata } from '../analytics/firstSource.js';

export async function createOnedayCheckout({ stripe, day, body, mode, nowMs, base, source = null }) {
  if (mode === 'closed') return { status: 503, error: 'not_started' };
  const first = saleState({ mode, raceDate: day?.date, races: day?.races, nowMs });
  if (!first.open) return { status: 409, error: first.reason };
  const order = parseOrder(body, first.races);
  if (!order) return { status: 400, error: 'invalid_order' };

  const used = seatHolders(await listRecentSessions(stripe, nowMs), day.slug, nowMs);
  if (used.length >= ONEDAY.seatsPerDay) return { status: 409, error: 'sold_out' };

  const atMs = saleClock({ mode, raceDate: day.date, nowMs });
  const metadata = { ...toMetadata(order, { slug: day.slug, atMs }), ...firstSourceMetadata(source) };
  const [, m, d] = day.date.split('-').map(Number);
  const session = await stripe.checkout.sessions.create({
    mode: 'payment', locale: 'ja', submit_type: 'pay', payment_method_types: ['card'],
    line_items: [{ quantity: 1, price_data: { currency: 'jpy', unit_amount: ONEDAY.priceYen, product_data: {
      name: `${ONEDAY.fullName}（${m}月${d}日 ${day.venueName}）`, description: `${STYLES[order.style].label}・予算${order.budget.toLocaleString('ja-JP')}円の専用プラン` } } }],
    expires_at: Math.floor(nowMs / 1000) + CHECKOUT_MINUTES * 60,
    metadata, payment_intent_data: { metadata, description: `${ONEDAY.fullName} ${day.date}` },
    success_url: `${base}/oneday/report?sid={CHECKOUT_SESSION_ID}`,
    cancel_url: `${base}/oneday?m=${marketOf(day.slug)}&checkout=cancelled#order`,
  });
  // 同時に申し込まれたときの売り越し防止: 作った後に並び順で確かめ、枠の外なら閉じる
  const holders = seatHolders(await listRecentSessions(stripe, nowMs), day.slug, nowMs);
  const rank = holders.findIndex((s) => s.id === session.id);
  if (rank >= ONEDAY.seatsPerDay) {
    await stripe.checkout.sessions.expire(session.id);
    return { status: 409, error: 'sold_out' };
  }
  return { status: 200, url: session.url };
}
