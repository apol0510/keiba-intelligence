/**
 * firstSource.test.mjs — 最初の流入元は固定の列挙値だけ（URL・ホスト名・メールアドレスを持たない）
 * 正本: docs/measurements/CHECKOUT_ATTRIBUTION_2026_10.md §6
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import vm from 'node:vm';
import {
  FIRST_SOURCE_VALUES,
  FIRST_SOURCE_COOKIE,
  classifyFirstSource,
  readFirstSourceCookie,
  firstSourceMetadata,
  firstSourceCookie,
  firstSourceQuery,
  firstSourceBootstrapScript,
} from './firstSource.js';

const SITE = 'https://keiba-intelligence.jp';

test('列挙値は 6 つ（search / youtube / ai / referral / email / direct）', () => {
  assert.deepEqual([...FIRST_SOURCE_VALUES].sort(), ['ai', 'direct', 'email', 'referral', 'search', 'youtube']);
});

for (const [label, href, ref, expected] of [
  ['Google 検索', `${SITE}/free-prediction`, 'https://www.google.com/', 'search'],
  ['Google 検索（co.jp）', `${SITE}/`, 'https://www.google.co.jp/', 'search'],
  ['Yahoo! 検索', `${SITE}/`, 'https://search.yahoo.co.jp/', 'search'],
  ['Bing', `${SITE}/`, 'https://www.bing.com/', 'search'],
  ['広告クリック ID', `${SITE}/?gclid=abc`, '', 'search'],
  ['YouTube の概要欄', `${SITE}/free-prediction/nankan`, 'https://www.youtube.com/', 'youtube'],
  ['YouTube（utm）', `${SITE}/free-prediction/nankan?utm_source=youtube&utm_medium=video`, '', 'youtube'],
  ['ChatGPT（utm_source=chatgpt.com）', `${SITE}/?utm_source=chatgpt.com`, '', 'ai'],
  ['ChatGPT（参照元）', `${SITE}/`, 'https://chatgpt.com/', 'ai'],
  ['Perplexity', `${SITE}/`, 'https://www.perplexity.ai/', 'ai'],
  ['Gemini', `${SITE}/`, 'https://gemini.google.com/', 'ai'],
  ['メルマガ（utm_source=newsletter）', `${SITE}/pricing?utm_source=newsletter`, '', 'email'],
  ['ASE のメール', `${SITE}/pricing?utm_source=ase_support&utm_medium=email`, '', 'email'],
  ['Gmail の Web', `${SITE}/`, 'https://mail.google.com/', 'email'],
  ['X（utm）', `${SITE}/?utm_source=x&utm_medium=social`, '', 'referral'],
  ['他サイト', `${SITE}/`, 'https://apolon.keibanahibi.com/yosou', 'referral'],
  ['参照元なし', `${SITE}/`, '', 'direct'],
  ['マジックリンクの持ち越し', `${SITE}/auth/verify?token=t&src=signup&fs=youtube`, '', 'youtube'],
]) {
  test(`classifyFirstSource: ${label} → ${expected}`, () => {
    assert.equal(classifyFirstSource(href, ref), expected);
  });
}

for (const [label, href, ref] of [
  ['自サイト内の遷移', `${SITE}/pricing`, `${SITE}/`],
  ['www からの自サイト遷移', `${SITE}/pricing`, 'https://www.keiba-intelligence.jp/'],
  ['/auth/verify に fs なし（メールのリンクは最初の流入ではない）', `${SITE}/auth/verify?token=t&src=signup`, ''],
  ['fs が列挙値でない', `${SITE}/auth/verify?token=t&fs=evil`, ''],
  ['壊れた URL', 'not a url', ''],
  ['参照元が http(s) でない', `${SITE}/`, 'android-app://com.google.android.gm/'],
]) {
  test(`classifyFirstSource: ${label} → 決めない`, () => {
    assert.equal(classifyFirstSource(href, ref), '');
  });
}

test('🔴 classifyFirstSource の結果は常に列挙値か空文字（URL・ホスト名・メールを返さない）', () => {
  const hrefs = [`${SITE}/`, `${SITE}/?utm_source=a%40example.com`, `${SITE}/?utm_medium=${encodeURIComponent('x@example.com')}`, `${SITE}/?fs=a@example.com`];
  const refs = ['', 'https://evil.example/?email=a@example.com', 'https://a@example.com/', 'javascript:alert(1)'];
  for (const h of hrefs) for (const r of refs) {
    const v = classifyFirstSource(h, r);
    assert.ok(v === '' || FIRST_SOURCE_VALUES.includes(v), `${h} ${r} → ${v}`);
  }
});

test('readFirstSourceCookie: 列挙値だけ読む', () => {
  assert.equal(readFirstSourceCookie(`a=1; ${FIRST_SOURCE_COOKIE}=youtube; b=2`), 'youtube');
  assert.equal(readFirstSourceCookie(`${FIRST_SOURCE_COOKIE}=AI`), 'ai');
  for (const bad of [null, undefined, '', 'a=1', `${FIRST_SOURCE_COOKIE}=evil`, `${FIRST_SOURCE_COOKIE}=a%40example.com`, `x${FIRST_SOURCE_COOKIE}=search`]) {
    assert.equal(readFirstSourceCookie(bad), null, String(bad));
  }
});

test('firstSourceMetadata / firstSourceQuery: 列挙値以外は何も足さない', () => {
  for (const v of FIRST_SOURCE_VALUES) {
    assert.deepEqual(firstSourceMetadata(v), { ki_source: v });
    assert.equal(firstSourceQuery(v), `&fs=${v}`);
  }
  for (const bad of [null, undefined, '', 'evil', 'a@example.com', 1, {}]) {
    assert.deepEqual(firstSourceMetadata(bad), {});
    assert.equal(firstSourceQuery(bad), '');
  }
});

test('firstSourceCookie: 検証済みの列挙値だけを Cookie にする', () => {
  assert.match(firstSourceCookie('youtube'), /^ki_fsrc=youtube; Max-Age=\d+; Path=\/; SameSite=Lax; Secure$/);
  assert.match(firstSourceCookie('youtube', false), /^ki_fsrc=youtube; Max-Age=\d+; Path=\/; SameSite=Lax$/);
  for (const bad of [null, undefined, '', 'evil', 'a@example.com']) assert.equal(firstSourceCookie(bad), '');
});

/** inline スクリプトを最小の window で実行し、書いた Cookie を返す。 */
function runBootstrap({ href, referrer = '', cookie = '' }) {
  const jar = { value: cookie, writes: [] };
  const u = new URL(href);
  const document = {
    referrer,
    get cookie() { return jar.value; },
    set cookie(v) { jar.writes.push(v); },
  };
  vm.runInNewContext(firstSourceBootstrapScript(), { window: { location: { href } }, location: { protocol: u.protocol }, document, URL });
  return jar.writes;
}

