/**
 * jraGradedRaces.test.mjs — 中央重賞の特設ページ（/free-prediction/jusho/<slug>）の契約（docs/measurements/SEARCH_HUBS_2026_12.md §10）
 *
 * 実行: node --test src/lib/seo/jraGradedRaces.test.mjs（astro-site 直下）。`npm run build` の test:seo に組込み。
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  JRA_GRADED_RACES, JRA_GRADED_PATHS, gradedRaceBySlug, upcomingGradedRaces, nextGradedRaces, findGradedRace,
  summarizeGradedHistory, gradedTrendLines, winnerNames,
} from './jraGradedRaces.js';
import { buildSitemapEntries, STATS_VENUE_SLUGS } from './sitemap.js';
import { hubBySlug } from './venueHubs.js';
import { normalizeReturnTo } from '../auth/returnTo.js';
import { parseJyusyoIndex, parseRaceResult, toHistoryRow } from '../../../scripts/lib/jraGradedHistoryParse.mjs';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf-8');
const PAGE = 'src/pages/free-prediction/jusho/[slug].astro';
const history = JSON.parse(read('src/data/graded/jraGradedHistory.json'));
const nakayama = gradedRaceBySlug('nakayama-kinpai');
const kyoto = gradedRaceBySlug('kyoto-kinpai');

describe('レースの一覧', () => {
  test('中山金杯・京都金杯は 2027-01-04（月）で、コースは JRA 公式どおり', () => {
    assert.deepEqual([nakayama.date, nakayama.venue, nakayama.surface, nakayama.distance], ['2027-01-04', '中山', '芝', 2000]);
    assert.deepEqual([kyoto.date, kyoto.venue, kyoto.surface, kyoto.distance], ['2027-01-04', '京都', '芝', 1600]);
    assert.equal(new Date(`${nakayama.date}T00:00:00Z`).getUTCDay(), 1);
  });
  test('slug が一意・開催日順・競馬場のページが実在し、登録後の戻り先に使えるパス', () => {
    assert.equal(new Set(JRA_GRADED_PATHS).size, JRA_GRADED_RACES.length);
    assert.deepEqual(JRA_GRADED_RACES.map((r) => r.date), JRA_GRADED_RACES.map((r) => r.date).sort());
    for (const r of JRA_GRADED_RACES) {
      assert.match(r.slug, /^[a-z]+(-[a-z]+)*$/);
      assert.equal(hubBySlug(r.venueSlug)?.name, r.venue, r.name);
      assert.ok(STATS_VENUE_SLUGS.includes(r.venueSlug), r.name);
      assert.equal(normalizeReturnTo(r.path), r.path);
    }
  });
  test('全ページが sitemap に載る', () => {
    const paths = new Set(buildSitemapEntries({}).map((e) => e.path));
    for (const p of JRA_GRADED_PATHS) assert.ok(paths.has(p), p);
  });
  test('入口は次の開催日の重賞だけを出し、発走後は次の重賞へ替わる', () => {
    const names = (t) => nextGradedRaces(new Date(t)).map((r) => r.name);
    assert.deepEqual(names('2026-12-29T00:00:00+09:00'), ['中山金杯', '京都金杯']);
    assert.deepEqual(names('2027-01-04T15:00:00+09:00'), ['中山金杯', '京都金杯']);
    assert.deepEqual(names('2027-01-04T16:00:00+09:00'), ['フェアリーS']);
    assert.deepEqual(names('2027-03-01T00:00:00+09:00'), []);
    assert.deepEqual(upcomingGradedRaces('invalid'), []);
  });
});

describe('当日の AI 予想の検出', () => {
  const day = (races, spec, venueName = spec.venue, date = spec.date) => ({ date, venues: [{ venueName: '小倉', data: { predictions: [] } }, { venueName, data: { predictions: races } }] });
  const race = (raceNumber, raceName, distance) => ({ raceInfo: { raceNumber, raceName, distance } });
  test('全角・格の表記が付いたレース名で見つける', () => {
    const fairy = gradedRaceBySlug('fairy-stakes');
    const r = race(11, 'フェアリーＳ ＧⅢ', 1600);
    assert.deepEqual(findGradedRace(day([r], fairy), fairy), { venueIndex: 1, race: r });
    const ajcc = gradedRaceBySlug('ajcc');
    for (const n of ['ＡＪＣＣ ＧⅡ', 'アメリカＪＣＣ', 'アメリカジョッキークラブＣ ＧⅡ']) {
      const x = race(11, n, 2200);
      assert.equal(findGradedRace(day([x], ajcc), ajcc)?.race, x, n);
    }
    const k = race(11, '日刊スポーツ賞中山金杯 ＧⅢ', 2000);
    assert.equal(findGradedRace(day([k], nakayama), nakayama).race, k);
  });
  test('名前が読めないときだけ同じ場・同じ距離の 11R で認め、別の名前のレース・日付・会場違いは出さない', () => {
    const garbled = race(11, '荳ｭ螻ｱ', 2000);
    assert.equal(findGradedRace(day([garbled], nakayama), nakayama)?.race, garbled);
    assert.equal(findGradedRace(day([race(11, '迎春Ｓ', 2000), race(11, 'ジュニアカップ', 2000)], nakayama), nakayama), null);
    assert.equal(findGradedRace(day([race(9, '', 2000)], nakayama), nakayama), null);
    const k = race(11, '中山金杯', 2000);
    assert.equal(findGradedRace(day([k], nakayama, '京都'), nakayama), null);
    assert.equal(findGradedRace(day([k], nakayama, '中山', '2027-01-05'), nakayama), null);
    assert.equal(findGradedRace(null, nakayama), null);
  });
});

describe('過去の結果（JRA 公式のレース成績データ）', () => {
  test('全レースに 1 年以上あり、年が一意・新しい順・今年より前・項目がすべて埋まっている', () => {
    assert.equal(history.schema, 'ki.jraGradedHistory.v1');
    assert.deepEqual(Object.keys(history.races), JRA_GRADED_RACES.map((r) => r.slug));
    for (const spec of JRA_GRADED_RACES) {
      const rows = history.races[spec.slug];
      assert.ok(rows.length > 0, spec.name);
      const years = rows.map((r) => r.year);
      assert.deepEqual(years, [...new Set(years)].sort((a, b) => b - a), spec.name);
      for (const r of rows) {
        assert.ok(r.date < spec.date && r.date.startsWith(String(r.year)));
        assert.ok(r.winners.every((w) => w.horse && w.popularity >= 1 && w.jockey && !/\s/.test(w.jockey)));
        assert.match(r.time, /^\d:\d{2}\.\d$/);
        assert.ok(r.entryCount >= 5 && r.entryCount <= 18 && r.distance >= 1000);
        assert.ok(r.second || r.winners.length > 1, `${spec.name} ${r.year}`);
      }
    }
  });
  test('金杯は過去 10 年そろい、競走成績データ（horseHistories）の勝ち馬と一致する値で固定', () => {
    for (const s of ['nakayama-kinpai', 'kyoto-kinpai']) assert.equal(history.races[s].length, 10);
    const [n] = history.races['nakayama-kinpai'];
    assert.deepEqual([n.date, winnerNames(n), n.winners[0].popularity, n.time, n.second, n.entryCount], ['2026-01-04', 'カラマティアノス', 7, '2:00.3', 'アンゴラブラック', 14]);
    const [k] = history.races['kyoto-kinpai'];
    assert.deepEqual([k.date, winnerNames(k), k.winners[0].popularity, k.time, k.second, k.entryCount], ['2026-01-04', 'ブエナオンダ', 4, '1:33.7', 'ファーヴェント', 18]);
  });
  test('傾向は数えた事実だけ: 人気の合計は勝ち馬の数・別のコースの年はタイムの比較に入れない', () => {
    for (const spec of JRA_GRADED_RACES) {
      const rows = history.races[spec.slug];
      const s = summarizeGradedHistory(rows, spec);
      assert.equal(s.popularity.reduce((a, p) => a + p.count, 0), rows.flatMap((r) => r.winners).length);
      assert.ok(s.favoriteWins <= s.favoriteTop3);
      assert.equal(gradedTrendLines(rows, spec).length > 0, rows.length >= 3, spec.name);
    }
    const lines = gradedTrendLines(history.races['kyoto-kinpai'], kyoto).join('');
    assert.match(lines, /今年と同じ京都芝1600mで行われた6回で最も速い勝ちタイムは2017年エアスピネルの1:32\.8/);
    assert.deepEqual(gradedTrendLines([], kyoto), []);
  });
  test('1 着同着の年は 2 頭とも勝ち馬として数える', () => {
    const row = { year: 2025, venue: '小倉', surface: '芝', distance: 2000, winners: [{ horse: 'A', popularity: 7 }, { horse: 'B', popularity: 3 }], time: '1:58.4', favoriteFinish: 6 };
    assert.equal(winnerNames(row), 'A・B');
    assert.deepEqual(summarizeGradedHistory([row], gradedRaceBySlug('kokura-himba-stakes')).popularity, [{ popularity: 3, count: 1 }, { popularity: 7, count: 1 }]);
  });
});

describe('JRA 公式ページの読み取り', () => {
  const horse = (place, name, pop) => `<tr><td class="place">${place}</td><td class="horse">\n${name}</td><td class="jockey">武　豊</td><td class="time">2:00.${place}</td><td class="pop">${pop}</td></tr>`;
  const page = (rows, cond = '良') => `<li class="turf"><span class="inner"><span class="cap">芝</span><span class="txt">${cond}</span></span></li><table>${rows}</table>`;
  const index = parseJyusyoIndex(`<table><tr><th>月日</th></tr><tr><td class="date">1月5日<span>木曜</span></td><td class="race"><span class="grade_icon g3">G&#8546;</span>中山金杯</td><td class="place">中山</td><td class="course"><span class="type">芝</span>2,000<span class="unit">メートル</span></td><td class="winner">A</td><td class="result"><a href="/datafile/seiseki/replay/2017/001.html">x</a></td></tr></table>`, 2017);
  test('一覧の 1 行', () => {
    assert.deepEqual(index, [{ year: 2017, date: '2017-01-05', name: '中山金杯', venue: '中山', surface: '芝', distance: 2000, winner: 'A', path: '/datafile/seiseki/replay/2017/001.html' }]);
  });
  test('成績ページ（2019 年以降の class 名・2018 年以前の 15 列）', () => {
    const rows = horse(1, 'A', 2) + horse(2, 'B', 1) + horse(3, 'C', 5) + horse('取消', 'D', '');
    const r = toHistoryRow(index[0], parseRaceResult(page(rows)));
    assert.deepEqual([r.winners, r.second, r.third, r.favoriteFinish, r.trackCondition, r.entryCount], [[{ horse: 'A', popularity: 2, jockey: '武豊' }], 'B', 'C', 2, '良', 3]);
    const old = (p, n, pop) => `<tr>${[`  ${p}`, '', '1', n, '牡4', '55.0', '', '\n戸崎圭太', `1:59.${p}`, '', '35.0', '480', '+2', '手塚', pop].map((c) => `<td class="x">${c}</td>`).join('')}</tr>`;
    const o = toHistoryRow(index[0], parseRaceResult(`<div>天候：晴　 　芝：稍重 </div><table>${old(1, 'A', 1)}${old(2, 'B', 2)}${old(3, 'C', 3)}</table>`));
    assert.deepEqual([o.winners[0], o.time, o.trackCondition, o.favoriteFinish], [{ horse: 'A', popularity: 1, jockey: '戸崎圭太' }, '1:59.1', '稍重', 1]);
  });
  test('読めない・一覧と勝ち馬が違うときは例外にする（推測で埋めない）', () => {
    const ok = horse(1, 'A', 2) + horse(2, 'B', 1) + horse(3, 'C', 5);
    assert.throws(() => toHistoryRow(index[0], parseRaceResult(page(ok.replace('A', 'Z')))), /勝ち馬/);
    assert.throws(() => toHistoryRow(index[0], parseRaceResult(page(ok, '？'))), /馬場状態/);
    assert.throws(() => toHistoryRow(index[0], parseRaceResult(page(horse(1, 'A', 1)))), /着が読めない/);
  });
});

describe('ページの配信・導線', () => {
  const src = read(PAGE);
  test('SSR ＋ CDN の durable キャッシュで、知らない slug は 404', () => {
    assert.match(src, /export const prerender = false;/);
    assert.match(src, /applyHubCacheHeaders\(Astro\.response\.headers\);/);
    assert.match(src, /if \(!R\) return new Response\(null, \{ status: 404 \}\);/);
  });
  test('印・AI指数・買い目・実績の数値に触れない', () => {
    const code = src.split('\n').filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
    assert.doesNotMatch(code, /bettingLines|\.pt\b|\brole\b|allowMarks:\s*true|assignFreeMarks/);
    assert.doesNotMatch(code, /的中率|回収率|収支/);
  });
  test('有馬記念・トップ・無料予想・中央の無料予想・競馬場別の入口からつなぐ', () => {
    for (const p of ['src/pages/g1/arima-kinen.astro', 'src/pages/index.astro', 'src/pages/free-prediction/index.astro', 'src/pages/free-prediction/jra/index.astro']) {
      assert.match(read(p), /<GradedRaceEntry cta="[a-z_]+" \/>/, p);
    }
    assert.match(read('src/components/VenueHubLinks.astro'), /upcomingGradedRaces\(new Date\(\)\)/);
    assert.match(read('src/pages/free-prediction/[venue].astro'), /gradedHere\.map/);
  });
});
