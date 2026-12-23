/** raceDay.js — ワンデイが使う南関の開催日（通常版と同じ読み込み・読むだけ）。 */
import { loadNankanRaceDay, loadNankanRaceDayBySlug, racesResolverFor, featuresResolverForRace } from '../prediction/loadRaceDay.js';
import { buildRaceNarrativeBundle } from '../../utils/raceNarrative.js';
import { closesAtMs } from './product.js';

/** 同じ日に 2 場ある日は、受付が最も遅くまで開いている場を扱う（同時刻は venueSlug 順）。 */
export function pickVenue(date, venues) {
  const at = (v) => closesAtMs(date, v.data?.predictions) ?? 0;
  return [...(venues || [])].sort((a, b) => at(b) - at(a) || (a.venueSlug < b.venueSlug ? -1 : 1))[0];
}
function shape(day) {
  const v = pickVenue(day?.date, day?.venues);
  if (!day?.date || !v) return null;
  return { date: day.date, slug: `${day.date}-${v.venueSlug}`, venueName: v.venueName, races: v.data?.predictions || [], featureScores: v.featureScores };
}
export const latestDay = () => shape(loadNankanRaceDay());
export function dayBySlug(slug) { try { return shape(loadNankanRaceDayBySlug(slug)); } catch { return null; } }

/** 1 レースの展望と全頭の短評（印・指数は使わない）。 */
export function raceTexts(race, featureScores) {
  try {
    const b = buildRaceNarrativeBundle({ raceInfo: race.raceInfo, horses: race.horses },
      { allowMarks: false, resolveRaces: racesResolverFor('nankan'), resolveFeatures: featuresResolverForRace(race, featureScores) });
    const style = b.fieldStats?.styleByHorse;
    return { outlook: b.race?.text || '', pace: b.paceMap?.pace || '', horse: (n) => b.horses?.get(n)?.text || '', style: (n) => style?.get(n) || '' };
  } catch { return { outlook: '', pace: '', horse: () => '', style: () => '' }; }
}
