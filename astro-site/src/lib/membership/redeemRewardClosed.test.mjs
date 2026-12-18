/**
 * redeemRewardClosed.test.mjs — 景品交換の受付終了（2026-12-10 MK 決定）
 *
 * 正本: docs/MEMBERSHIP_REWARDS.md §0.1
 *
 * 🔴 古いマイページ（キャッシュ）から `redeem-reward` へ申込が届いても、
 *    Airtable・Netlify Blobs へ一切書かずに 410 `gift_closed` を返すこと。
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(here, '..', '..', '..');
const FN_PATH = join(siteRoot, 'netlify', 'functions', 'redeem-reward.js');

const MESSAGE = '景品交換の受付は終了しました。ポイントは KEIBA OWNER のご購入代金にご利用いただけます。';

/** 申込の本文（旧マイページが送っていた形）。 */
const LEGACY_BODY = JSON.stringify({
  itemId: 'any-item',
  requestId: 'r-0123456789abcdef0123456789abcdef',
  shipping: { recipientName: 'x', postalCode: '1000001', address: 'x' },
});

describe('redeem-reward は受付終了（何も書かない）', () => {
  test('🔴 書込先（Airtable / Blobs / 交換処理 / 台帳）を import していない', () => {
    const src = readFileSync(FN_PATH, 'utf8');
    const imports = [...src.matchAll(/^import\s[^;]*?from\s+'([^']+)'/gm)].map((m) => m[1]);
    assert.deepEqual(imports.sort(), [
      '../../src/lib/http/siteOrigin.js',
      '../../src/lib/points/v2.js',
    ], `想定外の import: ${imports.join(', ')}`);
    for (const w of ['@netlify/blobs', 'airtable', 'membership/store', 'points/store', 'redeemHandler', 'rewardCatalog', 'fetch(']) {
      assert.equal(src.includes(w), false, `🔴 受付終了の Function に「${w}」がある`);
    }
  });

  test('POST は 410 gift_closed を返し、外部への通信を一切しない', async () => {
    const originalFetch = globalThis.fetch;
    let calls = 0;
    globalThis.fetch = async () => { calls += 1; throw new Error('network must not be used'); };
    try {
      const mod = await import(FN_PATH);
      const res = await mod.default(new Request('https://keiba-intelligence.jp/.netlify/functions/redeem-reward', {
        method: 'POST',
        headers: { 'content-type': 'application/json', cookie: 'ki_session=dummy', origin: 'https://keiba-intelligence.jp' },
        body: LEGACY_BODY,
      }));
      assert.equal(res.status, 410);
      const body = await res.json();
      assert.deepEqual(body, { error: 'gift_closed', message: MESSAGE });
      assert.equal(res.headers.get('cache-control'), 'no-store');
      assert.equal(calls, 0, '🔴 Airtable 等へ通信している');
    } finally {
      globalThis.fetch = originalFetch;
    }
  });

  test('ログインしていなくても同じ 410（交換の判定に進まない）', async () => {
    const { handle } = await import(FN_PATH);
    const r = await handle({ httpMethod: 'POST', headers: {}, body: LEGACY_BODY });
    assert.equal(r.statusCode, 410);
    assert.equal(JSON.parse(r.body).error, 'gift_closed');
  });

  test('OPTIONS は 200・GET は 405 のまま', async () => {
    const { handle } = await import(FN_PATH);
    assert.equal((await handle({ httpMethod: 'OPTIONS', headers: {} })).statusCode, 200);
    assert.equal((await handle({ httpMethod: 'GET', headers: {} })).statusCode, 405);
  });
});
