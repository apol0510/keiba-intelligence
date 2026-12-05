// サポートチャットとお問い合わせ（MK 2026-12-02「お問い合わせ、チャットを充実」）の検査。
//   - 料金・特典は正本（plans.js・membershipView.js）から出ていて、廃止済みのプランを案内しない
//   - よくある質問は AI 無しで即答し、AI が使えないときもエラーではなく答えか候補を返す
//   - 担当者への送信（contact-form）はお客様の入力を HTML エスケープしてから送る
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import {
  INTENTS, QUICK_INTENTS, CONTACT_SELF_HELP, intentById, matchIntent, replyFor, fallbackReply, factsForPrompt, LINKS,
} from './supportKnowledge.js';
import { MONTHLY_PRICE_YEN, BANK_YEARLY_PRICE_YEN } from '../billing/plans.js';

const yen = (n) => `¥${n.toLocaleString('ja-JP')}`;
const all = () => INTENTS.flatMap((x) => x.answer).join('\n') + '\n' + factsForPrompt();

test('料金の答えは plans.js の金額（月額・年払い）を出す', () => {
  const r = replyFor(intentById('pricing'));
  assert.match(r.message, new RegExp(yen(MONTHLY_PRICE_YEN).replace('¥', '\\¥')));
  assert.match(r.message, new RegExp(yen(BANK_YEARLY_PRICE_YEN).replace('¥', '\\¥')));
  assert.ok(r.links.some((l) => l.href === '/pricing'));
});

test('廃止済みのプラン・支払方法を案内しない（買い切り・ライト・会場別の月払い・PayPay 銀行）', () => {
  const text = INTENTS.flatMap((x) => x.answer).join('\n');
  for (const bad of ['88,000', '66,000', '6,600', '12,000', 'PayPay', 'ライトプラン', '永久アクセス']) {
    assert.ok(!text.includes(bad), `答えに ${bad} がある`);
  }
  // AI へ渡す事実では「販売していない」と明示する（AI が古い知識で答えない）
  assert.match(factsForPrompt(), /上記以外のプラン（買い切り・ライト・会場別の月払いなど）は販売していない/);
});

test('🔒 実績の数値（的中率・回収率の %）を持たない（保護仕様の表示が正本）', () => {
  assert.ok(!/\d+(\.\d+)?%/.test(all()), '知識に % の数値がある');
});

test('よくある質問の判定（代表的な聞き方）', () => {
  const cases = {
    '料金プランを教えてください': 'pricing',
    'いくらですか': 'pricing',
    '無料会員でできることは？': 'free',
    'どうやって登録しますか？': 'signup',
    '今日の大井のおすすめは？': 'today',
    'ログインできません': 'login',
    'メールが届きません': 'mail',
    '解約したいです': 'cancel',
    '退会方法を教えて': 'cancel',
    '銀行振込はできますか': 'bank',
    'クレジットカードは使えますか': 'payment',
    'ポイントは何に使えますか': 'reward',
    'どうやって予想しているの？': 'howto',
    '返金できますか': 'refund',
    '担当者と話したい': 'human',
    '的中率はどのくらいですか？': 'record',
    '解約したらポイントはどうなりますか': 'cancel',
    'ログインのメールが来ない': 'login',
    '銀行振込で申し込めますか': 'bank',
  };
  for (const [q, id] of Object.entries(cases)) assert.equal(matchIntent(q)?.id, id, q);
  assert.equal(matchIntent('こんにちは'), null);
  assert.equal(matchIntent(''), null);
});

test('答えのリンクはサイト内のページ・次の質問の候補が付く', () => {
  for (const intent of INTENTS) {
    const r = replyFor(intent);
    assert.ok(r.message.length > 10, intent.id);
    for (const l of r.links) assert.match(l.href, /^\/[a-z]/, `${intent.id} ${l.href}`);
    for (const s of r.suggestions) assert.ok(intentById(matchIntent(s.question)?.id ?? '') || s.question, s.label);
  }
  const fb = fallbackReply();
  assert.equal(fb.handoff, true);
  assert.ok(fb.suggestions.length >= 4);
  for (const id of [...QUICK_INTENTS, ...CONTACT_SELF_HELP]) assert.ok(intentById(id), id);
});

