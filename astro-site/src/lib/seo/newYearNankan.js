/**
 * 正月の南関競馬ページ（/free-prediction/nankan/new-year）の開催日程。
 * 日程は地方競馬全国協会の開催日程に合わせ、翌年はこの配列だけを差し替える。
 */

export const NANKAN_NEW_YEAR_PATH = '/free-prediction/nankan/new-year';

export const NANKAN_NEW_YEAR_SCHEDULE = Object.freeze([
  { date: '2027-01-01', venue: '川崎', venueSlug: 'kawasaki' },
  { date: '2027-01-02', venue: '川崎', venueSlug: 'kawasaki' },
  { date: '2027-01-03', venue: '川崎', venueSlug: 'kawasaki' },
  { date: '2027-01-04', venue: '川崎', venueSlug: 'kawasaki' },
  { date: '2027-01-06', venue: '浦和', venueSlug: 'urawa' },
  { date: '2027-01-07', venue: '浦和', venueSlug: 'urawa' },
  { date: '2027-01-08', venue: '浦和', venueSlug: 'urawa' },
  { date: '2027-01-09', venue: '浦和', venueSlug: 'urawa' },
  { date: '2027-01-11', venue: '大井', venueSlug: 'ooi' },
  { date: '2027-01-12', venue: '大井', venueSlug: 'ooi' },
  { date: '2027-01-13', venue: '大井', venueSlug: 'ooi' },
  { date: '2027-01-14', venue: '大井', venueSlug: 'ooi' },
  { date: '2027-01-15', venue: '大井', venueSlug: 'ooi' },
]);

export const NANKAN_NEW_YEAR = Object.freeze({
  slug: 'nankan-new-year',
  path: NANKAN_NEW_YEAR_PATH,
  name: '正月の南関競馬',
  year: 2027,
  date: '2027-01-01',
  venue: '川崎・浦和・大井',
  entryExpiresAt: '2027-01-15T23:59:59+09:00',
});

const WEEKDAYS = ['日', '月', '火', '水', '木', '金', '土'];

export function newYearDateLabel(date) {
  const [year, month, day] = String(date).split('-').map(Number);
  const weekday = new Date(Date.UTC(year, month - 1, day)).getUTCDay();
  return `${month}月${day}日(${WEEKDAYS[weekday]})`;
}

/** 基準日（日本時間・夜の切替後は翌日。venueHubs.js の todayJst）以降で最初の開催日。終わった後は null。 */
export function nextNewYearDay(today, schedule = NANKAN_NEW_YEAR_SCHEDULE) {
  return schedule.find((entry) => entry.date >= today) || null;
}

/** 案内の表示用。まだ終わっていない開催日を先に、終わった開催日は新しい順で後ろに分ける。 */
export function splitNewYearDays(today, days) {
  return {
    upcoming: days.filter((entry) => entry.date >= today),
    finished: days.filter((entry) => entry.date < today).reverse(),
  };
}

export function newYearDaySlug(entry) {
  return `${entry.date}-${entry.venueSlug}`;
}
