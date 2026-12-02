/**
 * owner-reward-code — KEIBA OWNER が割引コードを確かめる（共通の受け口 §7.2・公開・読むだけ）
 *
 * GET ?code=KI-XXXX-XXXX → { valid, code, source:'ki', points, discount, status, expiresAt }
 * 🔴 会員の情報（メール・氏名・ID）は返さない。valid は reserved のときだけ true。
 */
import { openBlobPointsStore } from '../../src/lib/points/store.js';
import { lookupOwnerCode } from '../../src/lib/points/service.js';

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
    const store = await openBlobPointsStore({ event });
    const r = await lookupOwnerCode({ store, code: event.queryStringParameters?.code });
    return { statusCode: r.status, headers, body: JSON.stringify(r.body) };
  } catch {
    console.error('❌ owner-reward-code failed');
    return { statusCode: 503, headers, body: JSON.stringify({ valid: false, error: 'lookup_failed' }) };
  }
}
