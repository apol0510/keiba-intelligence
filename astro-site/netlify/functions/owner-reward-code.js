/**
 * owner-reward-code — KEIBA OWNER が KIリワードの割引コードを確かめる（読むだけ・docs/MEMBERSHIP_REWARDS.md §7.11）
 *
 * GET ?code=KI-XXXX-XXXX → { valid, code, points, discount }
 * 🔴 会員の情報（メールアドレス・交換記録の ID）は返さない。割引額とポイント数だけ。
 * 🔴 使用済みかどうかは KEIBA OWNER 側が持つ（1 コード 1 回）。
 */

import { resolveMembershipStore } from '../../src/lib/membership/store.js';
import { lookupOwnerCode } from '../../src/lib/membership/ownerRedeemHandler.js';

export async function handler(event) {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Methods': 'GET, OPTIONS',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
  };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'GET') return { statusCode: 405, headers, body: JSON.stringify({ valid: false, error: 'method_not_allowed' }) };
  try {
    const store = resolveMembershipStore({ env: process.env });
    const r = await lookupOwnerCode({ store, code: event.queryStringParameters?.code });
    return { statusCode: r.statusCode, headers, body: JSON.stringify(r.body) };
  } catch {
    console.error('❌ owner-reward-code failed');
    return { statusCode: 502, headers, body: JSON.stringify({ valid: false, error: 'lookup_failed' }) };
  }
}
