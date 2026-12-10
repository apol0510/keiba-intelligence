/**
 * redeem-reward — 景品交換・継続記念品の申込（2026-12-10 受付終了）
 *
 * 正本: docs/MEMBERSHIP_REWARDS.md §0.1（2026-12-10 MK 決定: 景品交換を終了し、
 *       KIポイントは KEIBA OWNER のご購入代金に使う）
 *
 * 🔴 古いマイページ（キャッシュ）から申込が届いても、**何も書かずに 410 を返す**。
 *    Airtable（RewardRedemptions）・Netlify Blobs（ki-points）を開かない・読まない・書かない。
 *    ここに store / 台帳の import を戻さない（`src/lib/membership/redeemRewardClosed.test.mjs` が固定）。
 * 🔴 KEIBA OWNER での利用は `redeem-owner.js`（§0.4）。
 */

import { toV2 } from '../../src/lib/points/v2.js';
import { normalizeSiteOrigin } from '../../src/lib/http/siteOrigin.js';

const DEFAULT_ORIGIN = 'https://keiba-intelligence.jp';

export const GIFT_CLOSED_BODY = Object.freeze({
  error: 'gift_closed',
  message: '景品交換の受付は終了しました。ポイントは KEIBA OWNER のご購入代金にご利用いただけます。',
});

export async function handle(event) {
  const allowOrigin = normalizeSiteOrigin(event.headers?.origin || '') || DEFAULT_ORIGIN;
  const headers = {
    'Content-Type': 'application/json; charset=utf-8',
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Credentials': 'true',
    'Cache-Control': 'no-store',
  };

  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'method_not_allowed' }) };
  }
  return { statusCode: 410, headers, body: JSON.stringify(GIFT_CLOSED_BODY) };
}

// Functions v2（他の KIポイントの Function と同じ形）
export default toV2(handle);
