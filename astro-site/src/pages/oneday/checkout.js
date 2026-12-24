/** POST /oneday/checkout — 申込を受けて Stripe の決済画面の URL を返す。処理は src/lib/oneday/checkout.js */
import { createOnedayCheckout } from '../../lib/oneday/checkout.js';
import { modeFor, stripeClient } from '../../lib/oneday/server.js';
import { latestDay } from '../../lib/oneday/raceDay.js';
import { resolveSiteOrigin } from '../../lib/http/siteOrigin.js';
import { onedayGate } from '../../lib/oneday/access.js';
export const prerender = false;
const json = (status, body) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json', 'Cache-Control': 'no-store' } });
export async function POST(context) {
  if (await onedayGate(context)) return json(403, { error: 'members_only' });
  const { request } = context;
  const host = request.headers.get('host') || new URL(request.url).host;
  const mode = modeFor(host);
  if (mode === 'closed') return json(503, { error: 'not_started' });
  let body; try { body = await request.json(); } catch { return json(400, { error: 'invalid_order' }); }
  try {
    const r = await createOnedayCheckout({ stripe: stripeClient(), day: latestDay(), body, mode, nowMs: Date.now(), base: resolveSiteOrigin({ host }) });
    return json(r.status, r.url ? { url: r.url } : { error: r.error });
  } catch { console.error('❌ oneday checkout failed'); return json(502, { error: 'unavailable' }); }
}
