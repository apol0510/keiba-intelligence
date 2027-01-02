/**
 * venueHubs.test.mjs — 競馬場別 AI 予想の入口・有馬記念ページの契約（docs/measurements/SEARCH_HUBS_2026_12.md）
 *
 * 実行: node --test src/lib/seo/venueHubs.test.mjs（astro-site 直下）。`npm run build` の test:seo に組込み。
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  VENUE_HUBS, HUB_SLUGS, hubPath, hubByName, hubsForVenueNames, todayJst, HUB_CUTOVER_HOUR_JST, splitByToday, nankanDatesForSlug,
  raceDeepLink, dayPagePath, recentHitsForVenue, topHitWithin, hubTitle, hubDescription, hubFaq, hubJsonLd,
  HUB_CACHE_HEADERS, applyHubCacheHeaders,
} from './venueHubs.js';
import { ARIMA_KINEN, findArimaRace, extractArimaHistory, summarizeArimaHistory, isArimaEntryVisible } from './arimaKinen.js';
import { HUB_PATHS, STATS_VENUE_SLUGS, buildSitemapEntries, SITE_ORIGIN } from './sitemap.js';
import { NANKAN_VENUES } from '../course/courseStats.js';
import { normalizeReturnTo } from '../auth/returnTo.js';

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(here, '..', '..', '..');
const read = (p) => readFileSync(join(siteRoot, p), 'utf8');

describe('入口の一覧', () => {
  test('南関 4 場＋中央 10 場。slug は一意で、/stats と /course の slug に対応する', () => {
    assert.equal(VENUE_HUBS.length, 14);
    assert.equal(new Set(HUB_SLUGS).size, 14);
    assert.deepEqual(new Set(VENUE_HUBS.map((h) => h.statsSlug)), new Set(STATS_VENUE_SLUGS));
    assert.deepEqual(VENUE_HUBS.filter((h) => h.category === 'nankan').map((h) => h.slug), NANKAN_VENUES.map((v) => v.slug));
    assert.ok(!HUB_SLUGS.includes('nankan') && !HUB_SLUGS.includes('jra') && !HUB_SLUGS.includes('archive'), '既存の URL と衝突しない');
  });
  test('名前から引ける（「競馬場」付き・複数会場表記も）', () => {
    assert.equal(hubByName('川崎').slug, 'kawasaki');
    assert.equal(hubByName('中山競馬場').slug, 'nakayama');
    assert.deepEqual(hubsForVenueNames(['大井・船橋']).map((h) => h.slug), ['ooi', 'funabashi']);
    assert.deepEqual(hubsForVenueNames(['—', '', null]), []);
  });
});

describe('開催日の選び方', () => {
  test('今日以降の最も早い日が次の開催。無ければ直近の過去', () => {
    assert.deepEqual(splitByToday(['2026-12-06', '2026-12-05', '2026-11-30', 'bad'], '2026-12-05'), { upcoming: ['2026-12-05', '2026-12-06'], latestPast: '2026-11-30' });
    assert.deepEqual(splitByToday(['2026-11-27'], '2026-12-05'), { upcoming: [], latestPast: '2026-11-27' });
  });
  test('基準日は日本時間。中央は 17 時・南関は 21 時以降の build で翌日（夜の取込で翌日の予想へ切り替わる）', () => {
    assert.equal(todayJst(Date.parse('2026-12-04T15:00:00Z')), '2026-12-05'); // 既定は暦日（00:00 JST）
    assert.equal(todayJst(Date.parse('2026-12-04T14:59:00Z')), '2026-12-04');
    const n = HUB_CUTOVER_HOUR_JST.nankan;
    const j = HUB_CUTOVER_HOUR_JST.jra;
    assert.equal(todayJst(Date.parse('2026-12-04T11:59:00Z'), n), '2026-12-04'); // 20:59 JST
    assert.equal(todayJst(Date.parse('2026-12-04T12:00:00Z'), n), '2026-12-05'); // 21:00 JST
    assert.equal(todayJst(Date.parse('2026-12-05T07:55:00Z'), j), '2026-12-05'); // 土 16:55 JST（結果の取込）
    assert.equal(todayJst(Date.parse('2026-12-05T09:05:00Z'), j), '2026-12-06'); // 土 18:05 JST（翌日の予想の取込）
  });
  test('南関の予想ファイル名からその場の日付だけを取る', () => {
    const files = ['2026-12-04-ooi.json', '2026-11-27-kawasaki.json', '2026-11-26-kawasaki.json', '2026-11-27-kawasakix.json', 'x.json'];
    assert.deepEqual(nankanDatesForSlug(files, 'kawasaki'), ['2026-11-26', '2026-11-27']);
  });
  test('日付ページのレースへ直接開くリンク（RaceDayBoard の #race-<会場>-<R>）', () => {
    assert.equal(raceDeepLink('nankan', { date: '2026-12-04', venueSlug: 'ooi', raceNumber: 11 }), '/free-prediction/nankan/2026-12-04-ooi#race-0-11');
    assert.equal(raceDeepLink('jra', { date: '2026-12-06', venueIndex: 2, raceNumber: 1 }), '/free-prediction/jra/2026-12-06#race-2-1');
    assert.match(read('src/components/newspaper/RaceDayBoard.astro'), /#race-\(\\d\+\)-\(\\d\+\)/);
  });
});

describe('的中の出し方（的中だけ・分母や率は出さない）', () => {
  const archive = [
    { date: '2026-12-01', venue: '大井・船橋', races: [
      { raceNumber: 3, venue: '船橋', isHit: true, umatan: { combination: '1-2', payout: 900 }, result: { first: { name: 'A' }, second: { name: 'B' } } },
      { raceNumber: 4, venue: '大井', isHit: true, umatan: { combination: '3-4', payout: 5000 } },
    ] },
    { date: '2026-12-04', venue: '大井', races: [
      { raceNumber: 1, isHit: false, umatan: { combination: '9-7', payout: 6990 } },
      { raceNumber: 2, isHit: true, umatan: { combination: '5-6', payout: 1230 }, displayName: 'X賞' },
      { raceNumber: 5, isHit: true, umatan: { combination: '1-3', payout: 0 } },
    ] },
  ];
  test('不的中・配当なしは出さず、新しい順', () => {
    const hits = recentHitsForVenue(archive, '大井');
    assert.deepEqual(hits.map((h) => `${h.date}:${h.raceNumber}`), ['2026-12-04:2', '2026-12-01:4']);
    assert.equal(hits[0].raceName, 'X賞');
    assert.equal(hits[0].combination, '5→6');
    assert.deepEqual(recentHitsForVenue(archive, '船橋').map((h) => h.first), ['A']);
    assert.equal(recentHitsForVenue(archive, '大井', { limit: 1 }).length, 1);
  });
  test('直近の最高配当', () => {
    assert.equal(topHitWithin(archive, '大井', { today: '2026-12-05', days: 90 }).payout, 5000);
    assert.equal(topHitWithin(archive, '大井', { today: '2027-06-01', days: 30 }), null);
  });
  test('実データ: 的中の行に isHit=false が混ざらない', () => {
    const nankan = JSON.parse(read('src/data/archiveResults.json'));
    const missKeys = new Set();
    for (const d of nankan) for (const r of d.races || []) if (r.isHit !== true) missKeys.add(`${d.date}:${r.venue || d.venue}:${r.raceNumber}`);
    for (const h of VENUE_HUBS.filter((v) => v.category === 'nankan')) {
      for (const hit of recentHitsForVenue(nankan, h.name)) assert.ok(!missKeys.has(`${hit.date}:${h.name}:${hit.raceNumber}`));
    }
  });
});

describe('文面（無料と AI が主役・有料を前に出さない・spec §10.6）', () => {
  const hub = VENUE_HUBS.find((h) => h.slug === 'kawasaki');
  const hits = [{ date: '2026-12-01', raceNumber: 4, payout: 1230 }];
  const texts = [
    hubTitle(hub),
    hubDescription(hub, {}),
    hubDescription(hub, { featuredDateLabel: '12月5日(金)', raceCount: 12 }),
    ...hubFaq(hub, { featuredDateLabel: '12月5日(金)', raceCount: 12, hits }).flatMap((f) => [f.q, f.a]),
  ];
  test('title は場名・AI予想・無料・全レース', () => {
    assert.equal(hubTitle(hub), '川崎競馬 AI予想【無料】今日の全レース');
  });
  test('「有料」「完全無料」と書かず、的中率・回収率を書かない', () => {
    for (const t of texts) {
      assert.doesNotMatch(t, /有料|完全無料|全て無料|すべて無料/);
      assert.doesNotMatch(t, /的中率|回収率|収支/);
    }
  });
  test('プレミアムは FAQ の自然な一言だけ。description には出さない', () => {
    assert.doesNotMatch(hubDescription(hub, {}), /プレミアム|月額/);
    const all = hubFaq(hub, {}).map((f) => f.a).join('');
    assert.equal((all.match(/月額プレミアム/g) || []).length, 1);
  });
  test('JSON-LD はパンくずと FAQ。本番 origin', () => {
    const faq = hubFaq(hub, {});
    const ld = hubJsonLd(hub, faq, SITE_ORIGIN);
    assert.deepEqual(ld['@graph'].map((g) => g['@type']), ['BreadcrumbList', 'FAQPage']);
    assert.equal(ld['@graph'][0].itemListElement.at(-1).item, `${SITE_ORIGIN}/free-prediction/kawasaki`);
    assert.equal(ld['@graph'][1].mainEntity.length, faq.length);
    assert.throws(() => hubJsonLd(hub, faq));
  });
});

describe('有馬記念', () => {
  const day = (races, date = ARIMA_KINEN.date, venueName = '中山') => ({ date, venues: [{ venueName: '阪神', data: { predictions: [] } }, { venueName, data: { predictions: races } }] });
  test('レース名で見つける。名前が取れなければ中山 11R・2500m で認める。日付・会場が違えば null', () => {
    const named = { raceInfo: { raceNumber: 11, raceName: '有馬記念 ＧⅠ', distance: 2500 } };
    assert.deepEqual(findArimaRace(day([named])), { venueIndex: 1, race: named });
    const garbled = { raceInfo: { raceNumber: 11, raceName: '鬟ｦ', distance: 2500 } };
    assert.equal(findArimaRace(day([garbled])).race, garbled);
    assert.equal(findArimaRace(day([{ raceInfo: { raceNumber: 10, raceName: '', distance: 2500 } }])), null);
    assert.equal(findArimaRace(day([named], '2026-12-26')), null);
    assert.equal(findArimaRace(day([named], ARIMA_KINEN.date, '阪神')), null);
  });
  test('JRA 公式の成績行から勝ち馬（finish=1）と 2 着（括弧付き winnerName）を取り出す', () => {
    const run = (o) => ({ raceName: '有馬記念', venue: '中山', surface: '芝', distanceMeters: 2500, source: 'jra-official', ...o });
    const rows = extractArimaHistory([
      { horseName: 'W', run: run({ date: '2024-12-22', finish: '1', winnerName: '(S)', popularity: 5, time: '2:31.8' }) },
      { horseName: 'S', run: run({ date: '2024-12-22', finish: '2', winnerName: 'W' }) },
      { horseName: 'X', run: run({ date: '2023-12-24', finish: '3', winnerName: 'Y' }) },
      { horseName: 'Z', run: run({ date: '2022-12-25', finish: '1', winnerName: '(Q)', venue: '阪神' }) },
    ]);
    assert.equal(rows.length, 1, '勝ち馬の行が無い年・別のレースは載せない');
    assert.deepEqual([rows[0].winner, rows[0].second, rows[0].winnerPopularity], ['W', 'S', 5]);
  });
  test('commit 済みの過去データは JRA 公式由来で、年が一意・新しい順', () => {
    const data = JSON.parse(read('src/data/g1/arimaKinenHistory.json'));
    assert.equal(data.schema, 'ki.g1.arimaKinenHistory.v1');
    assert.ok(data.rows.length > 0);
    assert.equal(new Set(data.rows.map((r) => r.year)).size, data.rows.length);
    assert.deepEqual(data.rows.map((r) => r.year), [...data.rows.map((r) => r.year)].sort((a, b) => b - a));
    for (const r of data.rows) {
      assert.equal(r.source, 'jra-official');
      assert.match(r.date, /^\d{4}-12-\d{2}$/);
      assert.ok(r.winner && r.winnerPopularity >= 1);
    }
    const s = summarizeArimaHistory(data.rows);
    assert.equal(s.years, data.rows.length);
    assert.equal(s.popularity.reduce((a, p) => a + p.count, 0), data.rows.length);
  });
  test('開催日は日曜（2026-12-27）', () => {
    assert.equal(new Date(`${ARIMA_KINEN.date}T00:00:00Z`).getUTCDay(), 0);
  });
  test('サイト内入口は有馬記念の発走後に自動で非表示になる', () => {
    assert.equal(isArimaEntryVisible('2026-12-27T15:39:59+09:00'), true);
    assert.equal(isArimaEntryVisible('2026-12-27T15:40:00+09:00'), false);
    assert.equal(isArimaEntryVisible('2026-12-28T00:00:00+09:00'), false);
  });
});

describe('配信経路（Functions を増やさない・末尾スラッシュなしで 200）', () => {
  test('入口と有馬記念は SSR（rewrite 不要）で、応答を CDN の durable キャッシュに置く', () => {
    for (const p of ['src/pages/free-prediction/[venue].astro', 'src/pages/g1/arima-kinen.astro']) {
      const src = read(p);
      assert.match(src, /export const prerender = false;/, p);
      assert.match(src, /applyHubCacheHeaders\(Astro\.response\.headers\);/, p);
    }
    assert.match(HUB_CACHE_HEADERS['Netlify-CDN-Cache-Control'], /\bdurable\b/);
    assert.match(HUB_CACHE_HEADERS['Netlify-CDN-Cache-Control'], /s-maxage=\d+/);
    assert.match(HUB_CACHE_HEADERS['Netlify-Vary'], /cookie=ki_session/, 'ログイン中のナビを未ログインへ出さない');
    assert.doesNotMatch(HUB_CACHE_HEADERS['Cache-Control'], /s-maxage/, 'ブラウザには長く持たせない');
    const h = new Map();
    applyHubCacheHeaders({ set: (k, v) => h.set(k, v) });
    assert.equal(h.size, 3);
  });
  test('入口が読むデータは SSR Function に同梱される（予想は includeFiles・archive は fs の依存トレース）', () => {
    assert.match(read('astro.config.mjs'), /'\.\/src\/data\/predictions\/\*\*\/\*\.json',/);
    const hubData = read('src/lib/seo/hubData.js');
    assert.match(hubData, /'archiveResultsJra\.json' : 'archiveResults\.json'/);
    assert.doesNotMatch(read('src/pages/free-prediction/[venue].astro'), /from '\.\.\/\.\.\/data\/archiveResults/, 'archive を import して JS に重複させない');
  });
  test('netlify.toml は変えない（/free-prediction/nankan・jra の SSR を奪う rewrite を作らない）', () => {
    const toml = read('netlify.toml');
    for (const p of HUB_PATHS) assert.ok(!toml.includes(`from = "${p}"`), p);
    assert.doesNotMatch(toml, /from = "\/free-prediction\/:/);
  });
  test('sitemap に入口と有馬記念が載る', () => {
    const paths = new Set(buildSitemapEntries({}).map((e) => e.path));
    for (const p of HUB_PATHS) assert.ok(paths.has(p), p);
    assert.ok(HUB_PATHS.includes(ARIMA_KINEN.path));
    assert.equal(hubPath('ooi'), '/free-prediction/ooi');
  });
  test('入口のデータ読み込みは印・AI指数・買い目に触れない', () => {
    for (const p of ['src/lib/seo/hubData.js', 'src/pages/free-prediction/[venue].astro', 'src/pages/g1/arima-kinen.astro']) {
      const code = read(p).split('\n').filter((l) => !/^\s*(\*|\/\/|\/\*)/.test(l)).join('\n');
      assert.doesNotMatch(code, /bettingLines|\.pt\b|\brole\b|allowMarks:\s*true|assignFreeMarks/, p);
    }
  });
  test('開催日の無料予想から入口へリンクする', () => {
    for (const p of ['src/pages/free-prediction/nankan/[slug].astro', 'src/pages/free-prediction/jra/[date].astro', 'src/pages/free-prediction/nankan/index.astro', 'src/pages/free-prediction/jra/index.astro']) {
      assert.match(read(p), /<VenueHubLinks /, p);
    }
  });
  test('印の無料登録はレース一覧より上。登録後は印のある開催日ページへ戻り、ログイン中は印への入口を出す（§15）', () => {
    const src = read('src/pages/free-prediction/[venue].astro');
    const at = (x) => { assert.equal(src.split(x).length, 2, x); return src.indexOf(x); };
    assert.ok(at('data-cta="venue_hub_register_top"') < at('<ol class="races">'));
    assert.ok(at('{featured ? (') < at('data-cta="venue_hub_register_top"'), '予想の公開中だけ出す');
    assert.match(src, /data-auth-out>\s*<a class="btn primary" href=\{marksRegisterHref\} data-cta="venue_hub_register_top"/);
    assert.match(src, /data-auth-in hidden>\s*<a class="btn primary" href=\{featured\.dayHref\} data-cta="venue_hub_marks_member"/);
    assert.match(src, /\/register\?next=\$\{encodeURIComponent\(dayPagePath\(/);
    for (const c of ['jra', 'nankan']) {
      const day = dayPagePath(c, { date: '2027-01-02', venueSlug: 'kawasaki' });
      assert.equal(normalizeReturnTo(day), day, '戻り先の許可リストを通る');
    }
  });
  test('有馬記念入口はトップ・南関無料予想・料金ページに置き、登録後の戻り先を付ける', () => {
    for (const p of ['src/pages/index.astro', 'src/pages/free-prediction/nankan/index.astro', 'src/pages/pricing.astro']) {
      assert.match(read(p), /<SeasonalRaceEntry \/>/, p);
    }
    const arima = read('src/pages/g1/arima-kinen.astro');
    assert.match(arima, /href=\{`\/register\?next=\$\{encodeURIComponent\(A\.path\)\}`\}/);
  });
});
