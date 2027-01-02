import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { createRequire } from 'node:module';

const require = createRequire(import.meta.url);
const { TRANSACTIONAL_MAIL_SETTINGS } = require('./transactionalSettings.cjs');
const root = new URL('../../../', import.meta.url);
const read = (p) => readFileSync(new URL(p, root), 'utf8');

test('外すのは配信停止だけ（不達・迷惑メール報告の抑止は残す）', () => {
  assert.deepEqual(TRANSACTIONAL_MAIL_SETTINGS, { bypass_unsubscribe_management: { enable: true } });
});

test('ログインリンク: SendGrid のライブラリを通しても API の形で送られる', () => {
  const { Mail } = require('@sendgrid/helpers').classes;
  const json = new Mail({
    to: 'a@example.com', from: 'b@example.com', subject: 's', html: '<p>x</p>', mailSettings: TRANSACTIONAL_MAIL_SETTINGS,
  }).toJSON();
  assert.deepEqual(json.mail_settings, { bypass_unsubscribe_management: { enable: true } });
  assert.match(read('netlify/functions/send-magic-link.js'), /mailSettings: TRANSACTIONAL_MAIL_SETTINGS/);
});

for (const f of [
  'netlify/functions/register-free.js',
  'netlify/functions/contact-form.js',
  'netlify/functions/bank-transfer-application.js',
  'netlify/functions/send-payment-confirmation-auto.js',
  'src/lib/oneday/mail.js',
]) {
  test(`手続きメールに設定が付く: ${f}`, () => {
    assert.equal(read(f).match(/mail_settings: TRANSACTIONAL_MAIL_SETTINGS/g)?.length, 1);
  });
}

test('お知らせ・一斉配信は配信停止を守る', () => {
  for (const f of ['netlify/functions/send-broadcast.js', 'netlify/functions/create-broadcast.js']) {
    assert.doesNotMatch(read(f), /bypass_|TRANSACTIONAL_MAIL_SETTINGS/);
  }
});