test('リンク先のページが存在する', () => {
  const pages = new URL('../../pages/', import.meta.url);
  const exists = (href) => {
    const p = href.replace(/\/$/, '').replace(/^\//, '');
    for (const cand of [`${p}.astro`, `${p}/index.astro`]) {
      try { readFileSync(new URL(cand, pages)); return true; } catch { /* next */ }
    }
    return false;
  };
  for (const l of Object.values(LINKS)) assert.ok(exists(l.href), l.href);
});

test('お問い合わせの種別（チャットから送る値）はフォームの選択肢にある', () => {
  const contact = readFileSync(new URL('../../pages/contact.astro', import.meta.url), 'utf8');
  for (const c of new Set(INTENTS.map((x) => x.category))) assert.ok(contact.includes(`value="${c}"`), c);
});

// ---- Function: gemini-chat（AI 無しの経路） ----
const chat = await import('../../../netlify/functions/gemini-chat.js');
const call = async (body) => {
  const res = await chat.handler({ httpMethod: 'POST', body: JSON.stringify(body), headers: {} });
  return { status: res.statusCode, body: JSON.parse(res.body) };
};

test('チャット: よくある質問は AI 無しで即答（source=faq）', async () => {
  delete process.env.GEMINI_API_KEY;
  const r = await call({ message: '料金プランを教えてください' });
  assert.equal(r.status, 200);
  assert.equal(r.body.success, true);
  assert.equal(r.body.source, 'faq');
  assert.equal(r.body.intent, 'pricing');
  assert.ok(r.body.links.length > 0 && r.body.suggestions.length > 0);
});

test('チャット: ボタンの intent が優先される', async () => {
  const r = await call({ message: 'x', intent: 'cancel' });
  assert.equal(r.body.intent, 'cancel');
});

test('チャット: AI が使えないとき、エラー文ではなく候補と担当者への案内を返す', async () => {
  delete process.env.GEMINI_API_KEY;
  const r = await call({ message: 'こんにちは' });
  assert.equal(r.status, 200);
  assert.equal(r.body.success, true);
  assert.equal(r.body.source, 'fallback');
  assert.equal(r.body.handoff, true);
  assert.ok(!/error|Error|API|402/.test(JSON.stringify(r.body)));
});

test('チャット: 実績の質問は AI が使えないとき実績ページへ案内する', async () => {
  delete process.env.GEMINI_API_KEY;
  const r = await call({ message: '的中率はどのくらいですか？' });
  assert.equal(r.body.intent, 'record');
  assert.ok(r.body.links.some((l) => l.href.startsWith('/archive/')));
});

test('チャット: AI の障害（残高切れ等）の文言をお客様へ返さない', async () => {
  process.env.GEMINI_API_KEY = 'test-key-not-real';
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ error: { code: 402, message: 'Your prepayment credits are depleted.' } }), { status: 402 });
  const origError = console.error;
  console.error = () => {};
  try {
    const r = await call({ message: 'こんにちは' });
    assert.equal(r.status, 200);
    assert.equal(r.body.source, 'fallback');
    assert.ok(!/credits|depleted|402/.test(JSON.stringify(r.body)));
  } finally {
    globalThis.fetch = realFetch;
    console.error = origError;
    delete process.env.GEMINI_API_KEY;
  }
});

test('チャット: 話題の広い質問は AI が答える（AI が使えるとき）・ボタンからは即答', async () => {
  process.env.GEMINI_API_KEY = 'test-key-not-real';
  const realFetch = globalThis.fetch;
  globalThis.fetch = async () => new Response(JSON.stringify({ candidates: [{ content: { role: 'model', parts: [{ text: '初めての方には大井がおすすめです。' }] }, finishReason: 'STOP' }] }), { status: 200, headers: { 'Content-Type': 'application/json' } });
  try {
    const r = await call({ message: '大井と川崎はどちらが初心者向けですか' });
    assert.equal(r.body.source, 'ai');
    assert.match(r.body.message, /大井/);
    assert.ok(r.body.links.length > 0, '関連ページのボタンは付く');
    const b = await call({ message: '今日の予想はどこで見られますか？', intent: 'today' });
    assert.equal(b.body.source, 'faq');
    const f = await call({ message: '解約したいです' });
    assert.equal(f.body.source, 'faq', '手続きの質問は AI を待たずに即答');
  } finally {
    globalThis.fetch = realFetch;
    delete process.env.GEMINI_API_KEY;
  }
});

