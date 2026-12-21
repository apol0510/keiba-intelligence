import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { FREE_HUB_H1, FREE_HUB_H1_SUB, FREE_HUB_FAQ, latestVenueCards, freeHubJsonLd } from './freePredictionHub.js';
import { jraDay, listJraPredictionDates } from './hubData.js';
import { normalizeReturnTo } from '../auth/returnTo.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf8');

describe('/free-prediction の見出しと中身（SEARCH_HUBS_2026_12 §6）', () => {
  test('見出しと FAQ が検索語（競馬AI予想・中央競馬・無料・コンピューター予想）を受ける', () => {
    assert.match(FREE_HUB_H1, /競馬AI予想/);
    assert.match(FREE_HUB_H1, /無料/);
    assert.match(FREE_HUB_H1_SUB, /中央競馬/);
    const qs = FREE_HUB_FAQ.map((f) => f.q).join('\n');
    assert.match(qs, /中央競馬のAI予想は無料/);
    assert.match(qs, /コンピューター予想/);
    const src = read('src/pages/free-prediction/index.astro');
    assert.equal((src.match(/<h1/g) || []).length, 1);
    assert.doesNotMatch(src, /XGBoost|LSTM/, '実体のない技術名を戻さない');
  });
  test('有料の説明は 1 か所だけ・「完全無料」と書かない（spec §10.6）', () => {
    const text = FREE_HUB_FAQ.map((f) => f.a).join('\n');
    assert.doesNotMatch(text, /完全無料/);
    assert.equal((text.match(/月額プレミアム/g) || []).length, 1);
  });
  test('最新の開催は印・AI指数・買い目を含まない（未登録の無料範囲だけ）', () => {
    const date = listJraPredictionDates(root).at(-1);
    const cards = latestVenueCards(jraDay(date, root), { category: 'jra' });
    assert.ok(cards.length > 0);
    for (const c of cards) {
      assert.ok(c.raceCount > 0);
      assert.match(c.hubHref, /^\/free-prediction\/[a-z]+$/);
      assert.match(c.main.href, new RegExp(`^/free-prediction/jra/${date}#race-\\d+-\\d+$`));
      assert.deepEqual(Object.keys(c.main).sort(), ['distance', 'headCount', 'horses', 'href', 'outlook', 'raceName', 'raceNumber', 'startTime']);
    }
    assert.deepEqual(latestVenueCards(null, { category: 'jra' }), []);
  });
  test('構造化データはパンくずと FAQ', () => {
    const types = freeHubJsonLd('https://keiba-intelligence.jp')['@graph'].map((g) => g['@type']);
    assert.deepEqual(types, ['BreadcrumbList', 'FAQPage']);
  });
  test('登録リンクの戻り先は許可リストにある', () => {
    assert.match(read('src/pages/free-prediction/index.astro'), /\/register\?next=\/free-prediction"/);
    assert.equal(normalizeReturnTo('/free-prediction'), '/free-prediction');
  });
});

describe('開催日ページの主見出しと AI指数ページへの入口', () => {
  test('RaceDayBoard の日付は h1・無料の見え方だけ（無料）を付ける', () => {
    const board = read('src/components/newspaper/RaceDayBoard.astro');
    assert.equal((board.match(/<h1/g) || []).length, 1);
    assert.match(board, /isPaidView \? 'AI予想' : 'AI予想（無料）'/);
  });
  test('トップ・開催日ページ・無料予想の入口から /ai-index へリンクする', () => {
    for (const p of ['src/pages/index.astro', 'src/components/VenueHubLinks.astro', 'src/pages/free-prediction/index.astro']) {
      assert.match(read(p), /href=\{AI_INDEX_PATH\}>競馬AI指数/, p);
    }
  });
});

describe('トップの title と主見出し（SEARCH_HUBS_2026_12 §7）', () => {
  const src = read('src/pages/index.astro');
  test('title が検索語（競馬AI予想・無料・中央競馬・南関東競馬）を受ける', () => {
    const title = src.match(/<BaseLayout\s+title="([^"]+)"/)?.[1] ?? '';
    for (const word of ['競馬AI予想', '無料', '中央競馬', '南関東競馬']) assert.ok(title.includes(word), word);
  });
  test('h1 は 1 つで、中央競馬・南関東競馬・AI予想を含む', () => {
    const h1s = src.match(/<h1[\s\S]*?<\/h1>/g) || [];
    assert.equal(h1s.length, 1);
    assert.match(h1s[0], /中央競馬・南関東競馬のAI予想/);
  });
});
