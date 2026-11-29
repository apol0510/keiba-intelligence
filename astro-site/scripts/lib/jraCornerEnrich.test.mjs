// jraCornerEnrich.mjs — 中央の過去走に確定成績の通過順・上がり 3F を付ける
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { enrichHistoriesWithCorners, horseNameKey, cornerFieldsOf } from './jraCornerEnrich.mjs';
import { normalizePastRaces, buildPaceMap } from '../../src/utils/raceNarrative.js';

const results = {
  'jra/results/2026/11/2026-11-01-TOK.json': { races: [{ results: [
    { name: 'テストワン', cornerPass: ['1', '1'], lastFurlong: '35.2' },
    { name: 'テストツー', cornerPass: ['9', '8', '7', '6'], lastFurlong: '33.9' },
    { name: 'テストスリー', cornerPass: ['?'], lastFurlong: '' },
  ] }] },
};
const fetch = async (p) => results[p] ?? null;
const hist = () => ({ horses: {
  a: { horseName: 'テストワン', history: [
    { date: '2026-11-29', venue: '東京', finish: '1' }, // 出走日（付けない）
    { date: '2026-11-01', venue: '東京', finish: '1', entryCount: '16' },
    { date: '2026-10-17', venue: '英', finish: '2' }, // 海外（成績なし）
  ] },
  b: { horseName: 'テストツー', history: [{ date: '2026-11-01', venue: '東京', finish: '5', entryCount: '16', passingOrder: '3-3' }] },
  c: { horseName: 'テストスリー', history: [{ date: '2026-11-01', venue: '東京', finish: '9' }] },
  d: { horseName: 'ベツノウマ', history: [{ date: '2026-11-01', venue: '東京', finish: '3' }] },
} });

test('確定成績の通過順・上がりを、開催日 × 競馬場 × 馬名で付ける（出走日・海外・照合できない走・使えない値は付けない・既存値は上書きしない）', async () => {
  const h = hist();
  const r = await enrichHistoriesWithCorners(h, fetch, { date: '2026-11-29' });
  assert.equal(r.matched, 2);
  const [today, run, abroad] = h.horses.a.history;
  assert.equal(run.passingOrder, '1-1');
  assert.equal(run.last3f, '35.2');
  assert.equal(today.passingOrder, undefined);
  assert.equal(abroad.passingOrder, undefined);
  assert.equal(h.horses.b.history[0].passingOrder, '3-3'); // 上書きしない
  assert.equal(h.horses.b.history[0].last3f, '33.9');
  assert.equal(h.horses.c.history[0].passingOrder, undefined);
  assert.equal(h.horses.d.history[0].passingOrder, undefined);
});

test('成績ファイルが読めなくても例外にしない（何も付けない）', async () => {
  const h = hist();
  const r = await enrichHistoriesWithCorners(h, async () => { throw new Error('x'); }, { date: '2026-11-29' });
  assert.equal(r.matched, 0);
});

test('馬名の照合キーと値の検査', () => {
  assert.equal(horseNameKey(' テスト ワン'), 'テストワン');
  assert.equal(horseNameKey('(外)テスト'), 'テスト');
  assert.equal(horseNameKey('海カランダガン'), 'カランダガン');
  assert.deepEqual(cornerFieldsOf({ cornerPass: ['12', '10'], lastFurlong: 34 }), { passingOrder: '12-10', last3f: '34.0' });
  assert.deepEqual(cornerFieldsOf({ cornerPass: [], lastFurlong: '99' }), { passingOrder: null, last3f: null });
});

test('付けた通過順で中央の展開予想（脚質）が組める', async () => {
  const h = hist();
  await enrichHistoriesWithCorners(h, fetch, { date: '2026-11-29' });
  const horses = [{ horseNumber: 1, horseName: 'テストワン', recentRaces: h.horses.a.history.slice(1) }];
  const pm = buildPaceMap(horses, { resolveRaces: (x) => normalizePastRaces(x.recentRaces) });
  assert.deepEqual(pm.groups['逃げ'].map((x) => x.horseNumber), [1]);
});
