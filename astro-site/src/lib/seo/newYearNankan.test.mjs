import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

import {
  NANKAN_NEW_YEAR_PATH, NANKAN_NEW_YEAR_SCHEDULE, newYearDateLabel, newYearDaySlug, nextNewYearDay, splitNewYearDays,
} from './newYearNankan.js';
import { todayJst, HUB_CUTOVER_HOUR_JST } from './venueHubs.js';
import { normalizeReturnTo } from '../auth/returnTo.js';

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

describe('正月ページの先頭に出す開催日', () => {
  const at = (t) => todayJst(Date.parse(t), HUB_CUTOVER_HOUR_JST.nankan);
  test('次の開催日を選び、21 時（日本時間）からは翌日の開催へ替わる', () => {
    const pick = (t) => { const d = nextNewYearDay(at(t)); return d && newYearDaySlug(d); };
    assert.equal(pick('2026-12-31T19:00:00+09:00'), '2027-01-01-kawasaki');
    assert.equal(pick('2027-01-01T20:59:00+09:00'), '2027-01-01-kawasaki');
    assert.equal(pick('2027-01-01T21:00:00+09:00'), '2027-01-02-kawasaki');
    assert.equal(pick('2027-01-05T12:00:00+09:00'), '2027-01-06-urawa');
    assert.equal(pick('2027-01-15T22:00:00+09:00'), null);
  });
  test('終わった開催日は後ろへ回し、13 日とも残す', () => {
    const { upcoming, finished } = splitNewYearDays(at('2027-01-03T12:00:00+09:00'), NANKAN_NEW_YEAR_SCHEDULE);
    assert.equal(upcoming[0].date, '2027-01-03');
    assert.deepEqual(finished.map((d) => d.date), ['2027-01-02', '2027-01-01']);
    assert.equal(upcoming.length + finished.length, 13);
  });
  test('登録の案内は開催カレンダーより上・公開後の戻り先はその開催日の予想（許可リスト内）', () => {
    const page = readFileSync(new URL('../../pages/free-prediction/nankan/new-year.astro', import.meta.url), 'utf-8');
    assert.ok(page.indexOf('<GradedMarksRegister') > 0 && page.indexOf('<GradedMarksRegister') < page.indexOf('id="calendar-h"'));
    for (const d of NANKAN_NEW_YEAR_SCHEDULE) assert.ok(normalizeReturnTo(`/free-prediction/nankan/${newYearDaySlug(d)}`));
    assert.ok(normalizeReturnTo(NANKAN_NEW_YEAR_PATH));
  });
});
