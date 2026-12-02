/**
 * points-daily — KIポイントの毎日の定期処理（JST 0:10＝UTC 15:10・Netlify Functions v2 の scheduled function）
 *
 * 1. 30 日を過ぎた KEIBA OWNER の割引コードの予約を返す
 * 2. 今月の有料の継続 1,000pt（暦月 JST ごとに 1 回・冪等キー paid:YYYY-MM）
 *    対象: Customers の PlanType が有料・Status が有料を出してよい値・期限内（ログインと同じ判定）
 * 🔴 メールアドレスはログに出さない（件数だけ）。
 */
import { resolveMembershipStore } from '../../src/lib/membership/store.js';
import { customerSessionTier } from '../../src/lib/auth/paidEntitlement.js';
import { TIER, tierAtLeast } from '../../src/lib/auth/tiers.js';
import { openBlobPointsStore } from '../../src/lib/points/store.js';
import { runDaily } from '../../src/lib/points/service.js';

async function paidEmails(nowMs) {
  const key = process.env.AIRTABLE_API_KEY;
  const base = process.env.AIRTABLE_BASE_ID;
  if (!key || !base) throw new Error('airtable_not_configured');
  const out = new Set();
  let offset = '';
  do {
    const q = new URLSearchParams({ pageSize: '100', filterByFormula: "OR({Status}='active',{Status}='payment_failed')" });
    for (const f of ['Email', 'PlanType', 'Status', 'ExpirationDate']) q.append('fields[]', f);
    if (offset) q.set('offset', offset);
    const r = await fetch(`https://api.airtable.com/v0/${base}/Customers?${q}`, { headers: { Authorization: `Bearer ${key}` } });
    if (!r.ok) throw new Error(`airtable_${r.status}`);
    const d = await r.json();
    for (const rec of d.records || []) {
      const f = rec.fields || {};
      if (f.Email && tierAtLeast(customerSessionTier(f, nowMs), TIER.LIGHT)) out.add(String(f.Email).trim().toLowerCase());
    }
    offset = d.offset || '';
  } while (offset);
  return [...out];
}

export const config = { schedule: '10 15 * * *' };

export default async function pointsDaily() {
  const nowMs = Date.now();
  try {
    const store = await openBlobPointsStore();
    const r = await runDaily({ store, membershipStore: resolveMembershipStore({ env: process.env }), paidEmails: await paidEmails(nowMs), nowMs });
    console.log(`points-daily released=${r.released} paid=${r.paid}`);
    return new Response(JSON.stringify(r), { status: 200 });
  } catch (e) {
    console.error(`❌ points-daily failed: ${String(e?.message || e).slice(0, 80)}`);
    return new Response(JSON.stringify({ error: 'points_daily_failed' }), { status: 500 });
  }
}
