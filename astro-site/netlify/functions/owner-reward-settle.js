/**
 * owner-reward-settle — KEIBA OWNER からの利用確定・取消（共通の受け口 §7.3）
 *
 * POST { action: confirm|cancel, code, orderId }
 * ヘッダー X-KO-Timestamp・X-KO-Signature = hex(HMAC-SHA256(KO_SETTLE_SECRET, "<ts>.<body>"))・300 秒まで。
 * 同じ code＋orderId は冪等 200・別の orderId で確定済みは 409。🔴 秘密鍵の値は表示・記録しない。
 */
import { openBlobPointsStore } from '../../src/lib/points/store.js';
import { toV2 } from '../../src/lib/points/v2.js';
import { settleOwnerCode } from '../../src/lib/points/service.js';
import { verifyKoSignature } from '../../src/lib/points/http.js';

const H = { 'Cache-Control': 'no-store', 'Content-Type': 'application/json; charset=utf-8' };
const out = (s, b) => ({ statusCode: s, headers: H, body: JSON.stringify(b) });

async function handle(event) {
  if (event.httpMethod !== 'POST') return out(405, { ok: false, error: 'method_not_allowed' });
  const secret = process.env.KO_SETTLE_SECRET || '';
  if (!secret) return out(503, { ok: false, error: 'not_configured' });
  const body = event.isBase64Encoded ? Buffer.from(event.body || '', 'base64').toString('utf8') : event.body || '';
  const h = Object.fromEntries(Object.entries(event.headers || {}).map(([k, v]) => [k.toLowerCase(), v]));
  if (!verifyKoSignature({ secret, timestamp: h['x-ko-timestamp'], signature: h['x-ko-signature'], body })) {
    return out(401, { ok: false, error: 'bad_signature' });
  }
  let input;
  try { input = JSON.parse(body); } catch { return out(400, { ok: false, error: 'invalid_body' }); }
  try {
    const store = await openBlobPointsStore();
    const r = await settleOwnerCode({ store, action: input.action, code: input.code, orderId: input.orderId });
    return out(r.status, r.body);
  } catch {
    console.error('❌ owner-reward-settle failed');
    return out(503, { ok: false, error: 'settle_failed' });
  }
}

// Functions v2（Blobs の strong consistency に uncachedEdgeURL が要るため・src/lib/points/v2.js）
export default toV2(handle);
