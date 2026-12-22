/**
 * bankPayments.js — 銀行振込の入金確認で「何を・どの順で書くか」を決める（I/O を持たない）
 *
 * 画面: /admin/payments・関数: netlify/functions/admin-bank-payments.js
 * これまで Airtable の画面で Status を active にすると Automation が確認メールを送っていた作業を、
 * サイトの管理画面で行う（Airtable → D1 の移行・MKD-0145。移行の後は Airtable の画面が使えない）。
 *
 * 🔴 順番: ① 申込の内容をそろえる（Status は pending）→ ② send-payment-confirmation-auto（メール・有効期限・
 *    AccessEnabled・ポイント）→ ③ Status を active。
 *    ② の前に active にすると、Airtable の Automation（Status=active かつ PaymentEmailSent 無し）も動いてメールが 2 通になる。
 */

import { customerSessionTier, expiryState } from '../auth/paidEntitlement.js';
import { TIER, tierAtLeast } from '../auth/tiers.js';
import { BANK_PLAN_TERM_MONTHS } from '../membership/bankTransfer.js';

export const BANK_METHOD = 'Bank Transfer';
/** 今の銀行振込の商品は年払い 1 本（plans.js BANK_YEARLY_PRICE_YEN） */
export const DEFAULT_BANK_PLAN = 'yearly';

export const PAYMENT_STATE = Object.freeze({
  /** 入金待ち。確認できる */
  WAITING: 'waiting',
  /** メールまで済んで、Status だけ残っている（途中で失敗した）。もう一度押すと完了する */
  FINISHING: 'finishing',
  /** 有料の利用中。確認は不要 */
  ACTIVE: 'active',
  /** 無料会員・契約が終わった会員。入金があれば確認できる */
  OTHER: 'other',
});

const expiryOf = (f) => f.ExpirationDate || f['有効期限'] || null;

/** 今の期間の確認メールが送信済みか（期限が切れた前回の契約の印は数えない） */
export function confirmedForCurrentTerm(fields, nowMs) {
  return fields?.PaymentEmailSent === true && expiryState(expiryOf(fields), nowMs) === 'valid';
}

export function paymentState(fields, nowMs) {
  const f = fields || {};
  if (tierAtLeast(customerSessionTier(f, nowMs), TIER.LIGHT)) return PAYMENT_STATE.ACTIVE;
  if (f.PaymentMethod === BANK_METHOD && f.Status === 'pending') {
    return confirmedForCurrentTerm(f, nowMs) ? PAYMENT_STATE.FINISHING : PAYMENT_STATE.WAITING;
  }
  return PAYMENT_STATE.OTHER;
}

/** 申込のプラン。入金待ちの申込はそのまま、それ以外（無料会員・再契約）は今の商品（年払い）。 */
export function bankPlanFor(fields, nowMs) {
  const own = typeof fields?.plan_type === 'string' ? fields.plan_type.trim() : '';
  const waiting = [PAYMENT_STATE.WAITING, PAYMENT_STATE.FINISHING].includes(paymentState(fields, nowMs));
  return waiting && (own === 'lifetime' || BANK_PLAN_TERM_MONTHS[own]) ? own : DEFAULT_BANK_PLAN;
}

/**
 * ① 確認メールの前にそろえる値。変わる列だけを返す（無ければ空）。
 * @param {object} fields 今のレコード
 * @param {{ nowMs: number, name?: string }} o name は氏名が空のとき（無料登録だけの人）に使う
 */
export function preparePatch(fields, { nowMs, name = '' }) {
  const f = fields || {};
  // 入金待ちの申込は申し込まれたプランのまま。無料会員・再契約の人だけ、今の商品（年払い）にする
  const waiting = paymentState(f, nowMs) === PAYMENT_STATE.WAITING;
  const want = {
    Plan: (waiting && f.Plan) || 'pro',
    PlanType: (waiting && f.PlanType) || 'pro',
    plan_type: bankPlanFor(f, nowMs),
    PaymentMethod: BANK_METHOD,
    Status: 'pending',
  };
  const given = String(name || '').trim();
  if (!String(f.Name || '').trim() && given) want.Name = given;
  const out = {};
  for (const [k, v] of Object.entries(want)) if (f[k] !== v) out[k] = v;
  // 前回の契約の「送信済み」と解約日を外す（残ると確認メールが送られず、有効期限も更新されない）
  if (f.PaymentEmailSent === true) out.PaymentEmailSent = false;
  if (f.CancelledAt) out.CancelledAt = null;
  return out;
}

/** ③ メールの後に書く値。② の書き込みが落ちていたら、ここで埋める。 */
export function finishPatch(fields, { expirationDate = null } = {}) {
  const f = fields || {};
  const out = { Status: 'active' };
  if (f.PaymentEmailSent !== true) out.PaymentEmailSent = true;
  if (f.AccessEnabled !== true) out.AccessEnabled = true;
  if (expirationDate && f.PaymentEmailSent !== true) {
    out.ExpirationDate = expirationDate;
    out['有効期限'] = expirationDate;
  }
  return out;
}

/** 画面へ返す 1 件（管理者だけが見る）。 */
export function paymentView(record, nowMs) {
  const f = record.fields || {};
  return {
    recordId: record.id,
    email: f.Email || '',
    name: f.Name || '',
    state: paymentState(f, nowMs),
    planType: bankPlanFor(f, nowMs),
    appliedAt: record.createdTime || null,
    expiresAt: expiryOf(f),
  };
}
