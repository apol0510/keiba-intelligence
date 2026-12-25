/** raceDay.js — ワンデイが使う開催日（南関 / 中央・通常版と同じ読み込み・読むだけ）。 */
import { loadNankanRaceDay, loadNankanRaceDayBySlug, loadJraRaceDay, loadJraRaceDayByDate, racesResolverFor, featuresResolverForRace } from '../prediction/loadRaceDay.js';
import { buildRaceNarrativeBundle } from '../../utils/raceNarrative.js';
import { closesAtMs } from './product.js';

/** 中央の場コード（JRA 公式の並び）。レースを一意に指す key に使う。変えない（購入の記録に残る）。 */
const JRA_CODE = Object.freeze({ 札幌: 1, 函館: 2, 福島: 3, 新潟: 4, 東京: 5, 中山: 6, 中京: 7, 京都: 8, 阪神: 9, 小倉: 10 });
const NANKAN = Object.freeze(['ooi', 'funabashi', 'kawasaki', 'urawa']);

/** 同じ日に南関が 2 場ある日は、受付が最も遅くまで開いている場を扱う（同時刻は venueSlug 順）。 */
export function pickVenue(date, venues) {
  const at = (v) => closesAtMs(date, v.data?.predictions) ?? 0;
  return [...(venues || [])].sort((a, b) => at(b) - at(a) || (a.venueSlug < b.venueSlug ? -1 : 1))[0];
}
function nankanShape(day) {
  const v = pickVenue(day?.date, day?.venues);
  if (!day?.date || !v) return null;
  return { date: day.date, slug: `${day.date}-${v.venueSlug}`, venueName: v.venueName, races: v.data?.predictions || [], featuresOf: () => v.featureScores };
}
/** 中央は全場のレースを 1 つの開催日として扱い、3 レースを場をまたいで選ぶ。元のデータは書き換えない。 */
export function jraShape(day) {
  const venues = (day?.venues || []).filter((v) => JRA_CODE[v.venueName] && v.data?.predictions?.length).sort((a, b) => JRA_CODE[a.venueName] - JRA_CODE[b.venueName]);
  if (!day?.date || !venues.length) return null;
  const scores = new Map(venues.map((v) => [v.venueName, v.featureScores]));
  return {
    date: day.date, slug: `${day.date}-jra`, venueName: '中央', venues: venues.map((v) => v.venueName), featuresOf: (race) => scores.get(race.raceInfo.place),
    races: venues.flatMap((v) => v.data.predictions.map((r) => ({ ...r, raceInfo: { ...r.raceInfo, place: v.venueName, key: JRA_CODE[v.venueName] * 100 + Number(r.raceInfo.raceNumber) } }))),
  };
}
const nankanOn = (date) => nankanShape({ date, venues: NANKAN.flatMap((v) => loadNankanRaceDayBySlug(`${date}-${v}`).venues) });
const jraOn = (date) => jraShape(loadJraRaceDayByDate(date));

/** 今日の開催日。今日が無ければ最新の開催日（次の日のデータが先に入っても、今日の受付を閉じない）。 */
export function raceDayFor(market, nowMs) {
  const today = new Date(nowMs + 9 * 3600e3).toISOString().slice(0, 10);
  try { return market === 'jra' ? jraOn(today) || jraShape(loadJraRaceDay()) : nankanOn(today) || nankanShape(loadNankanRaceDay()); } catch { return null; }
}
export function dayBySlug(slug) {
  try { return /-jra$/.test(slug) ? jraOn(slug.slice(0, 10)) : nankanShape(loadNankanRaceDayBySlug(slug)); } catch { return null; }
}

/** 1 レースの展望と全頭の短評（印・指数は使わない）。 */
export function raceTexts(race, featureScores) {
  try {
    const b = buildRaceNarrativeBundle({ raceInfo: race.raceInfo, horses: race.horses },
      { allowMarks: false, resolveRaces: racesResolverFor(race.raceInfo.place ? 'jra' : 'nankan'), resolveFeatures: featuresResolverForRace(race, featureScores) });
    const style = b.fieldStats?.styleByHorse;
    return { outlook: b.race?.text || '', pace: b.paceMap?.pace || '', horse: (n) => b.horses?.get(n)?.text || '', style: (n) => style?.get(n) || '' };
  } catch { return { outlook: '', pace: '', horse: () => '', style: () => '' }; }
}
