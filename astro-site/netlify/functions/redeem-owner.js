/**
 * redeem-owner — KIリワードで KEIBA OWNER の割引コードを発行する（MK 2026-12-02・docs/MEMBERSHIP_REWARDS.md §7.11）
 *
 * 🔴 POST のみ・ログイン必須。会員はセッション Cookie の email だけで識別する。
 * 🔴 クライアントの email / 残高 / 割引額は見ない（判定は ownerRedeemHandler.js）。
 */

import { resolveEntitlement } from '../../src/lib/auth/entitlement.js';
import { resolveMembershipStore } from '../../src/lib/membership/store.js';
import { handleOwnerRedeem } from '../../src/lib/membership/ownerRedeemHandler.js';
import { normalizeSiteOrigin } from '../../src/lib/http/siteOrigin.js';

const DEFAULT_ORIGIN = 'https://keiba-intelligence.jp';

export async function handler(event) {
  const allowOrigin = normalizeSiteOrigin(event.headers?.origin || '') || DEFAULT_ORIGIN;
  const headers = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Credentials': 'true',
    'Cache-Control': 'no-store',
  };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return { statusCode: 405, headers, body: JSON.stringify({ error: 'method_not_allowed' }) };

  const ent = resolveEntitlement({ cookieHeader: event.headers?.cookie || null, env: process.env, nowMs: Date.now() });
  if (!ent.authenticated || !ent.email) return { statusCode: 401, headers, body: JSON.stringify({ error: 'login_required' }) };

  let input = {};
  try {
    input = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'invalid_body' }) };
  }
  try {
    const store = resolveMembershipStore({ env: process.env });
    const r = await handleOwnerRedeem({
      store, email: ent.email, input: { points: input.points, requestId: input.requestId }, config: process.env, nowMs: Date.now(),
    });
    return { statusCode: r.statusCode, headers, body: JSON.stringify(r.body) };
  } catch {
    console.error('❌ redeem-owner failed');
    return { statusCode: 502, headers, body: JSON.stringify({ error: 'redeem_failed' }) };
  }
}