test('チャット: 空の質問・不正な JSON は 400', async () => {
  assert.equal((await call({ message: '  ' })).status, 400);
  const res = await chat.handler({ httpMethod: 'POST', body: '{', headers: {} });
  assert.equal(res.statusCode, 400);
});

// ---- Function: contact-form（担当者への送信） ----
const contact = await import('../../../netlify/functions/contact-form.js');

async function sendContact(body) {
  const sent = [];
  const realFetch = globalThis.fetch;
  process.env.SENDGRID_API_KEY = 'test-key-not-real';
  process.env.SENDGRID_FROM_EMAIL = 'support@example.test';
  process.env.ADMIN_EMAIL = 'admin@example.test';
  globalThis.fetch = async (url, init) => { sent.push(JSON.parse(init.body)); return new Response('', { status: 202 }); };
  const log = console.log;
  console.log = () => {};
  try {
    const res = await contact.handler({ httpMethod: 'POST', body: JSON.stringify(body), headers: { host: 'keiba-intelligence.jp', origin: 'https://keiba-intelligence.jp' } });
    return { status: res.statusCode, sent };
  } finally {
    globalThis.fetch = realFetch;
    console.log = log;
  }
}

test('お問い合わせ: 入力の HTML はエスケープして送る', async () => {
  const r = await sendContact({ name: '<b>山田</b>', email: 'user@example.test', category: 'その他', message: '<a href="https://evil.example">x</a>' });
  assert.equal(r.status, 200);
  assert.equal(r.sent.length, 3, '運営・お客様・ASE の控え');
  for (const mail of r.sent.slice(0, 2)) {
    const html = mail.content[0].value;
    assert.ok(!html.includes('<a href="https://evil.example">'), 'HTML がそのまま入っている');
    assert.ok(html.includes('&lt;a href=&quot;https://evil.example&quot;&gt;'));
    assert.ok(!html.includes('<b>山田</b>'));
  }
  // 控えはサポートへ返信できる
  assert.equal(r.sent[1].reply_to.email, 'support@example.test');
});

test('お問い合わせ: ASE の受け口へ控え（件名・JSON v1・text/plain・計測なし）を 1 通送る', async () => {
  const r = await sendContact({ name: '山田', email: 'user@example.test', category: 'その他', message: '<b>質問</b>です' });
  assert.equal(r.status, 200);
  const copy = r.sent[2];
  assert.equal(copy.personalizations[0].to[0].email, 'inquiry@reply.ai-membership-cloud.com');
  assert.equal(copy.personalizations[0].subject, '[ASE-INQUIRY] keiba-intelligence');
  assert.equal(copy.from.email, 'support@example.test', 'contact-form と同じ差出人');
  assert.equal(copy.content.length, 1);
  assert.equal(copy.content[0].type, 'text/plain');
  assert.deepEqual(copy.tracking_settings, { click_tracking: { enable: false }, open_tracking: { enable: false } });
  const j = JSON.parse(copy.content[0].value);
  assert.deepEqual({ ...j, at: undefined }, {
    v: 1, business: 'keiba-intelligence', email: 'user@example.test', name: '山田', topic: 'その他', message: '<b>質問</b>です', form: 'contact', at: undefined,
  });
  assert.ok(Number.isFinite(Date.parse(j.at)));
  const chat = await sendContact({ source: 'chat', email: 'user@example.test', category: 'アカウントについて', message: 'ログインできません' });
  assert.equal(JSON.parse(chat.sent[2].content[0].value).form, 'chat');
});

test('お問い合わせ: チャットからはお名前なしで送れる・形式の違うメールアドレスは 400', async () => {
  const ok = await sendContact({ source: 'chat', email: 'user@example.test', category: 'アカウントについて', message: 'ログインできません' });
  assert.equal(ok.status, 200);
  assert.match(ok.sent[0].personalizations[0].subject, /チャット/);
  assert.match(ok.sent[0].content[0].value, /サイト内チャット/);
  const bad = await sendContact({ source: 'chat', email: 'not-an-email', category: 'その他', message: 'x' });
  assert.equal(bad.status, 400);
  assert.equal(bad.sent.length, 0);
  const noName = await sendContact({ email: 'user@example.test', category: 'その他', message: 'x' });
  assert.equal(noName.status, 400, 'フォームからはお名前が必要（従来どおり）');
});
