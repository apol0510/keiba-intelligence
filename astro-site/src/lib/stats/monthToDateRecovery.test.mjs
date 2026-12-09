/**
 * monthToDateRecovery.test.mjs — 月間累積回収率（MK 2026-12-09「KI も AK と同じにする」）
 *
 * 正本: docs/decisions.md「2026-12-09 — 日別・最新の開催日の回収率を月間累積回収率にする（MK 指示・AK と同じ仕様）」
 *
 * - 日別に出す回収率 = 月初からその開催日までの払戻合計 ÷ 投資合計 × 100（月が変わると積み上げ直す）
 * - 最新の開催日の値 = 実績の月ページ上部の「月間回収率」と同じ値（実データの全月で確かめる）
 * - 表示ページ（実績の月ページ 2 つ・results の月 / 日ページ・トップ）が同じ helper を使い、その日だけの回収率を出さない
 */

import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';
import { monthToDateSums, monthToDateRate, latestEntry } from './monthToDateRecovery.js';

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(here, '..', '..', '..');
const read = (rel) => readFileSync(join(siteRoot, rel), 'utf8');
const nankan = JSON.parse(read('src/data/archiveResults.json'));
const jra = JSON.parse(read('src/data/archiveResultsJra.json'));

/** 実績の月ページ上部と同じ式（南関: Number(toFixed(1))・中央: toFixed(1)）。 */
function monthTop(archive, ym, category) {
  const days = archive.filter((e) => e.date.slice(0, 7) === ym);
  const bet = days.reduce((s, e) => s + (Number(e.betAmount) || 0), 0);
  const pay = days.reduce((s, e) => s + (Number(e.totalPayout) || 0), 0);
  const r = (pay / bet) * 100;
  return category === 'jra' ? r.toFixed(1) : Number(r.toFixed(1));
}

describe('月間累積回収率', () => {
  test('月初からその日までの合計で計算し、後の日・前月を含めない（単純平均ではない）', () => {
    const entries = [
      { date: '2026-11-30', betAmount: 1000, totalPayout: 9000 },
      { date: '2026-12-01', betAmount: 1000, totalPayout: 3000 },
      { date: '2026-12-02', betAmount: 3000, totalPayout: 1000 },
      { date: '2026-12-03', betAmount: 1000, totalPayout: 5000 },
    ];
    assert.equal(monthToDateRate(entries, '2026-12-01'), 300);
    // (3000 + 1000) / (1000 + 3000) = 100%（日別の単純平均 (300 + 33.3) / 2 ではない）
    assert.equal(monthToDateRate(entries, '2026-12-02'), 100);
    assert.equal(monthToDateRate(entries, '2026-12-03'), 180);
    assert.deepEqual(monthToDateSums(entries, '2026-12-02'), { betAmount: 4000, totalPayout: 4000, days: 2 });
    // 並び順に依存しない
    assert.equal(monthToDateRate([...entries].reverse(), '2026-12-02'), 100);
  });

  test('算出できないときは null（日付不正・該当なし・投資 0）', () => {
    assert.equal(monthToDateRate([], '2026-12-01'), null);
    assert.equal(monthToDateRate([{ date: '2026-12-01', betAmount: 0, totalPayout: 0 }], '2026-12-01'), null);
    assert.equal(monthToDateRate([{ date: '2026-12-01', betAmount: 100, totalPayout: 100 }], '2026/12/01'), null);
    assert.equal(monthToDateRate(null, '2026-12-01'), null);
    assert.equal(latestEntry([]), null);
  });

  for (const [category, archive] of [['nankan', nankan], ['jra', jra]]) {
    test(`${category}: 各月の最新の開催日の値 = その月の月間回収率（実データの全月）`, () => {
      const months = [...new Set(archive.map((e) => e.date.slice(0, 7)))];
      assert.ok(months.length > 0);
      for (const ym of months) {
        const last = archive.filter((e) => e.date.slice(0, 7) === ym).map((e) => e.date).sort().at(-1);
        const raw = monthToDateRate(archive, last);
        if (raw == null) continue;
        const shown = category === 'jra' ? raw.toFixed(1) : Number(raw.toFixed(1));
        assert.equal(shown, monthTop(archive, ym, category), `${category} ${ym}`);
      }
    });
  }

  test('latestEntry は日付の最大を返す', () => {
    assert.equal(latestEntry(nankan).date, nankan.map((e) => e.date).sort().at(-1));
    assert.equal(latestEntry(jra).date, jra.map((e) => e.date).sort().at(-1));
  });
});

describe('表示ページの配線', () => {
  const pages = {
    nankanMonth: 'src/pages/archive/nankan/[year]/[month]/index.astro',
    jraMonth: 'src/pages/archive/jra/[year]/[month]/index.astro',
    resultsMonth: 'src/pages/results/[year]/[month]/index.astro',
    resultsDay: 'src/pages/results/[year]/[month]/[day].astro',
    top: 'src/pages/index.astro',
  };

  test('全ページが monthToDateRate を使い「月間累積回収率」と表示する', () => {
    for (const [key, rel] of Object.entries(pages)) {
      const src = read(rel);
      assert.match(src, /from '[./]+lib\/stats\/monthToDateRecovery\.js'/, `${key}: import`);
      assert.match(src, /monthToDateRate\(/, `${key}: monthToDateRate`);
      assert.match(src, /月間累積回収率/, `${key}: 見出し`);
    }
  });

  test('日別カード・日別の一覧・日ページに、その日だけの回収率（dayData/entry.returnRate）と日別の配当を出さない', () => {
    for (const key of ['nankanMonth', 'jraMonth']) {
      const src = read(pages[key]);
      assert.doesNotMatch(src, /dayData\.returnRate/, `${key}: 日別の回収率`);
      assert.doesNotMatch(src, /配当 ¥\{/, `${key}: 日別の配当`);
    }
    const month = read(pages.resultsMonth);
    assert.doesNotMatch(month, /entry\.returnRate/, 'results 月: 日別の回収率');
    assert.doesNotMatch(month, /entry\.totalPayout\.toLocaleString/, 'results 月: 日別の配当');
    assert.doesNotMatch(read(pages.resultsDay), /entry\.returnRate/, 'results 日: その日の回収率');
  });

  test('トップ: 南関と中央の最新の開催日を出し、丸めは実績の月ページ上部と同じ', () => {
    const src = read(pages.top);
    assert.match(src, /latestShowcase\(archiveNankan, 'nankan'\)/);
    assert.match(src, /latestShowcase\(archiveJra, 'jra'\)/);
    assert.match(src, /category === 'jra' \? raw\.toFixed\(1\) : Number\(raw\.toFixed\(1\)\)/);
    assert.match(src, /filter\(\(race\) => race\.isHit\)/, '的中レースだけ');
  });
});
