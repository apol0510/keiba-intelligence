/**
 * ASE の platformSales 読み取り口。GET 専用・集計値のみを返す。
 */
import { createHash, timingSafeEqual } from 'node:crypto';
import { summarizePlatformSales, monthRangeJst, PLATFORM_SALES_SCHEMA } from '../../src/lib/analytics/platformSales.js';

const STRIPE_API = 'https://api.stripe.com/v1';
const AIRTABLE_API = 'https://api.airtable.com/v0';
const MAX_PAGES = 200;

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

async function listLeads(month, range) {
  const key = process.env.AIRTABLE_API_KEY;
  const base = process.env.AIRTABLE_BASE_ID;
  if (!key || !base) throw new Error('Airtable is not configured');
  const out = [];
  let offset;
  for (let page = 0; page < MAX_PAGES; page += 1) {
    const query = new URLSearchParams({ pageSize: '100' });
    query.append('fields[]', 'CreatedAt');
    if (offset) query.set('offset', offset);
    const response = await fetch(`${AIRTABLE_API}/${base}/Customers?${query}`, { headers: { Authorization: `Bearer ${key}` } });
    if (!response.ok) throw new Error('Airtable read failed');
    const body = await response.json();
    for (const row of body.records || []) {
      const created = Date.parse(row.createdTime || row.fields?.CreatedAt || '');
      if (Number.isFinite(created) && created >= range.startMs && created < range.endMs) out.push({ createdTime: new Date(created).toISOString() });
    }
    if (!body.offset) return out;
    offset = body.offset;
  }
  throw new Error('Airtable pagination limit exceeded');
}

export async function handler(event) {
  const headers = { 'Cache-Control': 'no-store', 'Content-Type': 'application/json' };
  if (event.httpMethod !== 'GET') return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  if (!authorized(event)) return { statusCode: 403, headers, body: JSON.stringify({ error: 'Forbidden' }) };
  const month = new URLSearchParams(event.rawQuery || '').get('month') || new Date(Date.now() + 9 * 3600 * 1000).toISOString().slice(0, 7);
  let range;
  try { range = monthRangeJst(month); } catch { return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid month' }) }; }
  try {
    const stripeKey = process.env.STRIPE_SECRET_KEY;
    if (!stripeKey) throw new Error('Stripe is not configured');
    const [charges, refunds, subscriptions, leads] = await Promise.all([
      listStripe('charges', { 'created[gte]': range.gte, 'created[lt]': range.lt }, stripeKey),
      listStripe('refunds', { 'created[gte]': range.gte, 'created[lt]': range.lt }, stripeKey),
      listStripe('subscriptions', { status: 'all' }, stripeKey),
      listLeads(month, range),
    ]);
    const body = summarizePlatformSales({ month, charges, refunds, subscriptions, leads });
    return { statusCode: 200, headers, body: JSON.stringify({ ...body, schema: PLATFORM_SALES_SCHEMA }) };
  } catch (error) {
    console.error('platform-sales read failed:', error?.name || 'Error');
    return { statusCode: 503, headers, body: JSON.stringify({ error: 'Temporarily unavailable' }) };
  }
}

