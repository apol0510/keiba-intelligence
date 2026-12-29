/**
 * ASE の KI 会員向けメール（MK 承認済みの施策）の読み取り口。GET 専用・hash と時刻・状態だけを返す。
 * 認証は platform-sales と同じ鍵（x-ase-platform-key）。中身は src/lib/analytics/aseLifecycle.js。
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { summarizeLifecycle, lifecycleDays } from '../../src/lib/analytics/aseLifecycle.js';

const STRIPE_API = 'https://api.stripe.com/v1';
const MAX_PAGES = 50;

function header(headers, name) {
  const wanted = name.toLowerCase();
  return Object.entries(headers || {}).find(([key]) => key.toLowerCase() === wanted)?.[1] || '';
}

function authorized(event) {
  const expected = String(process.env.ASE_PLATFORM_SALES_KEY || '').trim();
  const provided = String(header(event.headers, 'x-ase-platform-key')).trim();
  if (expected.length < 32 || !provided) return false;
  const a = createHash('sha256').update(provided).digest();
  const b = createHash('sha256').update(expected).digest();
  return timingSafeEqual(a, b);
}

async function listStripe(path, params, key) {
  const out = [];
  let startingAfter;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const query = new URLSearchParams({ ...params, limit: '100' });
    if (startingAfter) query.set('starting_after', startingAfter);
    const response = await fetch(`${STRIPE_API}/${path}?${query}`, { headers: { Authorization: `Bearer ${key}` } });
    if (!response.ok) throw new Error('Stripe read failed');
    const body = await response.json();
    if (!Array.isArray(body?.data)) throw new Error('Stripe response invalid');
    out.push(...body.data);
    if (!body.has_more || body.data.length === 0) return out;
    startingAfter = body.data.at(-1).id;
  }
  throw new Error('Stripe pagination limit exceeded');
}

export async function handler(event) {
  const headers = { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
  if (event.httpMethod !== 'GET') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  if (!authorized(event)) return { statusCode: 403, headers, body: JSON.stringify({ error: 'Forbidden' }) };
  const days = lifecycleDays(new URLSearchParams(event.rawQuery || '').get('days'));
  if (days == null) return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid days' }) };
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) throw new Error('Stripe is not configured');
    const since = Math.floor(Date.now() / 1000) - days * 86400;
    const [subscriptions, sessions] = await Promise.all([
      listStripe('subscriptions', { status: 'all', 'created[gte]': String(since), 'expand[]': 'data.customer' }, stripeKey),
      listStripe('checkout/sessions', { 'created[gte]': String(since) }, stripeKey),
    ]);
    return { statusCode: 200, headers, body: JSON.stringify(summarizeLifecycle({ subscriptions, sessions })) };
  } catch (error) {
    console.error('ase-lifecycle read failed:', error?.name || 'Error');
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Temporarily unavailable' }) };
  }
}
