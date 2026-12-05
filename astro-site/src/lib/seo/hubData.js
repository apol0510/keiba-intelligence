/**
 * hubData.js — 競馬場別入口・有馬記念ページのデータ読み込み（SSR・CDN キャッシュ）
 *
 * 🔴 ページは SSR だが応答は CDN に 1 時間置く（venueHubs.js の HUB_CACHE_HEADERS）。データの commit ごとの本番 deploy でキャッシュが破棄され、中身が入れ替わる。
 * 🔴 読むのは SSR Function に同梱済みのファイルだけ（predictions は astro.config の includeFiles、archiveResults*.json は依存トレース）。
 * 🔴 読み込みは既存の無料予想と同じ loader（loadRaceDay.js）と同じ検証（raceDayContract.verifiedRaceDay）を通す。
 * 🔴 出すのは未登録の無料予想と同じ範囲（レース条件・レース展望の文章）。印・AI指数・買い目は読まない・出さない。
 */
import { readdirSync, readFileSync, existsSync } from 'node:fs';
import { join } from 'node:path';

import {
  loadJraRaceDayByDate, loadNankanRaceDayBySlug, racesOf, racesResolverFor, featuresResolverForRace,
} from '../prediction/loadRaceDay.js';
import { verifiedRaceDay } from '../prediction/raceDayContract.js';
import { buildRaceNarrativeBundle } from '../../utils/raceNarrative.js';
import { raceDeepLink } from './venueHubs.js';

const DATE_FILE_RE = /^(\d{4}-\d{2}-\d{2})\.json$/;

function listDir(path) {
  try { return existsSync(path) ? readdirSync(path) : []; } catch { return []; }
}

/** 南関の予想ファイル名（YYYY-MM-DD-<slug>.json）。 */
export function listNankanPredictionFiles(cwd = process.cwd()) {
  return listDir(join(cwd, 'src', 'data', 'predictions')).filter((f) => /^\d{4}-\d{2}-\d{2}-[a-z]+\.json$/.test(f));
}

/** JRA の予想がある日付（昇順）。 */
export function listJraPredictionDates(cwd = process.cwd()) {
  const root = join(cwd, 'src', 'data', 'predictions', 'jra');
  const out = [];
  for (const y of listDir(root).filter((d) => /^\d{4}$/.test(d))) {
    for (const m of listDir(join(root, y)).filter((d) => /^\d{2}$/.test(d))) {
      for (const f of listDir(join(root, y, m))) {
        const mm = f.match(DATE_FILE_RE);
        if (mm) out.push(mm[1]);
      }
    }
  }
  return out.sort();
}

const archiveCache = new Map();

/** archiveResults.json（南関）/ archiveResultsJra.json（中央）。import すると Function の JS に 2MB ずつ重複するので fs で読む。 */
export function readArchive(category, cwd = process.cwd()) {
  if (!archiveCache.has(category)) {
    const file = category === 'jra' ? 'archiveResultsJra.json' : 'archiveResults.json';
    let v = [];
    try { v = JSON.parse(readFileSync(join(cwd, 'src', 'data', file), 'utf-8')); } catch { v = []; }
    archiveCache.set(category, Array.isArray(v) ? v : []);
  }
  return archiveCache.get(category);
}

const jraCache = new Map();
const nankanCache = new Map();

/** JRA の 1 開催日（検証済み）。同じ build 内では 1 度だけ読む。 */
export function jraDay(date, cwd = process.cwd()) {
  if (!jraCache.has(date)) jraCache.set(date, verifiedRaceDay(loadJraRaceDayByDate(date, cwd)).day);
  return jraCache.get(date);
}

/** 南関の 1 開催（YYYY-MM-DD-<slug>・検証済み）。 */
export function nankanDay(slug, cwd = process.cwd()) {
  if (!nankanCache.has(slug)) nankanCache.set(slug, verifiedRaceDay(loadNankanRaceDayBySlug(slug, cwd)).day);
  return nankanCache.get(slug);
}

/** 開催日データの中で、その競馬場の index（無ければ -1）。 */
export function venueIndexOf(day, venueName) {
  const venues = Array.isArray(day?.venues) ? day.venues : [];
  return venues.findIndex((v) => v?.venueName === venueName);
}

/**
 * 1 レースの無料表示ぶん（レース条件とレース展望）。日付ページと同じ文章生成（印・結論なし）を使う。
 */
export function raceSummary(race, { category, date, venueSlug = null, venueIndex = 0, featureScores = null }) {
  const info = race?.raceInfo || {};
  const horses = Array.isArray(race?.horses) ? race.horses : [];
  let outlook = '';
  try {
    const bundle = buildRaceNarrativeBundle(
      { raceInfo: info, horses },
      { allowMarks: false, resolveRaces: racesResolverFor(category), resolveFeatures: featuresResolverForRace(race, featureScores) },
    );
    outlook = bundle?.race?.text || '';
  } catch { outlook = ''; }
  return {
    raceNumber: info.raceNumber ?? null,
    raceName: String(info.raceName || '').trim() || `${info.raceNumber ?? ''}R`,
    startTime: info.startTime || null,
    distance: Number(info.distance) || null,
    headCount: horses.length || Number(info.horseCount) || null,
    horses: horses
      .map((h) => ({ horseNumber: h?.horseNumber ?? null, horseName: h?.horseName || '', jockey: h?.jockey || '' }))
      .sort((a, b) => (Number(a.horseNumber) || 0) - (Number(b.horseNumber) || 0)),
    outlook,
    href: raceDeepLink(category, { date, venueSlug, venueIndex, raceNumber: info.raceNumber }),
  };
}

/** その競馬場の全レース（レース番号順）。 */
export function venueRaceSummaries(day, venueIndex, { category, venueSlug = null }) {
  const venue = day?.venues?.[venueIndex];
  if (!venue) return [];
  return racesOf(venue)
    .slice()
    .sort((a, b) => (a?.raceInfo?.raceNumber ?? 0) - (b?.raceInfo?.raceNumber ?? 0))
    .map((race) => raceSummary(race, { category, date: day.date, venueSlug, venueIndex, featureScores: venue.featureScores }));
}

/** その競馬場の最初のレースを開いた日付ページへのリンク。 */
export function firstRaceHref(day, venueIndex, category, venueSlug = null) {
  const races = racesOf(day?.venues?.[venueIndex]);
  const rn = races.map((r) => r?.raceInfo?.raceNumber).filter(Number.isInteger).sort((a, b) => a - b)[0];
  return raceDeepLink(category, { date: day?.date, venueSlug, venueIndex, raceNumber: rn });
}
