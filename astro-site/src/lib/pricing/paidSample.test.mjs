/**
 * 料金ページの有料画面の見本（KAO db4511b0）の契約 test。
 * 結果が確定した的中レースだけを、有料会員の画面と同じ値で出すことを守る。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';

import { sampleCandidates, buildPaidSample, pickPaidSample, SAMPLE_ROWS } from './paidSample.js';

const ROOT = join(dirname(fileURLToPath(import.meta.url)), '..', '..', '..');
const read = (p) => readFileSync(join(ROOT, p), 'utf-8');

const LINES = ['1-2.3.4.5.6', '2-1.3.4.5.6'];
const hit = (raceNumber, first, second, payout, over = {}) => ({
  raceNumber, venue: '大井', isHit: true, bettingLines: LINES,
  result: { first: { number: first, name: `馬${first}` }, second: { number: second, name: `馬${second}` } },
  umatan: { combination: `${first}-${second}`, payout }, ...over,
});
const archiveDay = (date, races) => ({ date, venue: '大井', races });
const horse = (n) => ({
  horseNumber: n, horseName: `馬${n}`, pt: 100 - n, role: n === 1 ? '本命' : n === 2 ? '対抗' : '連下', age: '牡4', weight: 56, jockey: '騎手',
  recentRaces: [{ date: '2026-12-01', venue: '大井', distance: 1200, finish: 1, position: 1 }],
});
const dayOf = (lines = LINES) => ({
  date: '2026-12-31',
  venues: [{
    venueName: '大井',
    data: { predictions: [1, 2, 3].map((raceNumber) => ({
      raceInfo: { raceNumber, venue: '大井', raceName: 'テスト賞', distance: 1200 },
      horses: [1, 2, 3, 4, 5, 6, 7, 8].map(horse),
      bettingLines: { umatan: lines },
    })) },
  }],
});

test('候補は結果が確定した的中レースだけ（不的中・結果待ち・決着の食い違い・未来の開催を入れない）', () => {
  const nankan = [
    archiveDay('2027-01-02', [hit(1, 1, 2, 9000)]),
    archiveDay('2026-12-31', [
      hit(1, 1, 3, 1500),
      hit(2, 7, 8, 9000, { isHit: false }),
      hit(3, 1, 2, 9000, { result: null }),
      hit(4, 1, 2, 9000, { umatan: null }),
      hit(5, 1, 2, 9000, { umatan: { combination: '3-4', payout: 9000 } }),
    ]),
  ];
  const c = sampleCandidates({ nankan, jra: [] }, '2026-12-31');
  assert.deepEqual(c.map((x) => [x.date, x.raceNumber]), [['2026-12-31', 1]]);
});

test('新しい開催日を先に、同じ日は払戻の大きい順。払戻が小さい日しかなければ 7 日以内の大きい的中を先に出す', () => {
  const nankan = [
    archiveDay('2026-12-31', [hit(1, 1, 2, 400)]),
    archiveDay('2026-12-30', [hit(1, 1, 2, 1200), hit(2, 1, 3, 3000)]),
    archiveDay('2026-12-10', [hit(1, 1, 2, 50000)]),
  ];
  const c = sampleCandidates({ nankan }, '2026-12-31');
  assert.deepEqual(c.map((x) => x.payout), [3000, 1200, 400]);
});

test('見本は会員の画面の値（買い目の全組・AI結論・AI指数の上位）で、決着した組を指す', () => {
  const [c] = sampleCandidates({ nankan: [archiveDay('2026-12-31', [hit(1, 1, 3, 1500)])] }, '2026-12-31');
  const s = buildPaidSample(c, dayOf());
  assert.ok(s, '見本を作れない');
  assert.deepEqual(s.plan.combos[s.hitIndex], { first: 1, second: 3 });
  assert.match(s.conclusion, /1番馬1/);
  assert.deepEqual(s.horses.map((h) => h.horseNumber), [1, 2, 3, 4, 5].slice(0, SAMPLE_ROWS));
  // 枠番は全頭の頭数から決める（出す頭数からではない）
  assert.equal(s.horses[0].frameNumber, 1);
  // 点数・金額は渡さない（2026-10-06 MK 決定）
  assert.ok(!('points' in s.plan) && !('amountYen' in s.plan));
});

test('当時の買い目と違う・決着が買い目に無い・予想が読めないときは出さず、次の候補へ進む', () => {
  const races = [hit(1, 7, 8, 9000), hit(2, 1, 3, 1500)];
  const archives = { nankan: [archiveDay('2026-12-31', races)] };
  const [first] = sampleCandidates(archives, '2026-12-31');
  assert.equal(buildPaidSample(first, dayOf()), null);
  assert.equal(buildPaidSample({ ...first, first: { number: 1 }, second: { number: 2 } }, dayOf(['3-1.2'])), null);
  assert.equal(pickPaidSample({ archives, today: '2026-12-31', loadDay: () => dayOf() }).raceNumber, 2);
  assert.equal(pickPaidSample({ archives, today: '2026-12-31', loadDay: () => null }), null);
});

test('料金ページ: 契約中の人には出さず、見本の直下に既存の申込処理のボタンを置く', () => {
  const page = read('src/pages/pricing.astro');
  assert.match(page, /const paidSample = view\.showBetting\s*\? null/);
  const plans = page.slice(page.indexOf('<section class="pr-plans"'), page.indexOf('<section class="pr-club">'));
  assert.ok(plans.indexOf('data-checkout={plan.id}') < plans.indexOf('<PaidScreenSample'), '見本が申込ボタンより前にある');
  assert.match(page, /startCheckout\(sampleBtn\.getAttribute\('data-checkout-sample'\), sampleBtn\)/);
  const fn = page.slice(page.indexOf('async function startCheckout'), page.indexOf('async function openPortal'));
  assert.ok(fn.indexOf('const fromSample') < fn.indexOf('trackFunnel(FUNNEL_EVENTS.CHECKOUT_CLICK'), 'fromSample を使う前に決めていない');
  const box = read('src/components/PaidScreenSample.astro');
  assert.ok(box.indexOf('<RaceEntryTable') < box.indexOf('data-checkout-sample={planId}'));
  // 自動再開・表示の計測が見る [data-checkout] と混ざらない
  assert.doesNotMatch(box, /data-checkout=/);
});

test('見本は build のたびに作り直す（Git に入れない）', () => {
  assert.match(JSON.parse(read('package.json')).scripts.build, /npm run sample:pricing && astro build/);
  assert.match(read('.gitignore'), /src\/data\/pricingSample\.json/);
});
