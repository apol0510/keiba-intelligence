import { ARIMA_KINEN } from './arimaKinen.js';
import { NANKAN_NEW_YEAR } from './newYearNankan.js';

export const TOKYO_DAISHOTEN = Object.freeze({
  slug: 'tokyo-daishoten',
  path: '/free-prediction/ooi',
  name: '東京大賞典',
  year: 2026,
  date: '2026-12-29',
  venue: '大井',
  venueSlug: 'ooi',
  surface: 'ダート',
  distance: 2000,
  entryExpiresAt: '2026-12-29T23:59:59+09:00',
});

export const SEASONAL_RACES = Object.freeze([ARIMA_KINEN, TOKYO_DAISHOTEN, NANKAN_NEW_YEAR]);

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
