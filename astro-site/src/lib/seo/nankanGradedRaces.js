/**
 * 南関重賞の特設ページ（/free-prediction/jusho/<slug>）の開催事実と
 * 当日の AI 予想の検出。日程・距離・格付け・出走条件は南関競馬公式の 2027 年重賞一覧
 * （https://www.nankankeiba.com/grace_list/2027.do・2026-12-31 確認）の値。
 * 過去結果は検証済みのデータがあるレースだけをページ側で表示する。
 */

export const NANKAN_GRADED_BASE_PATH = '/free-prediction/jusho';

const race = (r) => Object.freeze({
  ...r,
  category: 'nankan',
  path: `${NANKAN_GRADED_BASE_PATH}/${r.slug}`,
  year: Number(r.date.slice(0, 4)),
  entryExpiresAt: `${r.date}T23:59:59+09:00`,
});

export const NANKAN_GRADED_RACES = Object.freeze([
  race({ slug: 'new-year-cup', name: 'ニューイヤーカップ', aliases: [], date: '2027-01-07', venue: '浦和', venueSlug: 'urawa', surface: 'ダート', distance: 1500, grade: 'SIII', condition: '3歳' }),
  race({ slug: 'blue-bird-cup', name: 'ブルーバードカップ', aliases: [], date: '2027-01-20', venue: '船橋', venueSlug: 'funabashi', surface: 'ダート', distance: 1800, grade: 'JpnIII', condition: '3歳' }),
  race({ slug: 'hochi-grand-prix-cup', name: '報知グランプリカップ', aliases: [], date: '2027-01-21', venue: '船橋', venueSlug: 'funabashi', surface: 'ダート', distance: 1800, grade: 'SIII', condition: '4歳以上' }),
  race({ slug: 'kinpai', name: '金盃', aliases: [], date: '2027-01-27', venue: '大井', venueSlug: 'ooi', surface: 'ダート', distance: 2600, grade: 'SII', condition: '4歳以上' }),
  race({ slug: 'hochi-all-star-cup', name: '報知オールスターカップ', aliases: [], date: '2027-02-03', venue: '川崎', venueSlug: 'kawasaki', surface: 'ダート', distance: 2100, grade: 'SIII', condition: '4歳以上' }),
  race({ slug: 'queen-sho', name: 'クイーン賞', aliases: [], date: '2027-02-10', venue: '船橋', venueSlug: 'funabashi', surface: 'ダート', distance: 1800, grade: 'JpnIII', condition: '4歳以上牝馬' }),
  race({ slug: 'kumotorisho', name: '雲取賞', aliases: [], date: '2027-02-17', venue: '大井', venueSlug: 'ooi', surface: 'ダート', distance: 1800, grade: 'JpnIII', condition: '3歳' }),
]);

export const NANKAN_GRADED_PATHS = Object.freeze(NANKAN_GRADED_RACES.map((r) => r.path));

export function nankanGradedRaceBySlug(slug) {
  return NANKAN_GRADED_RACES.find((r) => r.slug === slug) || null;
}

/** 発走前の南関重賞（開催日順）。 */
export function upcomingNankanGradedRaces(now = new Date(), races = NANKAN_GRADED_RACES) {
  const t = (now instanceof Date ? now : new Date(now)).getTime();
  if (!Number.isFinite(t)) return [];
  return races.filter((r) => t < Date.parse(r.entryExpiresAt)).sort((a, b) => a.date.localeCompare(b.date));
}

/** 南関の 1 開催からレース名で探す。距離だけでは推測しない。 */
export function findNankanGradedRace(day, spec) {
  if (!day || !spec || day.date !== spec.date) return null;
  const venues = Array.isArray(day.venues) ? day.venues : [];
  const names = [spec.name, ...spec.aliases];
  for (let vi = 0; vi < venues.length; vi += 1) {
    const venue = venues[vi];
    if (venue?.venueName !== spec.venue) continue;
    const races = Array.isArray(venue?.data?.predictions) ? venue.data.predictions : [];
    const found = races.find((r) => names.some((name) => String(r?.raceInfo?.raceName || '').includes(name)));
    if (found) return { venueIndex: vi, race: found };
  }
  return null;
}

