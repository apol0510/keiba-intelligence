/**
 * 購入ファネル計測と GA4 URL 浄化の test（docs/measurements/FUNNEL_2026_10.md）
 *
 * 🔴 固定すること:
 *   - GA4 へ email・token を送らない（page_location / page_referrer / イベント引数）
 *   - 送るイベント名・キーは固定の許可リストだけ
 *   - 各ファネル段のイベントが実際のページに配線されている（計測の欠落を再発させない）
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import vm from 'node:vm';
import { fileURLToPath } from 'node:url';

import {
  FUNNEL_EVENTS, sanitizeFunnelParams, trackFunnel, placementOf, isPricingHref, isRegisterHref, registerPlacementOf, plansViewPlacementOf, verifyResultOf, checkoutErrorResultOf,
  STANDARD_PARAM_OF, withStandardParams,
} from './funnelEvents.js';
import { sanitizeAnalyticsUrl, ga4BootstrapScript, renameReservedParams } from './pageLocation.js';

const ROOT = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '../../..');
const read = (p) => fs.readFileSync(path.join(ROOT, p), 'utf8');

const EMAIL = 'someone@example.com';
// 実在しない識別子（形だけのダミー。実行時に組み立てる）
const LINK_ID = ['probe', 'link', 'id', '42'].join('-');

// ---------------------------------------------------------------- URL 浄化

test('🔴 マジックリンクの token と email を page_location から落とす', () => {
  const href = `https://keiba-intelligence.jp/auth/verify?token=${LINK_ID}&email=${encodeURIComponent(EMAIL)}&intent=premium`;
  const out = sanitizeAnalyticsUrl(href);
  assert.equal(out, 'https://keiba-intelligence.jp/auth/verify');
  assert.ok(!out.includes(LINK_ID));
  assert.ok(!/example|%40|@/.test(out));
});

test('集客の分析に要るクエリ（utm・広告 ID・導線の固定値）は残す', () => {
  const out = sanitizeAnalyticsUrl('https://keiba-intelligence.jp/pricing?utm_source=x&utm_medium=social&gclid=abc&checkout=cancelled&foo=bar#top');
  assert.equal(out, 'https://keiba-intelligence.jp/pricing?utm_source=x&utm_medium=social&gclid=abc&checkout=cancelled');
});

test('🔴 許可キーでも email らしい値は落とす / 解釈できない URL は空', () => {
  assert.equal(sanitizeAnalyticsUrl(`https://keiba-intelligence.jp/?utm_source=${encodeURIComponent(EMAIL)}`), 'https://keiba-intelligence.jp/');
  assert.equal(sanitizeAnalyticsUrl(`https://keiba-intelligence.jp/?utm_source=${EMAIL}`), 'https://keiba-intelligence.jp/');
  assert.equal(sanitizeAnalyticsUrl(''), '');
  assert.equal(sanitizeAnalyticsUrl('not a url'), '');
  assert.equal(sanitizeAnalyticsUrl('javascript:alert(1)'), '');
  assert.equal(sanitizeAnalyticsUrl(undefined), '');
});

test('🔴 inline 埋め込み: 初期化スクリプトが page_view 前に浄化済み URL を set / config する', () => {
  const dataLayer = [];
  const sandbox = {
    window: {
      location: { href: `https://keiba-intelligence.jp/auth/verify?token=${LINK_ID}&email=${encodeURIComponent(EMAIL)}` },
    },
    document: { referrer: `https://keiba-intelligence.jp/auth/verify?token=${LINK_ID}&email=${encodeURIComponent(EMAIL)}` },
    URL,
    encodeURIComponent,
    Date,
  };
  sandbox.window.dataLayer = dataLayer;
  sandbox.dataLayer = dataLayer;
  vm.createContext(sandbox);
  vm.runInContext(ga4BootstrapScript('G-LRX40ZYJB6'), sandbox);

  const cmds = dataLayer.map((args) => Array.from(args));
  const set = cmds.find((c) => c[0] === 'set');
  const config = cmds.find((c) => c[0] === 'config');
  assert.ok(set && config, 'set と config の両方が積まれる');
  assert.equal(config[1], 'G-LRX40ZYJB6');
  assert.equal(set[1].page_location, 'https://keiba-intelligence.jp/auth/verify');
  assert.equal(set[1].page_referrer, 'https://keiba-intelligence.jp/auth/verify');
  assert.ok(cmds.findIndex((c) => c[0] === 'set') < cmds.findIndex((c) => c[0] === 'config'), 'set は config（page_view）より前');
  const dump = JSON.stringify(cmds);
  assert.ok(!dump.includes(LINK_ID) && !dump.includes('example.com'), 'dataLayer に token / email が無い');
  assert.equal(typeof sandbox.window.gtag, 'function', 'ページのスクリプトが window.gtag を使える');
});

test('🔴 GA4 が流入元として読む予約名（source 等）はイベントに載らない（TRAFFIC_GROWTH_2026_10 §5）', () => {
  assert.deepEqual(renameReservedParams({ source: 'login', result: 'ok' }), { ki_source: 'login', result: 'ok' });
  assert.equal(renameReservedParams(undefined), undefined);

  const dataLayer = [];
  const sandbox = { window: { location: { href: 'https://keiba-intelligence.jp/mypage' }, dataLayer }, document: { referrer: '' }, dataLayer, URL, encodeURIComponent, Date };
  vm.createContext(sandbox);
  vm.runInContext(ga4BootstrapScript('G-LRX40ZYJB6'), sandbox);
  const { gtag } = sandbox.window;
  const original = { source: 'billing' };
  gtag('event', 'ki_portal_open', original);
  gtag('event', 'ki_withdraw_open');
  trackFunnel(FUNNEL_EVENTS.LOGIN_VERIFY_RESULT, { result: 'ok', source: 'signup' }, sandbox.window);
  trackSignUp(sandbox.window);

  const events = dataLayer.filter((a) => a[0] === 'event');
  assert.ok(dataLayer.every((a) => Object.prototype.toString.call(a) === '[object Arguments]'), 'gtag.js は arguments だけを読む');
  // vm の別 realm の object なので JSON で比べる
  assert.deepEqual(JSON.parse(JSON.stringify(events.map((a) => Array.from(a)))), [
    ['event', 'ki_portal_open', { ki_source: 'billing' }],
    ['event', 'ki_withdraw_open'],
    ['event', 'ki_login_verify_result', { result: 'ok', ki_source: 'signup', method: 'ok', group_id: 'signup' }],
    ['event', 'sign_up', { method: 'email' }],
  ]);
  assert.deepEqual(original, { source: 'billing' }, '呼び出し側の object は変えない');
});

test('初期化スクリプトは不正な測定 ID を受け付けない', () => {
  assert.throws(() => ga4BootstrapScript("G-X'); alert(1); ('"));
});

test('🔴 BaseLayout は浄化済みの初期化だけを使う（素の gtag config を残さない）', () => {
  const src = read('src/layouts/BaseLayout.astro');
  assert.match(src, /set:html=\{ga4BootstrapScript\('G-LRX40ZYJB6'\)\}/);
  assert.equal(/gtag\(\s*'config'/.test(src), false, '素の gtag config が残っている');
  assert.match(src, /FUNNEL_EVENTS\.PRICING_LINK_CLICK/);
  assert.match(src, /FUNNEL_EVENTS\.REGISTER_LINK_CLICK/);
});

// ---------------------------------------------------------------- イベント

test('🔴 イベント引数は許可キー・英数字の列挙値だけ（email・長い値・未知キーは落とす）', () => {
  assert.deepEqual(
    sanitizeFunnelParams({ plan: 'premium', result: 'sent', email: EMAIL, token: LINK_ID, placement: EMAIL, intent: 'x'.repeat(41), resumed: 'no' }),
    { plan: 'premium', result: 'sent', resumed: 'no' },
  );
  assert.deepEqual(sanitizeFunnelParams(null), {});
  assert.deepEqual(sanitizeFunnelParams({ plan: 1 }), {});
});

test('🔴 return_to は分類名だけ送れる（パス・URL は形式外で落ちる。LOGIN_RETURN_TO_2026_10.md）', () => {
  assert.deepEqual(sanitizeFunnelParams({ result: 'ok', return_to: 'prediction' }), { result: 'ok', return_to: 'prediction' });
  assert.deepEqual(sanitizeFunnelParams({ return_to: '/prediction/jra' }), {});
  assert.deepEqual(sanitizeFunnelParams({ return_to: 'https://evil.example' }), {});
});

test('trackFunnel: 許可イベントだけ送る・gtag が無い / 例外でも導線を止めない', () => {
  const calls = [];
  const win = { gtag: (...a) => calls.push(a) };
  assert.equal(trackFunnel(FUNNEL_EVENTS.CHECKOUT_CLICK, { plan: 'premium', email: EMAIL }, win), true);
  assert.deepEqual(calls[0], ['event', 'ki_checkout_click', { plan: 'premium', content_type: 'premium' }]);
  assert.equal(trackFunnel('purchase', {}, win), false);
  assert.equal(trackFunnel('ki_unknown', {}, win), false);
  assert.equal(calls.length, 1);
  assert.equal(trackFunnel(FUNNEL_EVENTS.CHECKOUT_CLICK, {}, {}), false);
  assert.equal(trackFunnel(FUNNEL_EVENTS.CHECKOUT_CLICK, {}, undefined), false);
  assert.equal(trackFunnel(FUNNEL_EVENTS.CHECKOUT_CLICK, {}, { gtag: () => { throw new Error('x'); } }), false);
});

test('result / plan / intent は Data API で読める GA4 標準のキーにも同じ値で載る（custom dimension の登録が要らない）', () => {
  assert.deepEqual(STANDARD_PARAM_OF, { result: 'method', plan: 'content_type', intent: 'content_id', source: 'group_id', placement: 'content_id' });
  const calls = [];
  const win = { gtag: (...a) => calls.push(a) };
  trackFunnel(FUNNEL_EVENTS.LOGIN_VERIFY_RESULT, { result: 'expired', intent: 'purchase', source: 'login' }, win);
  trackFunnel(FUNNEL_EVENTS.CHECKOUT_ERROR, { plan: 'premium', result: 'network' }, win);
  trackFunnel(FUNNEL_EVENTS.CHECKOUT_CANCELLED, {}, win);
  trackFunnel(FUNNEL_EVENTS.PRICING_LINK_CLICK, { placement: 'race_table_bets' }, win);
  assert.deepEqual(calls.map((c) => c[2]), [
    { result: 'expired', intent: 'purchase', source: 'login', method: 'expired', content_id: 'purchase', group_id: 'login' },
    { plan: 'premium', result: 'network', method: 'network', content_type: 'premium' },
    {},
    { placement: 'race_table_bets', content_id: 'race_table_bets' },
  ]);
});

test('🔴 標準のキーへの写しにも email・token は載らない（落ちた値は写さない・標準キーを直接渡しても送らない）', () => {
  const calls = [];
  const win = { gtag: (...a) => calls.push(a) };
  trackFunnel(FUNNEL_EVENTS.SIGNUP_RESULT, { result: EMAIL, plan: EMAIL, intent: 'x'.repeat(41), method: EMAIL, content_id: LINK_ID }, win);
  assert.deepEqual(calls[0][2], {});
  assert.deepEqual(withStandardParams({}), {});
});

test('イベント名は既存契約どおり ki_ 接頭辞・GA4 の 40 文字制限内', () => {
  for (const n of Object.values(FUNNEL_EVENTS)) {
    assert.match(n, /^ki_[a-z_]+$/);
    assert.ok(n.length <= 40, n);
  }
});

test('isPricingHref: 同一サイトの /pricing だけ', () => {
  const o = 'https://keiba-intelligence.jp';
  assert.equal(isPricingHref('/pricing', o), true);
  assert.equal(isPricingHref('/pricing/', o), true);
  assert.equal(isPricingHref('/pricing?from=free#plans', o), true);
  assert.equal(isPricingHref('https://keiba-intelligence.jp/pricing', o), true);
  assert.equal(isPricingHref('https://other.example/pricing', o), false);
  assert.equal(isPricingHref('/pricing-old', o), false);
  assert.equal(isPricingHref('/free-prediction/', o), false);
  assert.equal(isPricingHref('', o), false);
  assert.equal(isPricingHref(null, o), false);
});

test('isRegisterHref: 同一サイトの /register だけ（フォームへの # 付きを含む）', () => {
  const o = 'https://keiba-intelligence.jp';
  assert.equal(isRegisterHref('/register', o), true);
  assert.equal(isRegisterHref('/register#registerForm', o), true);
  assert.equal(isRegisterHref('/register/?from=free', o), true);
  assert.equal(isRegisterHref('https://keiba-intelligence.jp/register', o), true);
  assert.equal(isRegisterHref('https://other.example/register', o), false);
  assert.equal(isRegisterHref('/register-old', o), false);
  assert.equal(isRegisterHref('/pricing', o), false);
  assert.equal(isRegisterHref('', o), false);
  assert.equal(isRegisterHref(undefined, o), false);
});

test('placementOf: 明示 → nav → footer → body', () => {
  const el = (map) => ({ closest: (sel) => map[sel] || null });
  const explicit = { getAttribute: () => 'free_lock' };
  assert.equal(placementOf(el({ '[data-ki-placement]': explicit })), 'free_lock');
  assert.equal(placementOf(el({ '[data-ki-placement]': { getAttribute: () => EMAIL }, 'nav, .main-nav': {} })), 'nav');
  assert.equal(placementOf(el({ footer: {} })), 'footer');
  assert.equal(placementOf(el({})), 'body');
  assert.equal(placementOf({}), 'body');
});

test('registerPlacementOf: 帯・ナビ・フッター・レース下の案内・AI チャット・data-cta を見分ける', () => {
  const el = (map) => ({ closest: (sel) => map[sel] || null });
  assert.equal(registerPlacementOf(el({ '[data-ki-placement]': { getAttribute: () => 'tier_ribbon_free' } })), 'tier_ribbon_free');
  assert.equal(registerPlacementOf(el({ 'nav, .main-nav': {} })), 'nav');
  assert.equal(registerPlacementOf(el({ footer: {} })), 'footer');
  assert.equal(registerPlacementOf(el({ '.rp-upsell-free': {} })), 'race_upsell');
  assert.equal(registerPlacementOf(el({ '#ai-chat-widget': {} })), 'ai_chat');
  assert.equal(registerPlacementOf(el({ '[data-cta]': { getAttribute: () => 'venue_hub_register' } })), 'venue_hub_register');
  // 🔴 data-cta に列挙値以外（email 等）が入っていても送らない
  assert.equal(registerPlacementOf(el({ '[data-cta]': { getAttribute: () => EMAIL } })), 'body');
  assert.equal(registerPlacementOf(el({})), 'body');
  assert.equal(registerPlacementOf({}), 'body');
});

test('verifyResultOf: 応答を列挙値にする（文言・token を使わない）', () => {
  assert.equal(verifyResultOf(200, true, undefined), 'ok');
  assert.equal(verifyResultOf(404, false, 'x'), 'not_found');
  assert.equal(verifyResultOf(403, false, 'Token already used'), 'used');
  assert.equal(verifyResultOf(403, false, 'Token expired'), 'expired');
  assert.equal(verifyResultOf(500, false, undefined), 'error');
});

test('申込ボタンへの届き方は hero / link / scroll の 3 つだけ（ヒーローの CTA を押した人を優先）', () => {
  assert.equal(plansViewPlacementOf({ heroClicked: true, hash: '' }), 'hero');
  assert.equal(plansViewPlacementOf({ heroClicked: true, hash: '#pr-plans' }), 'hero');
  assert.equal(plansViewPlacementOf({ heroClicked: false, hash: '#pr-plans' }), 'link');
  assert.equal(plansViewPlacementOf({ hash: '#other' }), 'scroll');
  assert.equal(plansViewPlacementOf(), 'scroll');
});

// ---------------------------------------------------------------- 配線（計測の欠落を再発させない）

const WIRING = {
  'src/pages/pricing.astro': ['PLANS_VIEW', 'PAID_SAMPLE_VIEW', 'CHECKOUT_CLICK', 'PURCHASE_AUTH_OPEN', 'PURCHASE_EMAIL_RESULT', 'CHECKOUT_REDIRECT', 'CHECKOUT_ERROR', 'CHECKOUT_CANCELLED', 'CHECKOUT_RETURN_BOX_VIEW'],
  'src/pages/register.astro': ['SIGNUP_RESULT', 'SIGNUP_RESEND_RESULT'],
  'src/pages/auth/verify.astro': ['LOGIN_VERIFY_RESULT', 'VERIFY_FALLBACK'],
  'src/pages/mypage.astro': ['CHECKOUT_RETURN', 'CHECKOUT_SYNCED'],
  'src/layouts/BaseLayout.astro': ['PRICING_LINK_CLICK', 'REGISTER_LINK_CLICK'],
  'src/pages/login.astro': ['LOGIN_LINK_RESULT'],
  'src/components/PremiumViewEvent.astro': ['PREMIUM_PREDICTION_VIEW'],
  'src/components/PaymentFailedNotice.astro': ['PAYMENT_FAILED_VIEW', 'PAYMENT_FAILED_UPDATE'],
};

test('🔴 各ファネル段のイベントがページに配線されている（全イベントを網羅）', () => {
  const wired = new Set();
  for (const [file, keys] of Object.entries(WIRING)) {
    const src = read(file);
    for (const k of keys) {
      assert.match(src, new RegExp(`trackFunnel\\(FUNNEL_EVENTS\\.${k}\\b`), `${file} に ${k} が無い`);
      wired.add(k);
    }
  }
  assert.deepEqual([...wired].sort(), Object.keys(FUNNEL_EVENTS).sort(), '配線されていないイベントがある');
});

test('🔴 ページの trackFunnel 呼び出しに email・token・セッション値を渡していない', () => {
  for (const file of Object.keys(WIRING)) {
    const src = read(file);
    const calls = src.match(/trackFunnel\([^;]*?\);/gs) || [];
    assert.ok(calls.length > 0, file);
    for (const c of calls) {
      // イベント名（例: PURCHASE_EMAIL_RESULT）は除いて、引数だけを見る
      const args = c.replace(/^trackFunnel\(FUNNEL_EVENTS\.[A-Z_]+/, '');
      assert.equal(/email|token|ent\.|session|customer|sub_|data\.url/i.test(args), false, `${file}: ${c}`);
    }
  }
});

// ---------------------------------------------------------------- GA4 標準のコンバージョン（2026-11-13）

import { trackSignUp, trackPurchase, STANDARD_CONVERSIONS } from './funnelEvents.js';

function fakeWin() {
  const sent = [];
  const mem = new Map();
  return {
    sent,
    gtag: (...a) => sent.push(a),
    localStorage: { getItem: (k) => mem.get(k) ?? null, setItem: (k, v) => mem.set(k, String(v)) },
  };
}

test('sign_up は method だけを 1 回だけ送る', () => {
  const w = fakeWin();
  assert.equal(trackSignUp(w), true);
  assert.equal(trackSignUp(w), false);
  assert.deepEqual(w.sent, [['event', 'sign_up', { method: 'email' }]]);
});

test('purchase は currency・value・plan だけを送り、同じ日に二重に数えない', () => {
  const w = fakeWin();
  assert.equal(trackPurchase({ planId: 'premium', priceYen: 3980 }, w), true);
  assert.equal(trackPurchase({ planId: 'premium', priceYen: 3980 }, w), false);
  assert.deepEqual(w.sent, [['event', 'purchase', { currency: 'JPY', value: 3980, plan: 'premium' }]]);
});

test('🔴 purchase は形式外のプラン・価格を送らない（記号入りの値が紛れても送らない）', () => {
  const w = fakeWin();
  assert.equal(trackPurchase({ planId: 'premium.annual', priceYen: 3980 }, w), false);
  assert.equal(trackPurchase({ planId: 'premium', priceYen: 0 }, w), false);
  assert.equal(trackPurchase(null, w), false);
  assert.equal(w.sent.length, 0);
});

test('gtag が無いときは何もしない（導線を止めない）', () => {
  assert.equal(trackSignUp({}), false);
  assert.equal(trackPurchase({ planId: 'premium', priceYen: 3980 }, {}), false);
  assert.deepEqual(Object.values(STANDARD_CONVERSIONS).sort(), ['purchase', 'sign_up']);
});

test('🔴 登録完了と購入完了が配線されている', () => {
  assert.match(read('src/pages/auth/verify.astro'), /=== 'signup'\) trackSignUp\(\)/);
  assert.match(read('src/pages/mypage.astro'), /trackPurchase\(\{ planId: PURCHASE_PLAN\.id, priceYen: PURCHASE_PLAN\.priceYen \}\)/);
});

// ---------------------------------------------------------------- Checkout を開けなかった理由（2026-11-18）

test('ki_checkout_error の result: 契約中の案内と本当の失敗を区別する（固定の列挙値だけ）', () => {
  assert.equal(checkoutErrorResultOf(409, 'already_subscribed'), 'already_subscribed');
  assert.equal(checkoutErrorResultOf(502, 'checkout_unavailable'), 'checkout_unavailable');
  assert.equal(checkoutErrorResultOf(503, 'billing_not_configured'), 'billing_not_configured');
  assert.equal(checkoutErrorResultOf(503, 'plan_not_configured'), 'plan_not_configured');
  assert.equal(checkoutErrorResultOf(400, 'unknown_plan'), 'unknown_plan');
  assert.equal(checkoutErrorResultOf(400, 'invalid_body'), 'invalid_request');
  assert.equal(checkoutErrorResultOf(0, undefined), 'network');
  assert.equal(checkoutErrorResultOf(200, undefined), 'no_url');
  assert.equal(checkoutErrorResultOf(500, undefined), 'error');
  // 🔴 未知のコード・文言・email は値にしない
  assert.equal(checkoutErrorResultOf(500, EMAIL), 'error');
  assert.equal(checkoutErrorResultOf(500, 'toString'), 'error');
  assert.equal(checkoutErrorResultOf(500, '__proto__'), 'error');
  for (const v of ['already_subscribed', 'checkout_unavailable', 'invalid_request', 'no_url', 'network', 'error']) {
    assert.deepEqual(sanitizeFunnelParams({ plan: 'premium', result: v }), { plan: 'premium', result: v });
  }
});

test('/pricing の ki_checkout_error は 2 か所とも result を付けて送る', () => {
  const src = read('src/pages/pricing.astro');
  const calls = src.match(/trackFunnel\(FUNNEL_EVENTS\.CHECKOUT_ERROR,[^)]*\)/g) || [];
  assert.equal(calls.length, 2);
  for (const c of calls) assert.match(c, /result: checkoutErrorResultOf\(/);
});
