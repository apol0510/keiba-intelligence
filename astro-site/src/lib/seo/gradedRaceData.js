/**
 * gradedRaceData.js — 重賞の特設ページのレースを、公開済みの予想 JSON から探す（SSR）
 *
 * 特設ページと登録画面で同じ判定を使う（片方だけ「公開中」にならないようにする）。
 */
import { gradedRaceBySlug, findGradedRace, JRA_GRADED_BASE_PATH } from './jraGradedRaces.js';
import { nankanGradedRaceBySlug, findNankanGradedRace } from './nankanGradedRaces.js';
import { ARIMA_KINEN, findArimaRace } from './arimaKinen.js';
import { gradedMarksPhase } from './gradedMarks.js';
import { listJraPredictionDates, jraDay, listNankanPredictionFiles, nankanDay } from './hubData.js';
import { normalizeReturnTo } from '../auth/returnTo.js';

/** @returns {{ day: object, venueIndex: number, race: object } | null} 予想がまだ無ければ null */
export function publishedGradedRace(spec) {
  const isNankan = spec.category === 'nankan';
  const daySlug = `${spec.date}-${spec.venueSlug}`;
  if (isNankan ? !listNankanPredictionFiles().includes(`${daySlug}.json`) : !listJraPredictionDates().includes(spec.date)) return null;
  const day = isNankan ? nankanDay(daySlug) : jraDay(spec.date);
  const find = isNankan ? findNankanGradedRace : spec === ARIMA_KINEN ? findArimaRace : findGradedRace;
  const found = find(day, spec);
  return found ? { day, ...found } : null;
}

/** 登録後の戻り先（/register?next=）が重賞の特設ページなら、そのレース。 */
export function gradedRaceByReturnPath(next) {
  const path = normalizeReturnTo(next)?.replace(/\/$/, '');
  if (!path) return null;
  if (path === ARIMA_KINEN.path) return ARIMA_KINEN;
  if (!path.startsWith(`${JRA_GRADED_BASE_PATH}/`)) return null;
  const slug = path.slice(JRA_GRADED_BASE_PATH.length + 1);
  return gradedRaceBySlug(slug) || nankanGradedRaceBySlug(slug);
}

/** 登録画面に出すレースと印の公開の状態。重賞のページから来ていない・案内できる印が無いときは null。 */
export function registerRaceContext(next, now = new Date()) {
  const race = gradedRaceByReturnPath(next);
  if (!race) return null;
  const phase = gradedMarksPhase({ published: Boolean(publishedGradedRace(race)), date: race.date }, now);
  return phase === 'none' ? null : { race, phase };
}
