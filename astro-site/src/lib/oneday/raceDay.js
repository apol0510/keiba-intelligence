/** raceDay.js — ワンデイが使う南関の開催日（通常版と同じ読み込み・読むだけ）。 */
import { loadNankanRaceDay, loadNankanRaceDayBySlug, racesResolverFor, featuresResolverForRace } from '../prediction/loadRaceDay.js';
import { buildRaceNarrativeBundle } from '../../utils/raceNarrative.js';

function shape(day) {
  const v = day?.venues?.[0];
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
