import assert from 'node:assert/strict';
import test from 'node:test';
import { ARIMA_KINEN } from './arimaKinen.js';
import { TOKYO_DAISHOTEN, nearestVisibleSeasonalRace } from './seasonalRaces.js';

test('選択肢から未終了で一番近い季節レースを1本だけ選ぶ', () => {
  const entry = nearestVisibleSeasonalRace(new Date('2026-12-22T12:00:00+09:00'));
  assert.equal(entry, ARIMA_KINEN);
  assert.notEqual(entry, TOKYO_DAISHOTEN);
});

test('有馬記念の入口終了後は東京大賞典を選ぶ', () => {
  const entry = nearestVisibleSeasonalRace(new Date('2026-12-27T16:00:00+09:00'));
  assert.equal(entry, TOKYO_DAISHOTEN);
});

test('東京大賞典の入口終了後は表示しない', () => {
  assert.equal(nearestVisibleSeasonalRace(new Date('2026-12-30T00:00:00+09:00')), null);
});
