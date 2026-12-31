/** 検索結果に出る文（searchSnippet.js・SEARCH_HUBS_2026_12.md §14）。 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import { latestHit, hitSentence, dayLabel, topDescription, nankanTitle, nankanDescription } from './searchSnippet.js';

const read = (p) => readFileSync(new URL(`../../../${p}`, import.meta.url), 'utf-8');
const day = (date, venueName, n) => ({ date, venues: [{ venueName, data: { predictions: Array.from({ length: n }, (_, i) => ({ raceInfo: { raceNumber: i + 1 } })) } }] });
const race = (isHit, payout) => ({ isHit, umatan: { payout } });
const nankan = day('2027-01-01', '川崎', 12);
const jra = day('2026-12-27', '中山', 12);

describe('最新の的中', () => {
  test('最新の開催日の的中したレースだけを数え、払戻の最高額を取る', () => {
    const hit = latestHit([
      { date: '2026-12-30', venue: '大井', races: [race(true, 9999)] },
      { date: '2026-12-31', venue: '大井', races: [race(true, 2400), race(false, 88888), race(true, 610)] },
    ]);
    assert.deepEqual(hit, { date: '2026-12-31', venue: '大井', count: 2, maxPayout: 2400 });
    assert.equal(hitSentence(hit), '12月31日(木) 大井は馬単2,400円など2レース的中。');
  });
  test('的中が無い日・データが無いときは何も書かない', () => {
    assert.equal(latestHit([{ date: '2026-12-31', venue: '大井', races: [race(false, 100)] }]), null);
    assert.equal(latestHit([]), null);
    assert.equal(hitSentence(null), '');
  });
  test('1 レースだけの的中と、払戻が小さい日', () => {
    assert.equal(hitSentence({ date: '2026-12-31', venue: '大井', count: 1, maxPayout: 5000 }), '12月31日(木) 大井は馬単5,000円を的中。');
    assert.equal(hitSentence({ date: '2026-12-31', venue: '大井', count: 3, maxPayout: 610 }), '12月31日(木) 大井は3レース的中。');
  });
});

describe('title と description', () => {
  const hit = { date: '2026-12-31', venue: '大井', count: 8, maxPayout: 2400 };
  test('南関の無料予想の title は 南関東競馬・AI予想・無料・日付・場名 を持つ', () => {
    assert.equal(nankanTitle(nankan), '南関東競馬 AI予想【無料】1月1日(金) 川崎 全12レース');
    assert.match(nankanTitle(null), /^南関東競馬 AI予想【無料】/);
  });
  test('トップは南関・中央のうち新しい開催と新しい的中を使う', () => {
    const text = topDescription({ days: [nankan, jra], hits: [hit, { date: '2026-12-27', venue: '中山', count: 9, maxPayout: 6530 }] });
    assert.match(text, /南関東競馬と中央競馬（JRA）/);
    assert.match(text, /1月1日\(金\) 川崎 全12レース/);
    assert.match(text, /12月31日\(木\) 大井は馬単2,400円など8レース的中。/);
    assert.doesNotMatch(text, /中山/);
  });
  test('データが無くても文が壊れない・率と分母を書かない・無料が先で月額は 1 回だけ', () => {
    assert.equal(dayLabel(null), '');
    for (const t of [topDescription(), nankanDescription(null, null), topDescription({ days: [nankan], hits: [hit] }), nankanDescription(nankan, hit)]) {
      assert.doesNotMatch(t, /undefined|null|NaN|%|％|的中率|回収率|レース中/);
      assert.equal((t.match(/月額プレミアム/g) || []).length, 1);
      assert.ok(t.indexOf('無料公開中') < t.indexOf('月額プレミアム'));
    }
  });
  test('トップと南関の無料予想がこの文を使い、トップから南関の無料予想へ検索語でリンクする', () => {
    const top = read('src/pages/index.astro');
    assert.match(top, /description=\{description\}/);
    assert.match(top, /topDescription\(/);
    assert.match(top, /href="\/free-prediction\/nankan"[^>]*>南関東競馬のAI予想（無料）<\/a>/);
    const page = read('src/pages/free-prediction/nankan/index.astro');
    assert.match(page, /const title = nankanTitle\(day\);/);
    assert.match(page, /const description = nankanDescription\(day, /);
  });
});
