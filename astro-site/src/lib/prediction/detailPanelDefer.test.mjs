/**
 * 中央の無料予想（最新開催日）の詳細パネルの遅延読み込み（2026-12-05）。
 * 説明は detailPanelDefer.js。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import {
  DETAIL_PANEL_VIEWS, detailPanelSrc, detailPanelSlug, detailPanelVariant, detailRowId, isDeferredDetailPage,
} from './detailPanelDefer.js';

const RACE = { date: '2026-12-05', venue: '中京', raceNumber: 11 };
const FREE = { showMarks: true, showBetting: false };
const GUEST = { showMarks: false, showBetting: false };
const PAID = { showMarks: true, showBetting: true };
const read = (rel) => readFileSync(fileURLToPath(new URL(rel, import.meta.url)), 'utf8');

test('対象は最新開催日の中央無料予想だけ', () => {
  assert.equal(isDeferredDetailPage('/free-prediction/jra'), true);
  assert.equal(isDeferredDetailPage('/free-prediction/jra/'), true);
  for (const p of ['/free-prediction/jra/2026-12-05', '/free-prediction/nankan', '/prediction/jra', '/free-prediction/jra/archive', '']) {
    assert.equal(isDeferredDetailPage(p), false, p);
  }
});

test('有料の見え方（実数の AI指数）は静的フラグメントにしない', () => {
  assert.equal(detailPanelVariant(PAID), null);
  assert.equal(detailPanelVariant(null), null);
  assert.equal(detailPanelVariant(GUEST), 'g');
  assert.equal(detailPanelVariant(FREE), 'm');
  assert.equal(detailPanelSrc({ pathname: '/free-prediction/jra', search: '', view: PAID, raceInfo: RACE }), null);
  for (const v of Object.values(DETAIL_PANEL_VIEWS)) assert.equal(v.showBetting, false);
});

test('slug は小文字・日付・場コード・レース番号・種類', () => {
  assert.equal(detailPanelSlug(RACE, 'm'), '2026-12-05-chu-r11-m');
  assert.equal(detailPanelSlug(RACE, 'g'), '2026-12-05-chu-r11-g');
  assert.equal(detailPanelSlug({ ...RACE, venue: '不明' }, 'g'), null);
  assert.equal(detailPanelSlug({ ...RACE, date: '12/5' }, 'g'), null);
  assert.equal(detailPanelSlug({ ...RACE, raceNumber: '11' }, 'g'), null);
  assert.equal(detailPanelSlug(RACE, 'x'), null);
});

test('取得先 URL と ?full=1（従来どおり SSR）', () => {
  assert.equal(
    detailPanelSrc({ pathname: '/free-prediction/jra', search: '', view: GUEST, raceInfo: RACE }),
    '/free-prediction/jra/detail/panel/2026-12-05-chu-r11-g/',
  );
  assert.equal(detailPanelSrc({ pathname: '/free-prediction/jra', search: '?full=1', view: GUEST, raceInfo: RACE }), null);
  assert.equal(detailPanelSrc({ pathname: '/free-prediction/jra/2026-12-05', search: '', view: GUEST, raceInfo: RACE }), null);
});

test('詳細行の id は RaceNewspaper の raceKey と RaceEntryTable の rowId と同じ作り方', () => {
  assert.equal(detailRowId(RACE, 7, 3), 'r中京11-h7');
  assert.equal(detailRowId(RACE, undefined, 3), 'r中京11-h3');
  assert.match(read('../../components/newspaper/RaceNewspaper.astro'), /raceKey=\{`r\$\{raceInfo\?\.venue \?\? ''\}\$\{raceInfo\?\.raceNumber \?\? ''\}`\}/);
  assert.match(read('../../components/newspaper/RaceEntryTable.astro'), /const rowId = `\$\{raceKey\}-h\$\{r\.number \?\? i\}`;/);
});

test('HorseDetailPanel が view で見るのは showMarks・showBetting だけ（g / m の 2 種で足りる）', () => {
  const src = read('../../components/newspaper/HorseDetailPanel.astro');
  const used = new Set([...src.matchAll(/view\?\.([a-zA-Z]+)/g)].map((m) => m[1]));
  assert.deepEqual([...used].sort(), ['showBetting', 'showMarks']);
});

test('フラグメントは RaceDayBoard / RaceNewspaper と同じ関数で HorseDetailPanel の入力を作る', () => {
  const page = read('../../pages/free-prediction/jra/detail/panel/[slug].astro');
  assert.match(page, /export const prerender = true;/);
  assert.match(page, /verifiedRaceDay\(loadJraRaceDay\(process\.cwd\(\)\)\)/);
  assert.match(page, /racesResolverFor\('jra'\)/);
  assert.match(page, /featuresResolverForRace\(race, venue\.featureScores\)/);
  assert.match(page, /allowMarks: false, resolveRaces, resolveFeatures/);
  assert.match(page, /normalizePastRaces\(resolveRaces\(horse\)\)/);
  assert.match(page, /sortByHorseNumber\(allHorses\)/);
  const board = read('../../components/newspaper/RaceDayBoard.astro');
  assert.match(board, /resolveFeatures=\{featuresResolverForRace\(e\.race, v\.venue\.featureScores\)\}/);
  assert.match(board, /const \{ day, dropped \} = verifiedRaceDay\(rawDay\);/);
  const paper = read('../../components/newspaper/RaceNewspaper.astro');
  assert.match(paper, /allowMarks: showBetting/);
  assert.match(paper, /const pastOf = \(h: any\) => normalizePastRaces\(resolveRaces \? resolveRaces\(h\) : h\?\.recentRaces\);/);
  assert.match(paper, /const orderedHorses = sortByHorseNumber\(allHorses\);/);
});
