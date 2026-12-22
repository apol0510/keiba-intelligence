/**
 * ownerDiscount.js — KIリワードを KEIBA OWNER の割引に使う（MK 2026-12-02 決定・docs/decisions.md 2026-12-02）
 *
 * 正本: docs/MEMBERSHIP_REWARDS.md §7.11
 *
 * - KIリワードは、KEIBA OWNER（keiba.ai-membership-cloud.com）の買い切り代金の割引に使える。
 * - **1pt あたり 40 円引き**（毎月の 100pt が月額 ¥3,980 とほぼ同じ値打ち）。100pt 単位で使う。
 * - 米・コーヒーのプレゼント（600 / 1,200pt）・継続記念品はそのまま残す（会員がどちらに使うかを選ぶ）。
 * - KEIBA OWNER は同じ運営者のサービスなので、これは自社サービスの値引きであり、
 *   景品の上限（¥796・§7.2）と記念品の月の交換停止（S-2）はかからない。
 *
 * 🔴 リワードは現金・預金ではない。換金・払い戻し・譲渡の経路は作らない（§3.3）。
 *    ここで作るのは「KEIBA OWNER の申し込みで使う割引コード」だけである。
 * 🔴 本モジュールは I/O を持たない（純関数）。
 */

import { createHash } from 'node:crypto';

/** 交換記録（RewardRedemptions）の ItemId。プレゼントのカタログとは別の固定値 */
export const OWNER_ITEM_ID = 'keiba-owner-discount';
/** 1pt あたりの割引（円）。MK 2026-12-02 決定 */
export const OWNER_DISCOUNT_PER_POINT = 40;
/** 使うポイントの単位 */
export const OWNER_POINT_STEP = 100;
/** KEIBA OWNER の買い切り（現在の販売価格）。割引はこれを超えない */
export const OWNER_BUYOUT_PRICE = 398000;
/** 1 回に使えるポイントの上限（買い切り代金を超えない最大の 100pt 単位） */
export const OWNER_MAX_POINTS = Math.floor(OWNER_BUYOUT_PRICE / OWNER_DISCOUNT_PER_POINT / OWNER_POINT_STEP) * OWNER_POINT_STEP;
/** KEIBA OWNER の入口（コードを持って開くと、本契約の画面で割引が自動で入る） */
export const OWNER_SITE = 'https://keiba.ai-membership-cloud.com';

export const OWNER_ERROR = Object.freeze({
  INVALID_POINTS: 'invalid_points',
  INVALID_REQUEST_ID: 'invalid_request_id',
  BALANCE_UNKNOWN: 'balance_unknown',
  INSUFFICIENT_POINTS: 'insufficient_points',
  POINTS_EXPIRED: 'points_expired',
});

/** ポイント数から割引額（円）を出す */
export function ownerDiscountOf(points) {
  return Number.isInteger(points) && points > 0 ? points * OWNER_DISCOUNT_PER_POINT : 0;
}

/** 残高から、いま使える最大のポイント（100pt 単位・上限あり） */
export function maxOwnerPoints(balancePoints) {
  if (!Number.isInteger(balancePoints) || balancePoints < OWNER_POINT_STEP) return 0;
  return Math.min(Math.floor(balancePoints / OWNER_POINT_STEP) * OWNER_POINT_STEP, OWNER_MAX_POINTS);
}

const CODE_ALPHABET = 'ABCDEFGHJKLMNPQRSTUVWXYZ23456789';
const CODE_RE = /^KI-[A-HJ-NP-Z2-9]{4}-[A-HJ-NP-Z2-9]{4}$/;

/**
 * 割引コード。交換記録の ID（会員ごと・申込ごとに一意）から決まる。
 * 同じ申込は同じコードになるので、再送しても別のコードは出ない。
 */
export function ownerCodeOf(redemptionId) {
  if (typeof redemptionId !== 'string' || !redemptionId) return null;
  const h = createHash('sha256').update(`ki-owner:${redemptionId}`).digest();
  const s = [...h.subarray(0, 8)].map((b) => CODE_ALPHABET[b % CODE_ALPHABET.length]).join('');
  return `KI-${s.slice(0, 4)}-${s.slice(4)}`;
}

/** 入力されたコードを揃える（小文字・空白・ハイフンの揺れを吸収）。形が違えば null */
export function normalizeOwnerCode(v) {
  if (typeof v !== 'string') return null;
  const raw = v.toUpperCase().replace(/[\s\-‐−ー―]/g, '');
  const body = raw.startsWith('KI') ? raw.slice(2) : raw;
  if (body.length !== 8) return null;
  const code = `KI-${body.slice(0, 4)}-${body.slice(4)}`;
  return CODE_RE.test(code) ? code : null;
}

const yen = (n) => n.toLocaleString('ja-JP');

/** 交換記録の ItemName（Airtable で人が見て分かる・コードで引ける） */
export function ownerItemName(points, code) {
  return `KEIBA OWNER 割引 ${yen(ownerDiscountOf(points))}円引き（${points}pt・${code}）`;
}

/** KEIBA OWNER でコードを使うリンク */
export function ownerUseUrl(code) {
  return `${OWNER_SITE}/ki/${encodeURIComponent(code)}`;
}

/**
 * 使うポイントを検証する（サーバー側）。残高は台帳から数え直した summary を使う。
 * @returns {{ok: true, points: number} | {ok: false, error: string}}
 */
export function validateOwnerRedeem({ summary, points } = {}) {
  const p = Number(points);
  if (!Number.isInteger(p) || p < OWNER_POINT_STEP || p % OWNER_POINT_STEP !== 0 || p > OWNER_MAX_POINTS) {
    return { ok: false, error: OWNER_ERROR.INVALID_POINTS };
  }
  if (!summary || summary.status !== 'ready' || !Number.isInteger(summary.balancePoints)) {
    return { ok: false, error: OWNER_ERROR.BALANCE_UNKNOWN };
  }
  if (summary.pointsStatus?.status === 'expired') return { ok: false, error: OWNER_ERROR.POINTS_EXPIRED };
  if (summary.balancePoints < p) return { ok: false, error: OWNER_ERROR.INSUFFICIENT_POINTS };
  return { ok: true, points: p };
}

/** 交換記録のうち、発行済みの KEIBA OWNER の割引コード（新しい順） */
export function issuedOwnerCodes(records) {
  if (!Array.isArray(records)) return [];
  return records
    .filter((r) => r && r.itemId === OWNER_ITEM_ID && r.status === 'shipped' && r.redemptionId)
    .sort((a, b) => (b.requestedAtMs || 0) - (a.requestedAtMs || 0))
    .map((r) => {
      const code = ownerCodeOf(r.redemptionId);
      return Object.freeze({
        code,
        points: r.costPoints,
        discount: ownerDiscountOf(r.costPoints),
        issuedAtMs: r.requestedAtMs || null,
        url: ownerUseUrl(code),
      });
    });
}
