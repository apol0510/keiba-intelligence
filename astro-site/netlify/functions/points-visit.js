/**
 * points-visit — ログイン状態でページを開いたときのログインポイント（KIポイント §0.2）
 *
 * POST（本文なし）。会員は ki_session（メールのリンクで本人を確かめたセッション）の email だけで決める。
 * 会員 × 日付 × 時間帯 で 1 回（冪等キー・条件付き書き込み）。ブラウザはその時間帯で未受取のときだけ呼ぶ。
 */
import { resolveEntitlement } from '../../src/lib/auth/entitlement.js';
import { resolveMembershipStore, STORE_RESULT } from '../../src/lib/membership/store.js';
import { openBlobPointsStore } from '../../src/lib/points/store.js';
import { toV2 } from '../../src/lib/points/v2.js';
import { recordVisit, activeCampaigns } from '../../src/lib/points/service.js';
import { memberHeaders, reply } from '../../src/lib/points/http.js';

async function handle(event) {
  const headers = memberHeaders(event);
  if (event.httpMethod === 'OPTIONS') return { statusCode: 200, headers, body: '' };
  if (event.httpMethod !== 'POST') return reply(405, headers, { error: 'method_not_allowed' });
  const nowMs = Date.now();
  const ent = resolveEntitlement({ cookieHeader: event.headers?.cookie || null, env: process.env, nowMs });
  if (!ent.authenticated || !ent.email) return reply(401, headers, { error: 'login_required' });
  try {
    const membershipStore = resolveMembershipStore({ env: process.env });
    const campaigns = activeCampaigns(nowMs);
    let startedAtIso = null;
    if (campaigns.some((c) => c.target === 'new_paid')) {
      const p = await membershipStore.readProfile(ent.email);
      startedAtIso = p.status === STORE_RESULT.APPLIED ? p.profile?.membershipStartedAtIso || null : null;
    }
    const store = await openBlobPointsStore();
    const r = await recordVisit({ store, membershipStore, email: ent.email, tier: ent.tier, startedAtIso, nowMs, campaigns });
    return reply(200, headers, { granted: r.granted, balance: r.summary.balance, today: r.summary.today, streak: r.summary.streak });
  } catch {
    console.error('❌ points-visit failed');
    return reply(503, headers, { error: 'points_unavailable' });
  }
}

// Functions v2（Blobs の strong consistency に uncachedEdgeURL が要るため・src/lib/points/v2.js）
export default toV2(handle);
