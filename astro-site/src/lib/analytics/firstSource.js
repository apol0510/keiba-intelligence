/**
 * firstSource.js — 最初の流入元（集客経路）を固定の列挙値で持ち越し、Checkout の metadata `ki_source` に記録する
 *
 * 正本: docs/measurements/CHECKOUT_ATTRIBUTION_2026_10.md §6
 *
 * 背景（2026-12-16・AI SALES ENGINE ase-20261216-359db675）:
 *   28 日の購入 3 件のうち 2 件、決済画面 6 件のうち 3 件の流入元が分からなかった。
 *   登録 → メールのリンク → 購入の途中で最初の流入元が途切れるため、
 *   検索・YouTube・AI 検索・メールのどれが契約を生んだかを Stripe 側で数えられなかった。
 *
 * 仕組み:
 *   1. 最初の訪問で、URL の utm_* / 広告クリック ID と document.referrer から列挙値を決め、
 *      同じブラウザの 1st party Cookie `ki_fsrc` に保存する（最初の値を上書きしない）。
 *   2. 登録・ログインのマジックリンクに `&fs=<列挙値>` を付け、別のブラウザ（メールアプリ内など）で
 *      開いても `/auth/verify` で同じ値を Cookie に入れ直す。
 *   3. stripe-create-checkout が Cookie を読み、`ki_entry` と並べて `ki_source` を metadata に足す。
 *
 * 🔴 値は固定の列挙値だけ（search | youtube | ai | referral | email | direct）。分類できなければ **付けない**。
 *    メールアドレス・URL・参照元のホスト名・自由文は Cookie にも metadata にも入れない。
 * 🔴 計測専用。決済・権限・価格の判定には使わない。読めなくても Checkout・登録は止めない。
 * 🔴 `classifyFirstSource` は BaseLayout の inline スクリプトへ **関数の文字列のまま** 埋め込む。
 *    外側の変数・import を参照しないこと（参照すると inline 側で ReferenceError になる）。
 */

export const FIRST_SOURCE = Object.freeze({
  SEARCH: 'search',
  YOUTUBE: 'youtube',
  AI: 'ai',
  REFERRAL: 'referral',
  EMAIL: 'email',
  DIRECT: 'direct',
});

export const FIRST_SOURCE_VALUES = Object.freeze(Object.values(FIRST_SOURCE));

/** 同じブラウザに持つ Cookie の名前（値は列挙値だけ）。 */
export const FIRST_SOURCE_COOKIE = 'ki_fsrc';

/** マジックリンクで持ち越すクエリ名（`src=signup` とは別）。 */
export const FIRST_SOURCE_PARAM = 'fs';

/** Cookie の保存期間（180 日）。 */
export const FIRST_SOURCE_MAX_AGE_SEC = 180 * 24 * 60 * 60;

/**
 * 着地した URL と参照元から、最初の流入元を決める。決められなければ空文字。
 *
 * 優先順: 自サイトの `fs`（マジックリンクの持ち越し）→ utm_* → 広告クリック ID → 参照元のホスト → 参照元なし（direct）。
 * 自サイトからの遷移（同じホストの referrer）は「最初の訪問」ではないので決めない。
 * `/auth/verify` に `fs` なしで来たときも決めない（メールのリンクは最初の流入ではない）。
 *
 * @param {string} href 着地した URL
 * @param {string} referrer document.referrer
 * @returns {string} 列挙値 または ''
 */
