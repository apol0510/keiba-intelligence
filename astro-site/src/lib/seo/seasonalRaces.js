import { ARIMA_KINEN } from './arimaKinen.js';
import { NANKAN_NEW_YEAR } from './newYearNankan.js';
import { TOKYO_DAISHOTEN } from './tokyoDaishoten.js';
import { NANKAN_GRADED_RACES } from './nankanGradedRaces.js';

// 東京大賞典の定義の正本は tokyoDaishoten.js（入口の行き先は特設ページ /g1/tokyo-daishoten）。
export { TOKYO_DAISHOTEN };

export const SEASONAL_RACES = Object.freeze([ARIMA_KINEN, TOKYO_DAISHOTEN, NANKAN_NEW_YEAR, ...NANKAN_GRADED_RACES]);

export function isSeasonalRaceVisible(now = new Date(), race) {
  const current = now instanceof Date ? now : new Date(now);
  const expires = new Date(race?.entryExpiresAt);
  return Number.isFinite(current.getTime()) && Number.isFinite(expires.getTime()) && current < expires;
}

export function nearestVisibleSeasonalRace(now = new Date(), races = SEASONAL_RACES) {
  return [...races]
    .filter((race) => isSeasonalRaceVisible(now, race))
    .sort((a, b) => a.date.localeCompare(b.date))[0] || null;
}
