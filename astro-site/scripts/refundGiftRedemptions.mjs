#!/usr/bin/env node
/**
 * 景品交換の取り消しとポイントの返還（2026-12-10 MK 決定: 現物の景品交換を終了し、申込済みは発送せず返還する）
 *
 *   node scripts/refundGiftRedemptions.mjs            # 確認だけ（書き込みなし）
 *   node scripts/refundGiftRedemptions.mjs --execute  # 返還して Status を cancelled に
 *
 * 対象: RewardRedemptions の Status = approved（ポイントを引いた発送待ち）。requested は引く前なので cancelled にするだけ。
 * 返還は ki-points（Netlify Blobs）の会員の文書へ gift_refund:<申込 ID> の付与（冪等・返した日から 365 日）。
 * 出力にメールアドレス・お名前・住所・申込 ID（アドレスを含む）を出さない。
 *
 * env: AIRTABLE_API_KEY・AIRTABLE_BASE_ID（KI の本番）・NETLIFY_AUTH_TOKEN・NETLIFY_SITE_ID（ki-points の Blobs）
 */
import { createHash } from 'node:crypto';
import { getStore } from '@netlify/blobs';
import { blobAdapter, POINTS_STORE } from '../src/lib/points/store.js';
import { refundGift, pointsSummary } from '../src/lib/points/service.js';
import { readMember } from '../src/lib/points/store.js';

const execute = process.argv.includes('--execute');
const { AIRTABLE_API_KEY: key, AIRTABLE_BASE_ID: base, NETLIFY_AUTH_TOKEN: token, NETLIFY_SITE_ID: siteID } = process.env;
if (!key || !base || !token || !siteID) { console.error('env が足りない'); process.exit(2); }
const short = (s) => createHash('sha256').update(String(s)).digest('hex').slice(0, 8);
const api = `https://api.airtable.com/v0/${base}/RewardRedemptions`;
const H = { Authorization: `Bearer ${key}`, 'Content-Type': 'application/json' };

const q = new URLSearchParams({ filterByFormula: "OR({Status}='approved',{Status}='requested')", pageSize: '100' });
const res = await fetch(`${api}?${q}`, { headers: H });
if (!res.ok) { console.error('airtable', res.status); process.exit(1); }
const recs = (await res.json()).records;
console.log(`対象 ${recs.length} 件（${execute ? '実行' : '確認だけ'}）`);
const store = blobAdapter(getStore({ name: POINTS_STORE, siteID, token, consistency: 'strong' }));
let bad = 0;
for (const r of recs) {
  const f = r.fields;
  const tag = `id#${short(f.RedemptionId)} ${f.ItemId} ${f.CostPoints}pt ${f.Status}`;
  if (!execute) {
    const doc = await readMember(store, f.Email);
    const spent = Boolean(doc?.keys?.[`gift:${f.RedemptionId}`]); const refunded = Boolean(doc?.keys?.[`gift_refund:${f.RedemptionId}`]);
    const bal = (await pointsSummary({ store, membershipStore: { enabled: false }, email: f.Email })).balance;
    console.log(`  ${tag} 引き済み=${spent} 返還済み=${refunded} 今の残高=${bal}pt → ${f.Status === 'approved' ? `${f.CostPoints}pt を返して cancelled` : 'cancelled（ポイントは引いていない）'}`);
    continue;
  }
  if (f.Status === 'approved') {
    const x = await refundGift({ store, email: f.Email, redemptionId: f.RedemptionId, pts: Number(f.CostPoints) });
    if (!x.ok) { console.log(`  ${tag} → 返還できない（${x.error}）・Status はそのまま`); bad++; continue; }
    console.log(`  ${tag} → ${x.already ? '返還済み' : `${f.CostPoints}pt を返還`}`);
  }
  const u = await fetch(`${api}/${r.id}`, { method: 'PATCH', headers: H, body: JSON.stringify({ fields: { Status: 'cancelled' } }) });
  console.log(`  ${tag} → Status cancelled ${u.ok ? 'OK' : `失敗 ${u.status}`}`);
  if (!u.ok) bad++;
}
process.exit(bad ? 1 : 0);
