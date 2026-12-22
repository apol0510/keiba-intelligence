/**
 * admin-bank-payments — 銀行振込の入金確認（管理画面 /admin/payments）
 *
 * POST { action: 'list' }                        入金待ちの一覧
 * POST { action: 'search', email }               メールアドレスで 1 人を探す（無料会員・再契約の人の振込）
 * POST { action: 'confirm', recordId, name? }    入金を確認した → 会員の有効化とログイン案内のメール
 *
 * 書く内容と順番は src/lib/billing/bankPayments.js。メール・有効期限・ポイントは既存の
 * send-payment-confirmation-auto を呼ぶ（Airtable の Automation と同じ経路）。
 * 🔴 管理者認証は adminAuth.js（X-KI-Admin-Key）。応答にはお客様の情報が入るので、認証の前に何も読まない。
 */

import { guardAdminRequest } from '../../src/lib/auth/adminAuth.js';
import { escapeFormulaString, isValidEmail } from '../../src/lib/airtable/formula.js';
import { isMailSendBlocked, PREVIEW_MAIL_BLOCKED, PREVIEW_MAIL_BLOCKED_STATUS } from '../../src/lib/mail/previewMailGuard.js';
import { mirrorFetchResponse } from '../../src/lib/ops/airtableMirror.js';
import { DEFAULT_SITE_ORIGIN } from '../../src/lib/http/siteOrigin.js';
import { PAYMENT_STATE, paymentState, paymentView, preparePatch, finishPatch } from '../../src/lib/billing/bankPayments.js';

const REC_ID = /^rec[A-Za-z0-9]{14}$/;
const LOCK_STORE = 'bank-payments';
const LOCK_MS = 60000;

async function airtable(path, { method = 'GET', fields } = {}) {
  const key = process.env.AIRTABLE_API_KEY;
  const base = process.env.AIRTABLE_BASE_ID;
  if (!key || !base) throw new Error('airtable_not_configured');
  const url = `https://api.airtable.com/v0/${base}/Customers${path}`;
  const res = await fetch(url, {
    method,
    headers: { Authorization: `Bearer ${key}`, ...(fields ? { 'Content-Type': 'application/json' } : {}) },
    ...(fields ? { body: JSON.stringify({ fields }) } : {}),
  });
  if (!res.ok) throw new Error(`airtable_${method}_${res.status}`);
  await mirrorFetchResponse(url, { method }, res);
  return res.json();
}

const find = async (formula) => (await airtable(`?pageSize=100&filterByFormula=${encodeURIComponent(formula)}`)).records || [];

/** 同じ人の確認を同時に 2 回走らせない（メールが 2 通になるため）。取れなければ null。 */
async function lock(event, recordId) {
  const { getStore, connectLambda } = await import('@netlify/blobs');
  if (event?.blobs) connectLambda(event);
  const store = getStore(LOCK_STORE);
  const now = Date.now();
  const first = await store.set(recordId, String(now), { onlyIfNew: true });
  if (first.modified === false) {
    const at = Number(await store.get(recordId));
    if (!(at > 0) || now - at < LOCK_MS) return null;
    await store.set(recordId, String(now)); // 前回が途中で止まったままの印
  }
  return () => store.delete(recordId).catch(() => {});
}

export async function handler(event) {
  const { headers: cors, response: denied } = guardAdminRequest(event, { method: 'POST', env: process.env });
  if (denied) return denied;
  const headers = { ...cors, 'Content-Type': 'application/json' };
  const reply = (statusCode, body) => ({ statusCode, headers, body: JSON.stringify(body) });

  let req;
  try { req = JSON.parse(event.body || '{}'); } catch { return reply(400, { error: 'bad_request' }); }
  const nowMs = Date.now();

  try {
    if (req.action === 'list') {
      const rows = await find('AND({PaymentMethod} = "Bank Transfer", {Status} = "pending")');
      return reply(200, { payments: rows.map((r) => paymentView(r, nowMs)) });
    }
    if (req.action === 'search') {
      const email = String(req.email || '').trim().toLowerCase();
      if (!isValidEmail(email)) return reply(400, { error: 'invalid_email' });
      const rows = await find(`LOWER({Email}) = "${escapeFormulaString(email)}"`);
      return reply(200, { payments: rows.map((r) => paymentView(r, nowMs)) });
    }
    if (req.action !== 'confirm' || !REC_ID.test(req.recordId || '')) return reply(400, { error: 'bad_request' });

    // 🔴 プレビュー・QA からは送信も書き込みもしない
    if (isMailSendBlocked(event.headers)) return reply(PREVIEW_MAIL_BLOCKED_STATUS, PREVIEW_MAIL_BLOCKED);
    const unlock = await lock(event, req.recordId);
    if (!unlock) return reply(409, { error: 'in_progress' });
    try {
      return await confirm(req, nowMs, reply);
    } finally {
      await unlock();
    }
  } catch (e) {
    console.error('admin-bank-payments:', req.action, e?.message || 'error');
    return reply(502, { error: 'failed' });
  }
}

async function confirm({ recordId, name }, nowMs, reply) {
  let rec = await airtable(`/${recordId}`);
  const state = paymentState(rec.fields, nowMs);
  if (state === PAYMENT_STATE.ACTIVE) return reply(409, { error: 'already_active', payment: paymentView(rec, nowMs) });

  let expirationDate = null;
  if (state !== PAYMENT_STATE.FINISHING) {
    const patch = preparePatch(rec.fields, { nowMs, name });
    if (!String(patch.Name || rec.fields?.Name || '').trim()) return reply(400, { error: 'name_required' });
    if (Object.keys(patch).length) rec = await airtable(`/${recordId}`, { method: 'PATCH', fields: patch });

    const res = await fetch(`${DEFAULT_SITE_ORIGIN}/.netlify/functions/send-payment-confirmation-auto`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ airtableRecordId: recordId }),
    });
    const sent = await res.json().catch(() => null);
    if (!res.ok || sent?.success !== true) {
      console.error('admin-bank-payments: confirmation mail failed', res.status);
      return reply(502, { error: 'mail_failed' });
    }
    expirationDate = sent.expirationDate || null;
    rec = await airtable(`/${recordId}`);
  }
  rec = await airtable(`/${recordId}`, { method: 'PATCH', fields: finishPatch(rec.fields, { expirationDate }) });
  console.log('✅ admin-bank-payments: confirmed');
  return reply(200, { success: true, payment: paymentView(rec, nowMs) });
}
