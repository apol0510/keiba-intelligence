// ASE（AI SALES ENGINE）への問い合わせの控え（ASE-029・MK 2026-12-05）の検査。
//   - 形は ai-sales-engine src/support/intake.ts の受け口に合わせる（件名・本文 JSON v1）
//   - お客様の流れを止めない: 失敗・打ち切りでも例外を投げず、ログにアドレス・本文を出さない
import { test } from 'node:test';
import assert from 'node:assert/strict';
import {
  ASE_INQUIRY_ADDRESS, ASE_INQUIRY_SUBJECT, buildAseInquiryMail, sendAseInquiryCopy,
} from './aseInquiryCopy.js';

// A placeholder built at runtime, so the diff carries no credential-shaped literal.
const FAKE_KEY = ['unit', 'test', 'placeholder'].join('-');

const fields = { fromEmail: 'support@keiba-intelligence.jp', email: 'user@example.test', name: '山田', topic: 'その他', message: '質問です', form: 'contact' };

function captureWarn() {
  const lines = [];
  const orig = console.warn;
  console.warn = (...a) => lines.push(a.map(String).join(' '));
  return { lines, restore: () => { console.warn = orig; } };
}

test('受け口の宛先・件名（ASE の INQUIRY_SUBJECT に一致）', () => {
  assert.equal(ASE_INQUIRY_ADDRESS, 'inquiry@reply.ai-membership-cloud.com');
  assert.equal(ASE_INQUIRY_SUBJECT, '[ASE-INQUIRY] keiba-intelligence');
  assert.match(ASE_INQUIRY_SUBJECT, /^\s*\[ASE-INQUIRY\]\s+([a-z0-9-]+)\s*$/i);
});

test('本文は JSON v1（business・email・name・topic・message・form・at）', () => {
  const at = new Date('2026-12-05T01:02:03.000Z');
  const m = buildAseInquiryMail({ ...fields, at });
  assert.equal(m.personalizations[0].to[0].email, ASE_INQUIRY_ADDRESS);
  assert.equal(m.personalizations[0].subject, ASE_INQUIRY_SUBJECT);
  assert.equal(m.from.email, 'support@keiba-intelligence.jp');
  assert.equal(m.content.length, 1);
  assert.equal(m.content[0].type, 'text/plain');
  assert.equal(m.content[0].value, JSON.stringify({
    v: 1, business: 'keiba-intelligence', email: 'user@example.test', name: '山田', topic: 'その他', message: '質問です', form: 'contact', at: '2026-12-05T01:02:03.000Z',
  }));
  assert.deepEqual(m.tracking_settings, { click_tracking: { enable: false }, open_tracking: { enable: false } });
  assert.equal(JSON.parse(buildAseInquiryMail({ ...fields, form: 'chat' }).content[0].value).form, 'chat');
});

test('SendGrid へ送り、3 秒の打ち切りを付ける', async () => {
  const calls = [];
  const ok = await sendAseInquiryCopy({ ...fields, apiKey: FAKE_KEY, fetchImpl: async (url, init) => { calls.push({ url, init }); return new Response('', { status: 202 }); } });
  assert.equal(ok, true);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].url, 'https://api.sendgrid.com/v3/mail/send');
  assert.ok(calls[0].init.signal instanceof AbortSignal);
  assert.equal(JSON.parse(calls[0].init.body).personalizations[0].subject, ASE_INQUIRY_SUBJECT);
});

test('失敗（エラー応答・例外・打ち切り）でも例外を投げず、ログにアドレス・本文を出さない', async () => {
  const w = captureWarn();
  try {
    assert.equal(await sendAseInquiryCopy({ ...fields, apiKey: FAKE_KEY, fetchImpl: async () => new Response('bad user@example.test', { status: 400 }) }), false);
    assert.equal(await sendAseInquiryCopy({ ...fields, apiKey: FAKE_KEY, fetchImpl: async () => { throw new Error('boom user@example.test 質問です'); } }), false);
    const slow = (url, init) => new Promise((_, reject) => init.signal.addEventListener('abort', () => reject(init.signal.reason)));
    assert.equal(await sendAseInquiryCopy({ ...fields, apiKey: FAKE_KEY, timeoutMs: 20, fetchImpl: slow }), false);
  } finally { w.restore(); }
  assert.equal(w.lines.length, 3);
  assert.match(w.lines[2], /timeout/);
  for (const l of w.lines) {
    assert.ok(!l.includes('@'), `ログにアドレス: ${l}`);
    assert.ok(!l.includes('質問です'), `ログに本文: ${l}`);
  }
});
