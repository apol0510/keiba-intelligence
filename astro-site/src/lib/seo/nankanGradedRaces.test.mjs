import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import test from 'node:test';
import {
  NANKAN_GRADED_RACES, NANKAN_GRADED_PATHS, findNankanGradedRace,
  nankanGradedRaceBySlug, upcomingNankanGradedRaces,
} from './nankanGradedRaces.js';
import { buildSitemapEntries } from './sitemap.js';

test('2027年2月までの南関重賞7レースを日程順で定義する', () => {
  assert.equal(NANKAN_GRADED_RACES.length, 7);
  assert.deepEqual(NANKAN_GRADED_RACES.map((r) => r.date), [
    '2027-01-07', '2027-01-20', '2027-01-21', '2027-01-27',
    '2027-02-03', '2027-02-10', '2027-02-17',
  ]);
  assert.deepEqual(NANKAN_GRADED_RACES.map((r) => r.distance), [1500, 1800, 1800, 2600, 2100, 1800, 1800]);
  assert.equal(new Set(NANKAN_GRADED_PATHS).size, 7);
});

test('未開催の次のレースだけを取得し、全ページを sitemap に載せる', () => {
  assert.deepEqual(upcomingNankanGradedRaces('2027-01-20T12:00:00+09:00').map((r) => r.name), [
    'ブルーバードカップ', '報知グランプリカップ', '金盃', '報知オールスターカップ', 'クイーン賞', '雲取賞',
  ]);
  const paths = new Set(buildSitemapEntries({}).map((e) => e.path));
  for (const path of NANKAN_GRADED_PATHS) assert.ok(paths.has(path), path);
});

test('南関の当日予想はレース名が一致したときだけ検出する', () => {
  const spec = nankanGradedRaceBySlug('new-year-cup');
  const race = { raceInfo: { raceNumber: 11, raceName: 'ニューイヤーカップ 重賞', distance: 1500 } };
  const day = { date: spec.date, venues: [{ venueName: spec.venue, data: { predictions: [race] } }] };
  assert.deepEqual(findNankanGradedRace(day, spec), { venueIndex: 0, race });
  assert.equal(findNankanGradedRace({ ...day, date: '2027-01-08' }, spec), null);
  assert.equal(findNankanGradedRace({ ...day, venues: [{ venueName: spec.venue, data: { predictions: [{ raceInfo: { raceName: '別のレース', distance: 1500 } }] } }] }, spec), null);
});


test('格付けと出走条件を公式の表記で持つ', () => {
  assert.deepEqual(NANKAN_GRADED_RACES.map((r) => `${r.grade} ${r.condition}`), [
    'SIII 3歳', 'JpnIII 3歳', 'SIII 4歳以上', 'SII 4歳以上', 'SIII 4歳以上', 'JpnIII 4歳以上牝馬', 'JpnIII 3歳',
  ]);
});

test('無料予想の入口と南関の開催日ページから、これからの南関重賞へリンクする', () => {
  const read = (p) => readFileSync(new URL(`../../${p}`, import.meta.url), 'utf8');
  assert.match(read('components/VenueHubLinks.astro'), /category === 'jra' \? upcomingGradedRaces\(new Date\(\)\) : upcomingNankanGradedRaces\(new Date\(\)\)/);
  assert.match(read('pages/free-prediction/index.astro'), /nankanGraded\.map\(\(r\) => <li><a href=\{r\.path\}/);
});
