/**
 * tokyoDaishoten.test.mjs — 東京大賞典の特設ページ（/g1/tokyo-daishoten）の契約（docs/measurements/SEARCH_HUBS_2026_12.md §8）
 *
 * 実行: node --test src/lib/seo/tokyoDaishoten.test.mjs（astro-site 直下）。`npm run build` の test:seo に組込み。
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  TOKYO_DAISHOTEN, tokyoDaishotenDaySlug, findTokyoDaishotenRace, extractTokyoDaishotenHistory, summarizeTokyoDaishotenHistory,
} from './tokyoDaishoten.js';
import { TOKYO_DAISHOTEN as SEASONAL_TOKYO_DAISHOTEN, nearestVisibleSeasonalRace } from './seasonalRaces.js';
import { HUB_PATHS, buildSitemapEntries } from './sitemap.js';
import { normalizeReturnTo } from '../auth/returnTo.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf-8');
const PAGE = 'src/pages/g1/tokyo-daishoten.astro';

describe('東京大賞典の事実', () => {
  test('2026-12-29（火）大井ダート2000m・恒久 URL /g1/tokyo-daishoten', () => {
    assert.equal(TOKYO_DAISHOTEN.path, '/g1/tokyo-daishoten');
    assert.equal(TOKYO_DAISHOTEN.date, '2026-12-29');
    assert.equal(new Date(`${TOKYO_DAISHOTEN.date}T00:00:00Z`).getUTCDay(), 2);
    assert.deepEqual([TOKYO_DAISHOTEN.venue, TOKYO_DAISHOTEN.surface, TOKYO_DAISHOTEN.distance], ['大井', 'ダート', 2000]);
    assert.equal(tokyoDaishotenDaySlug(), '2026-12-29-ooi');
  });
  test('サイト内の季節の入口は特設ページへ向かう（定義は 1 か所）', () => {
    assert.equal(SEASONAL_TOKYO_DAISHOTEN, TOKYO_DAISHOTEN);
    assert.equal(nearestVisibleSeasonalRace(new Date('2026-12-28T12:00:00+09:00')).path, '/g1/tokyo-daishoten');
  });
});

describe('当日の AI 予想の検出', () => {
  const day = (races, date = TOKYO_DAISHOTEN.date, venueName = '大井') => ({ date, venues: [{ venueName, data: { predictions: races } }] });
  test('レース名で見つける。距離だけでは推測しない。日付・会場が違えば null', () => {
    const named = { raceInfo: { raceNumber: 10, raceName: '第72回東京大賞典(GI)', distance: 2000 } };
    const other2000 = { raceInfo: { raceNumber: 9, raceName: '一般', distance: 2000 } };
    assert.deepEqual(findTokyoDaishotenRace(day([other2000, named])), { venueIndex: 0, race: named });
    assert.equal(findTokyoDaishotenRace(day([other2000])), null);
    assert.equal(findTokyoDaishotenRace(day([named], '2026-12-28')), null);
    assert.equal(findTokyoDaishotenRace(day([named], TOKYO_DAISHOTEN.date, '川崎')), null);
    assert.equal(findTokyoDaishotenRace(null), null);
  });
});

describe('過去の結果（JRA 公式の成績行から機械的に作る）', () => {
  const run = (o) => ({ raceName: '東京大賞典', venue: '大井', surface: 'ダ', distanceMeters: 2000, source: 'jra-official', trackCondition: '良', entryCount: 14, ...o });
  test('勝ち馬の行があれば人気・騎手・タイムと 2 着（括弧付き winnerName）を使う', () => {
    const rows = extractTokyoDaishotenHistory([
      { horseName: 'W', run: run({ date: '2023-12-29', finish: '1', winnerName: '(S)', popularity: 2, jockey: 'J', time: '2:05.0' }) },
      { horseName: 'S', run: run({ date: '2023-12-29', finish: '2', winnerName: 'W' }) },
      { horseName: 'W', run: run({ date: '2023-12-29', finish: '1', winnerName: '(S)', popularity: 2, jockey: 'J', time: '2:05.0' }) },
    ]);
    assert.equal(rows.length, 1);
    assert.deepEqual([rows[0].winner, rows[0].second, rows[0].winnerPopularity, rows[0].jockey, rows[0].time, rows[0].entryCount], ['W', 'S', 2, 'J', '2:05.0', 14]);
  });
  test('勝ち馬の行が無ければ他の馬の winnerName で勝ち馬だけ（人気・騎手・タイムは推測しない）', () => {
    const rows = extractTokyoDaishotenHistory([
      { horseName: 'A', run: run({ date: '2024-12-29', finish: '3', winnerName: 'W', popularity: 1, jockey: 'JA', time: '2:06.0' }) },
      { horseName: 'B', run: run({ date: '2024-12-29', finish: '2', winnerName: 'W' }) },
    ]);
    assert.deepEqual([rows[0].winner, rows[0].second, rows[0].winnerPopularity, rows[0].jockey, rows[0].time], ['W', 'B', null, null, null]);
  });
  test('勝ち馬の名前が揃わない年・別のレース（場・距離・馬場が違う）は載せない', () => {
    const rows = extractTokyoDaishotenHistory([
      { horseName: 'A', run: run({ date: '2021-12-29', finish: '3', winnerName: 'W1' }) },
      { horseName: 'B', run: run({ date: '2021-12-29', finish: '4', winnerName: 'W2' }) },
      { horseName: 'C', run: run({ date: '2020-12-29', finish: '3', winnerName: 'W', venue: '川崎' }) },
      { horseName: 'D', run: run({ date: '2019-12-29', finish: '3', winnerName: 'W', distanceMeters: 1600 }) },
      { horseName: 'E', run: run({ date: '2018-12-29', finish: '3', winnerName: 'W', raceName: '東京シンデレラマイル' }) },
    ]);
    assert.deepEqual(rows, []);
  });
  test('2 年以上勝った馬を数える', () => {
    const s = summarizeTokyoDaishotenHistory([
      { year: 2023, winner: 'U' }, { year: 2022, winner: 'U' }, { year: 2020, winner: 'O' },
    ]);
    assert.deepEqual(s.repeatWinners, [{ winner: 'U', years: [2022, 2023] }]);
    assert.deepEqual([s.years, s.from, s.to], [3, 2020, 2023]);
  });
  test('commit 済みの過去データは JRA 公式由来で、年が一意・新しい順・12/29', () => {
    const data = JSON.parse(read('src/data/g1/tokyoDaishotenHistory.json'));
    assert.equal(data.schema, 'ki.g1.tokyoDaishotenHistory.v1');
    assert.ok(data.rows.length > 0);
    assert.equal(new Set(data.rows.map((r) => r.year)).size, data.rows.length);
    assert.deepEqual(data.rows.map((r) => r.year), [...data.rows.map((r) => r.year)].sort((a, b) => b - a));
    for (const r of data.rows) {
      assert.equal(r.source, 'jra-official');
      assert.match(r.date, /^\d{4}-12-29$/);
      assert.ok(r.winner);
    }
  });
});

describe('ページの配信・導線', () => {
  test('SSR ＋ CDN の durable キャッシュ（有馬記念と同じ）で、Functions の rewrite を足さない', () => {
    const src = read(PAGE);
    assert.match(src, /export const prerender = false;/);
    assert.match(src, /applyHubCacheHeaders\(Astro\.response\.headers\);/);
    assert.ok(!read('netlify.toml').includes(`from = "${TOKYO_DAISHOTEN.path}"`));
  });
  test('sitemap に載る', () => {
    assert.ok(HUB_PATHS.includes(TOKYO_DAISHOTEN.path));
    assert.ok(buildSitemapEntries({}).some((e) => e.path === TOKYO_DAISHOTEN.path));
  });
  test('印・AI指数・買い目・実績の数値に触れない', () => {
    const code = read(PAGE).split('\n').filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
    assert.doesNotMatch(code, /bettingLines|\.pt\b|\brole\b|allowMarks:\s*true|assignFreeMarks/);
    assert.doesNotMatch(code, /的中率|回収率|収支/);
  });
  test('登録ボタンは重賞ページ共通の部品（公開前・公開後で文を替える）で、戻り先は許可リストに入るパス', () => {
    const src = read(PAGE);
    assert.match(src, /<GradedMarksRegister name=\{T\.name\} date=\{T\.date\} category="nankan"/);
    assert.match(src, /\/register\?next=\$\{encodeURIComponent\(registerNext\)\}/);
    assert.equal(normalizeReturnTo('/free-prediction/nankan/2026-12-29-ooi'), '/free-prediction/nankan/2026-12-29-ooi');
    assert.equal(normalizeReturnTo('/free-prediction/ooi'), '/free-prediction/ooi');
  });
  test('有馬記念・大井の入口・/course・南関の開催日ページからリンクする', () => {
    for (const p of ['src/pages/g1/arima-kinen.astro', 'src/pages/free-prediction/[venue].astro', 'src/pages/course/index.astro', 'src/components/VenueHubLinks.astro']) {
      assert.match(read(p), /href=\{TOKYO_DAISHOTEN\.path\}/, p);
    }
  });
});
