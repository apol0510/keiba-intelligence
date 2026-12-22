import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { isBlockedSender } from './blockedSenders.js';

const at = (local, domain) => `${local}@${domain}`;

test('受信拒否のドメインは、アドレスの大小文字・空白・別の差出人名でも拒否する', () => {
  assert.equal(isBlockedSender(at(' Sales', 'RAZ-PAY.com ')), true);
  assert.equal(isBlockedSender(at('someone', 'prodivant.co')), true);
});

test('ほかのお客様は拒否しない', () => {
  assert.equal(isBlockedSender(at('user', 'gmail.com')), false);
  assert.equal(isBlockedSender(''), false);
  assert.equal(isBlockedSender('no-at-mark'), false);
});

test('お問い合わせフォームは、受信拒否の差出人にメールも控えも出さず 200 を返す（判定はメール送信より前）', () => {
  const src = readFileSync(new URL('../../../netlify/functions/contact-form.js', import.meta.url), 'utf8');
  const guard = src.indexOf('isBlockedSender(email)');
  assert.ok(guard > 0, '判定がある');
  assert.ok(guard < src.indexOf('sendgrid.com'), 'SendGrid の送信より前');
  assert.ok(guard < src.indexOf('sendAseInquiryCopy('), 'ASE への控えより前');
});
