/** server.js — ワンデイの SSR ページ・API が共通で使う実行環境まわり。 */
import Stripe from 'stripe';
import { isPreviewHost } from '../auth/previewMode.js';
import { salesMode, seatHolders, listRecentSessions, ONEDAY, SALES_ENV } from './product.js';

const env = (k) => (typeof process !== 'undefined' && process.env ? process.env[k] : undefined) || '';
export const modeFor = (host) => salesMode({ secretKey: env('STRIPE_SECRET_KEY'), enabled: env(SALES_ENV) === 'true', preview: isPreviewHost(host || '') });
export const stripeClient = () => new Stripe(env('STRIPE_SECRET_KEY'), { timeout: 8000, maxNetworkRetries: 1 });

/** 残席。読めないときは null（画面は「3名限定」だけ出し、購入時にもう一度確かめる）。 */
export async function seatsLeft(slug, nowMs) {
  try { return Math.max(0, ONEDAY.seatsPerDay - seatHolders(await listRecentSessions(stripeClient(), nowMs), slug, nowMs).length); } catch { return null; }
}

/** 初めて開いたときのレポートを残し、以後は同じ内容を出す。保存できなくても表示は続ける。 */
export async function frozenReport(sessionId, make) {
  let store = null;
  try { const { getStore } = await import('@netlify/blobs'); store = getStore({ name: 'oneday-reports', consistency: 'strong' }); } catch { return make(); }
  try { const saved = await store.get(sessionId, { type: 'json' }); if (saved) return saved; } catch { /* 作り直す */ }
  const report = make();
  if (report) { try { await store.setJSON(sessionId, report); } catch { console.error('❌ oneday: report not saved'); } }
  return report;
}
