import { test, describe } from 'node:test';
import assert from 'node:assert/strict';

import {
  NANKAN_NEW_YEAR_PATH, NANKAN_NEW_YEAR_SCHEDULE, newYearDateLabel, newYearDaySlug,
} from './newYearNankan.js';

describe('正月の南関競馬ページ', () => {
  test('2027年の開催日程を川崎・浦和・大井で固定する', () => {
    assert.equal(NANKAN_NEW_YEAR_PATH, '/free-prediction/nankan/new-year');
    assert.equal(NANKAN_NEW_YEAR_SCHEDULE.length, 13);
    assert.deepEqual(NANKAN_NEW_YEAR_SCHEDULE.filter((d) => d.venueSlug === 'kawasaki').map((d) => d.date), [
      '2027-01-01', '2027-01-02', '2027-01-03', '2027-01-04',
    ]);
    assert.deepEqual(NANKAN_NEW_YEAR_SCHEDULE.filter((d) => d.venueSlug === 'urawa').map((d) => d.date), [
      '2027-01-06', '2027-01-07', '2027-01-08', '2027-01-09',
    ]);
    assert.deepEqual(NANKAN_NEW_YEAR_SCHEDULE.filter((d) => d.venueSlug === 'ooi').map((d) => d.date), [
      '2027-01-11', '2027-01-12', '2027-01-13', '2027-01-14', '2027-01-15',
    ]);
  });

  test('日付表示と予想ファイル名を一元化する', () => {
    assert.equal(newYearDateLabel('2027-01-01'), '1月1日(金)');
    assert.equal(newYearDaySlug(NANKAN_NEW_YEAR_SCHEDULE[0]), '2027-01-01-kawasaki');
  });
});
