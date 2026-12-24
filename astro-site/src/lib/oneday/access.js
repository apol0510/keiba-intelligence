/**
 * access.js — ワンデイは有料会員限定の非公開商品（MKD-0215）。入場の判定はここだけ。
 *
 * 🔴 判定は署名済みセッションの tier（退会記録を当てたもの）。判定できなければ入れない。
 * 🔴 会員でない人には、商品の名前も出さずに既存のページへ送る。
 */
import { checkedEntitlementFromAstro } from '../auth/entitlement.js';
import { TIER, tierAtLeast } from '../auth/tiers.js';

/** 会員なら null。会員でなければ送り先。 */
export function memberRedirect(ent) {
  if (tierAtLeast(ent?.tier, TIER.LIGHT)) return null;
  return ent?.authenticated ? '/mypage' : '/login';
}

/** ページ・API 共通。`ctx` は Astro（ページ）か APIContext。 */
export async function onedayGate(ctx) {
  try { return memberRedirect(await checkedEntitlementFromAstro(ctx)); } catch { return '/login'; }
}