test('inline: Cookie が無ければ列挙値を保存する（Secure・SameSite=Lax・Path=/）', () => {
  const writes = runBootstrap({ href: `${SITE}/free-prediction`, referrer: 'https://www.youtube.com/' });
  assert.equal(writes.length, 1);
  assert.match(writes[0], /^ki_fsrc=youtube; Max-Age=\d+; Path=\/; SameSite=Lax; Secure$/);
});

test('inline: 既に Cookie があれば上書きしない（最初の流入元を残す）', () => {
  assert.deepEqual(runBootstrap({ href: `${SITE}/?utm_source=newsletter`, cookie: 'ki_fsrc=search' }), []);
});

test('inline: 分類できなければ書かない・例外でページを止めない', () => {
  assert.deepEqual(runBootstrap({ href: `${SITE}/pricing`, referrer: `${SITE}/` }), []);
  assert.doesNotThrow(() => vm.runInNewContext(firstSourceBootstrapScript(), {}));
});

test('BaseLayout が inline スクリプトを読み込む', async () => {
  const { readFileSync } = await import('node:fs');
  const src = readFileSync(new URL('../../layouts/BaseLayout.astro', import.meta.url), 'utf8');
  assert.match(src, /set:html=\{firstSourceBootstrapScript\(\)\}/);
});
