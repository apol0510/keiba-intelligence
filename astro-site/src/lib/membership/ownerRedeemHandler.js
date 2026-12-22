/**
 * ownerRedeemHandler.js — KIリワードで KEIBA OWNER の割引コードを発行する（サーバー側・I/O は store 経由）
 *
 * 正本: docs/MEMBERSHIP_REWARDS.md §7.11
 *
 * 🔴 会員は session の email だけで決める。クライアントが送る残高・割引額は見ない。
 * 🔴 書く順序はプレゼントの交換と同じ（片側成功を残さない）:
 *    1. RewardRedemptions へ `requested` を積む
 *    2. 台帳からポイントを引く（冪等）
 *    3. 減算が成立したときだけ `shipped`（＝コードを発行済み）へ進める
 *    `approved` は使わない（発送待ちの監視〔check-reward-redemptions〕の対象にしない）。
 * 🔴 同じ requestId の再送は同じコードを返す。`requested` のまま残った申込は再送で回復する。
 */

import { summarizeRewards, readAccrualConfig } from './rewards.js';
import { STORE_RESULT } from './store.js';
import { ITEM_KIND } from './catalog.js';
import { REDEMPTION_STATUS, isValidRequestId, buildRedemptionId } from './redemption.js';
import { settlePoints } from './redeemHandler.js';
import {
  OWNER_ITEM_ID, OWNER_ERROR, ownerCodeOf, ownerDiscountOf, ownerItemName, ownerUseUrl, validateOwnerRedeem,
  normalizeOwnerCode, issuedOwnerCodes,
} from './ownerDiscount.js';

const json = (statusCode, payload) => Object.freeze({ statusCode, body: payload });
const issued = (record) => {
  const code = ownerCodeOf(record.redemptionId);
  return {
    status: 'issued', code, points: record.costPoints, discount: ownerDiscountOf(record.costPoints), url: ownerUseUrl(code),
  };
};

export async function handleOwnerRedeem({ store, email, input = {}, config = {}, nowMs = Date.now() } = {}) {
  if (!email) return json(401, { error: 'login_required' });
  const requestId = input.requestId;
  if (!isValidRequestId(requestId)) return json(400, { error: OWNER_ERROR.INVALID_REQUEST_ID });

  const [ledgerRes, profileRes, redemptionsRes] = await Promise.all([
    store.readLedger(email), store.readProfile(email), store.readRedemptions(email),
  ]);
  if (redemptionsRes.status !== STORE_RESULT.APPLIED || !Array.isArray(redemptionsRes.records)) {
    return json(503, { error: 'redemption_not_ready' });
  }
  const ledgerKnown = ledgerRes.status === STORE_RESULT.APPLIED && Array.isArray(ledgerRes.entries);
  const ledger = ledgerKnown ? ledgerRes.entries : null;
  const profile = profileRes.status === STORE_RESULT.APPLIED ? profileRes.profile : null;
  const summary = summarizeRewards({
    entries: ledger, accrual: readAccrualConfig(config), ledgerKnown, cancelledAtIso: profile?.cancelledAtIso || null, nowMs,
  });

  const redemptionId = buildRedemptionId({ email, itemId: OWNER_ITEM_ID, requestId });
  if (!redemptionId) return json(400, { error: OWNER_ERROR.INVALID_REQUEST_ID });

  const existing = redemptionsRes.records.find((r) => r.redemptionId === redemptionId) || null;
  let record = existing;
  if (existing) {
    if (existing.status === REDEMPTION_STATUS.SHIPPED) return json(200, { ...issued(existing), already: true });
    if (existing.status === REDEMPTION_STATUS.CANCELLED) return json(400, { error: 'cancelled' });
  } else {
    const check = validateOwnerRedeem({ summary, points: input.points });
    if (!check.ok) return json(check.error === OWNER_ERROR.BALANCE_UNKNOWN ? 503 : 400, { error: check.error });
    const code = ownerCodeOf(redemptionId);
    record = Object.freeze({
      redemptionId,
      email: String(email).trim().toLowerCase(),
      itemId: OWNER_ITEM_ID,
      itemName: ownerItemName(check.points, code),
      kind: ITEM_KIND.REDEEMABLE,
      costPoints: check.points,
      milestoneMonths: null,
      status: REDEMPTION_STATUS.REQUESTED,
      requestedAtMs: nowMs,
      shipping: Object.freeze({ recipientName: '', postalCode: '', address: '' }),
    });
    const queued = await store.appendRedemption(email, record);
    if (queued.status === STORE_RESULT.UNAVAILABLE) return json(503, { error: 'redemption_not_ready' });
  }

  const settled = await settlePoints({
    store, email, redemptionId, costPoints: record.costPoints, summary, ledger, nowMs,
  });
  if (settled === 'unavailable') return json(503, { error: 'redemption_not_ready' });
  if (settled === 'insufficient') return json(400, { error: OWNER_ERROR.INSUFFICIENT_POINTS });

  const done = await store.updateRedemptionStatus(email, redemptionId, REDEMPTION_STATUS.SHIPPED);
  if (done.status === STORE_RESULT.UNAVAILABLE) return json(503, { error: 'redemption_not_ready' });
  return json(200, issued(record));
}

/**
 * KEIBA OWNER からのコードの確認（公開・読むだけ）。会員の情報は返さない（割引額とポイント数だけ）。
 * 🔴 発行済み（shipped）のコードだけを有効とする。使用済みかどうかは KEIBA OWNER 側が持つ（1 コード 1 回）。
 */
export async function lookupOwnerCode({ store, code } = {}) {
  const c = normalizeOwnerCode(code);
  if (!c) return json(400, { valid: false, error: 'invalid_code' });
  if (typeof store.findOwnerCode !== 'function') return json(503, { valid: false, error: 'not_ready' });
  const res = await store.findOwnerCode(c);
  if (res.status !== STORE_RESULT.APPLIED) return json(503, { valid: false, error: 'not_ready' });
  const hit = issuedOwnerCodes(res.records || []).find((x) => x.code === c) || null;
  if (!hit) return json(404, { valid: false, error: 'not_found' });
  return json(200, { valid: true, code: c, points: hit.points, discount: hit.discount });
}
