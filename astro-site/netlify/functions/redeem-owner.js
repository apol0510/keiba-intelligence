/**
 * redeem-owner — KIポイントを KEIBA OWNER の割引コードにする（共通の受け口 §7・1pt＝1円）
 *
 * POST（本文なし）。保有ポイント（上限 398,000）を予約し、KI-XXXX-XXXX を返す。有効なコードがあればそれを返す。
 * 🔴 会員は session の email だけ。ポイント数・割引額はクライアントから受け取らない。
 */
import { resolveEntitlement } from '../../src/lib/auth/entitlement.js';
import { resolveMembershipStore } from '../../src/lib/membership/store.js';
import { openBlobPointsStore } from '../../src/lib/points/store.js';
import { issueOwnerCode } from '../../src/lib/points/service.js';
import { memberHeaders, reply } from '../../src/lib/points/http.js';

export async function handler(event) {
  const headers = memberHeaders(event);
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, headers, { error: 'method_not_allowed' });
  const nowMs = Date.now();
  const ent = resolveEntitlement({ cookieHeader: event.headers?.cookie || null, env: process.env, nowMs });
  if (!ent.authenticated || !ent.email) return reply(401, headers, { error: 'login_required' });
  try {
    const store = await openBlobPointsStore({ event });
    const r = await issueOwnerCode({ store, membershipStore: resolveMembershipStore({ env: process.env }), email: ent.email, nowMs });
    return r.ok ? reply(200, headers, r) : reply(400, headers, { error: r.error });
  } catch {
    console.error('❌ redeem-owner failed');
    return reply(503, headers, { error: 'points_unavailable' });
  }
}
