/**
 * gradedMarks.test.mjs — 重賞ページと登録画面の「印の公開の案内」「重賞・メインの的中」（docs/measurements/SEARCH_HUBS_2026_12.md §11）
 *
 * 実行: node --test src/lib/seo/gradedMarks.test.mjs（astro-site 直下）。`npm run build` の test:seo に組込み。
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { gradedMarksPhase, marksOpenLabel, recentGradedHits } from './gradedMarks.js';
import { gradedRaceByReturnPath, publishedGradedRace, registerRaceContext } from './gradedRaceData.js';
import { JRA_GRADED_RACES } from './jraGradedRaces.js';
import { NANKAN_GRADED_RACES } from './nankanGradedRaces.js';
import { ARIMA_KINEN } from './arimaKinen.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => readFileSync(join(root, p), 'utf-8');
const COMPONENT = 'src/components/GradedMarksRegister.astro';
const PAGES = ['src/pages/free-prediction/jusho/[slug].astro', 'src/pages/g1/arima-kinen.astro', 'src/pages/g1/tokyo-daishoten.astro'];

describe('印の公開の案内', () => {
  test('予想があれば「いま」、開催日の前日までは「公開予定」、開催日を過ぎて予想が無ければ案内しない（日本時間）', () => {
    const at = (t, published = false) => gradedMarksPhase({ published, date: '2027-01-04' }, new Date(t));
    assert.equal(at('2026-12-31T12:00:00+09:00'), 'upcoming');
    assert.equal(at('2027-01-03T23:59:00+09:00'), 'upcoming');
    assert.equal(at('2027-01-04T00:00:00+09:00'), 'none');
    assert.equal(at('2027-01-03T18:00:00+09:00', true), 'open');
    assert.equal(at('2027-01-05T09:00:00+09:00', true), 'open');
  });
  test('公開日は開催日の前日（月をまたいでも）', () => {
    assert.equal(marksOpenLabel('2027-01-04'), '1月3日(日)の夜');
    assert.equal(marksOpenLabel('2027-02-01'), '1月31日(日)の夜');
  });
});

describe('登録画面のレース', () => {
  test('重賞の特設ページの戻り先だけをレースとして扱う', () => {
    for (const r of [...JRA_GRADED_RACES, ...NANKAN_GRADED_RACES, ARIMA_KINEN]) assert.equal(gradedRaceByReturnPath(r.path), r);
    for (const v of [null, '', '/free-prediction/jra', '/free-prediction/jusho', '/free-prediction/jusho/unknown', 'https://example.com/free-prediction/jusho/nakayama-kinpai', '/mypage']) {
      assert.equal(gradedRaceByReturnPath(v), null, String(v));
    }
  });
  test('予想の JSON にあるレースは公開済み・未公開で開催日を過ぎたレースは案内しない', () => {
    assert.equal(publishedGradedRace(ARIMA_KINEN)?.race.raceInfo.raceNumber, 11);
    assert.equal(registerRaceContext(ARIMA_KINEN.path)?.phase, 'open');
    const unpublished = [...JRA_GRADED_RACES, ...NANKAN_GRADED_RACES].find((r) => !publishedGradedRace(r));
    if (unpublished) {
      assert.equal(registerRaceContext(unpublished.path, new Date(`${unpublished.date}T00:00:00Z`).getTime() - 3 * 86400000)?.phase, 'upcoming');
      assert.equal(registerRaceContext(unpublished.path, new Date(`${unpublished.date}T12:00:00+09:00`)), null);
    }
    assert.equal(registerRaceContext('/free-prediction/jra'), null);
  });
});

describe('重賞・メインの的中', () => {
  const race = (raceNumber, raceName, payout, isHit = true, venue = '中山') => ({ raceNumber, raceName, venue, isHit, umatan: { combination: '1-2', payout } });
  test('GI を新しい順に先に出し、足りない分を 11R の的中で埋める。不的中・配当なし・期間外・平場は出さない', () => {
    const archive = [
      { date: '2026-12-27', races: [race(11, '有馬記念', 4340, false), race(8, 'ハッピーエンドカップ', 6530), race(11, 'ギャラクシーステークス', 0)] },
      { date: '2026-12-13', races: [race(11, '阪神ジュベナイルフィリーズ', 3230, true, '阪神')] },
      { date: '2026-12-12', races: [race(11, '常総ステークス', 810)] },
      { date: '2026-11-29', races: [race(12, 'ジャパンカップ', 1350, true, '東京')] },
      { date: '2026-10-18', races: [race(11, '秋華賞', 1760, true, '京都')] },
    ];
    assert.deepEqual(recentGradedHits(archive, 'jra').map((h) => [h.raceName, h.payout]), [['阪神ジュベナイルフィリーズ', 3230], ['ジャパンカップ', 1350], ['常総ステークス', 810]]);
    assert.deepEqual(recentGradedHits([], 'jra'), []);
    assert.deepEqual(recentGradedHits(null, 'nankan'), []);
  });
  test('南関は格の付いたレース名で見分け、全角をそろえる', () => {
    const archive = [{ date: '2026-12-23', venue: '浦和', races: [race(11, 'ゴールドカップ ＳⅠ', 2350, true, null), race(8, 'カトレア特別', 2970, true, null)] }];
    assert.deepEqual(recentGradedHits(archive, 'nankan'), [{ date: '2026-12-23', venue: '浦和', raceNumber: 11, raceName: 'ゴールドカップ SI', payout: 2350, graded: true }]);
  });
  test('公開済みの archive と一致する（作った数字を出さない）', () => {
    for (const [category, file] of [['jra', 'archiveResultsJra.json'], ['nankan', 'archiveResults.json']]) {
      const archive = JSON.parse(read(`src/data/${file}`));
      for (const h of recentGradedHits(archive, category)) {
        const src = archive.find((d) => d.date === h.date).races.find((r) => r.raceNumber === h.raceNumber && (r.venue || h.venue) === h.venue);
        assert.equal(src.isHit, true);
        assert.equal(src.umatan.payout, h.payout);
      }
    }
  });
});

describe('ページの配線', () => {
  test('重賞の 3 ページが同じ部品を使い、登録後の戻り先と公開済みの予想へのリンクを渡す', () => {
    for (const p of PAGES) {
      const src = read(p);
      assert.match(src, /<GradedMarksRegister name=\{\w+\.name\} date=\{\w+\.date\}[^\n]*marksHref=\{ai\?\.href \?\? null\} registerHref=/, p);
      assert.doesNotMatch(src, /class="top-register"/, p);
    }
  });
  test('部品は的中 → 登録ボタンの順で、ログイン中は登録ではなく印への入口を出す。率・収支は出さない', () => {
    const src = read(COMPONENT);
    const markup = src.slice(src.indexOf('---', 3) + 3);
    assert.ok(markup.indexOf('graded-hits-h') < markup.indexOf('href={registerHref}'));
    assert.match(markup, /data-auth-out>\s*<a class="btn" href=\{registerHref\}/);
    assert.match(markup, /data-auth-in hidden>/);
    assert.doesNotMatch(markup, /的中率|回収率|収支|bettingLines/);
  });
  test('登録画面は重賞から来た人にレース名と開く内容を、それ以外の人に全レースの案内を出す', () => {
    const src = read('src/pages/register.astro');
    assert.match(src, /registerRaceContext\(Astro\.url\.searchParams\.get\('next'\)\)/);
    assert.match(src, /全レースの印（◎○▲△）が、メールアドレスだけで開きます/);
    assert.ok(src.indexOf('class="race-context"') < src.indexOf('<form id="registerForm"'));
  });
});