export function classifyFirstSource(href, referrer) {
  var values = { search: 1, youtube: 1, ai: 1, referral: 1, email: 1, direct: 1 };
  var u;
  try { u = new URL(href); } catch (e) { return ''; }
  var q = u.searchParams;
  var carried = (q.get('fs') || '').toLowerCase();
  if (values[carried] === 1) return carried;
  if (u.pathname.indexOf('/auth/') === 0) return '';

  var aiHosts = /(^|\.)(chatgpt\.com|openai\.com|perplexity\.ai|gemini\.google\.com|bard\.google\.com|copilot\.microsoft\.com|claude\.ai|you\.com|phind\.com|felo\.ai|genspark\.ai|grok\.com|deepseek\.com|meta\.ai|poe\.com)$/;
  var searchHosts = /(^|\.)(google\.[a-z.]+|bing\.com|yahoo\.co\.jp|yahoo\.com|duckduckgo\.com|ecosia\.org|baidu\.com|naver\.com|yandex\.[a-z.]+|search\.brave\.com|startpage\.com|search\.goo\.ne\.jp|search\.biglobe\.ne\.jp|search\.nifty\.com|search\.auone\.jp|websearch\.rakuten\.co\.jp)$/;
  var youtubeHosts = /(^|\.)(youtube\.com|youtu\.be|youtube-nocookie\.com)$/;
  var mailHosts = /(^|\.)(mail\.google\.com|mail\.yahoo\.co\.jp|mail\.yahoo\.com|outlook\.live\.com|outlook\.office\.com|outlook\.office365\.com|mail\.goo\.ne\.jp|webmail\.[a-z.]+)$/;

  var source = (q.get('utm_source') || '').toLowerCase();
  var medium = (q.get('utm_medium') || '').toLowerCase();
  if (source || medium) {
    if (/mail|newsletter|^ase/.test(source) || /mail|newsletter/.test(medium)) return 'email';
    if (/youtube|^yt$/.test(source)) return 'youtube';
    if (/chatgpt|openai|perplexity|gemini|copilot|claude/.test(source) || medium === 'ai') return 'ai';
    if (/^(cpc|ppc|paidsearch|paid_search|organic)$/.test(medium) || /^(google|bing|yahoo)$/.test(source)) return 'search';
    return 'referral';
  }
  if (q.get('gclid') || q.get('gbraid') || q.get('wbraid') || q.get('msclkid') || q.get('yclid')) return 'search';

  if (!referrer) return 'direct';
  var r;
  try { r = new URL(referrer); } catch (e) { return ''; }
  if (r.protocol !== 'http:' && r.protocol !== 'https:') return '';
  var host = r.hostname.toLowerCase();
  if (host.replace(/^www\./, '') === u.hostname.toLowerCase().replace(/^www\./, '')) return '';
  if (aiHosts.test(host)) return 'ai';
  if (youtubeHosts.test(host)) return 'youtube';
  if (mailHosts.test(host)) return 'email';
  if (searchHosts.test(host)) return 'search';
  return 'referral';
}

/**
 * Cookie ヘッダーから列挙値を読む。無い・列挙値でなければ null。
 * @param {string|null|undefined} cookieHeader
 * @returns {string|null}
 */
export function readFirstSourceCookie(cookieHeader) {
  if (typeof cookieHeader !== 'string' || cookieHeader === '') return null;
  for (const part of cookieHeader.split(';')) {
    const i = part.indexOf('=');
    if (i < 0) continue;
    if (part.slice(0, i).trim() !== FIRST_SOURCE_COOKIE) continue;
    const v = part.slice(i + 1).trim().toLowerCase();
    return FIRST_SOURCE_VALUES.includes(v) ? v : null;
  }
  return null;
}

/**
 * Checkout の metadata に足すもの。列挙値以外は何も足さない。
 * @param {unknown} v
 * @returns {{ki_source?: string}}
 */
export function firstSourceMetadata(v) {
  return typeof v === 'string' && FIRST_SOURCE_VALUES.includes(v) ? { ki_source: v } : {};
}

/**
 * 検証済みの流入元を Cookie に保存する Set-Cookie 値。列挙値以外は空文字。
 * @param {unknown} v
 * @param {boolean} secure
 * @returns {string}
 */
export function firstSourceCookie(v, secure = true) {
  const metadata = firstSourceMetadata(v);
  if (!metadata.ki_source) return '';
  return `${FIRST_SOURCE_COOKIE}=${metadata.ki_source}; Max-Age=${FIRST_SOURCE_MAX_AGE_SEC}; Path=/; SameSite=Lax${secure ? '; Secure' : ''}`;
}

/**
 * マジックリンクの末尾に付けるクエリ（`&fs=<列挙値>`）。列挙値でなければ空文字。
 * @param {unknown} v
 * @returns {string}
 */
export function firstSourceQuery(v) {
  return typeof v === 'string' && FIRST_SOURCE_VALUES.includes(v) ? `&${FIRST_SOURCE_PARAM}=${v}` : '';
}

/**
 * BaseLayout の inline スクリプト本体。Cookie が無いときだけ分類して保存する（最初の値を上書きしない）。
 * 例外はすべて握りつぶす（ページ表示と GA4 を止めない）。
 */
export function firstSourceBootstrapScript() {
  return [
    '(function(){try{',
    '  if (/(?:^|;\\s*)' + FIRST_SOURCE_COOKIE + '=/.test(document.cookie)) return;',
    '  var kiClassify = ' + classifyFirstSource.toString() + ';',
    '  var v = kiClassify(window.location.href, document.referrer || "");',
    '  if (!v) return;',
    '  document.cookie = "' + FIRST_SOURCE_COOKIE + '=" + v + "; Max-Age=' + FIRST_SOURCE_MAX_AGE_SEC +
      '; Path=/; SameSite=Lax" + (location.protocol === "https:" ? "; Secure" : "");',
    '}catch(e){}})();',
  ].join('\n');
}
