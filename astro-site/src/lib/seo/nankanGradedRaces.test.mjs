import assert from 'node:assert/strict';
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

