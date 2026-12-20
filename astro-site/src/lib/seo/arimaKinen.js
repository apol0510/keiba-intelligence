/**
 * arimaKinen.js — 有馬記念の特設ページ（/g1/arima-kinen）の事実・過去の結果・当日の AI 予想の検出（純関数）
 *
 * 正本: docs/measurements/SEARCH_HUBS_2026_12.md
 *
 * 🔴 ページに出すレースの事実は次の 2 つだけ:
 *    1. ARIMA_KINEN（開催日・競馬場・コース）
 *    2. src/data/g1/arimaKinenHistory.json（scripts/buildArimaKinenHistory.mjs が JRA 公式由来の horseHistories から作る）
 *    創作の予想・数字は書かない。傾向の文も上の JSON から機械的に数えたものだけ。
 * 🔴 当日の AI 予想は、既存の無料予想（JRA の予想 JSON）に有馬記念のレースがあるときだけ表示する。
 */

export const ARIMA_KINEN = Object.freeze({
  slug: 'arima-kinen',
  path: '/g1/arima-kinen',
  name: '有馬記念',
  year: 2026,
  date: '2026-12-27',
  venue: '中山',
  venueSlug: 'nakayama',
  surface: '芝',
  distance: 2500,
  // 発走後はサイト内の入口を自動で閉じる。表示日・行き先はこの定義を正本にする。
  entryExpiresAt: '2026-12-27T15:40:00+09:00',
});

/** @param {Date|string|number} now @param {object} spec */
export function isArimaEntryVisible(now = new Date(), spec = ARIMA_KINEN) {
  const current = now instanceof Date ? now : new Date(now);
  const expires = new Date(spec.entryExpiresAt);
  return Number.isFinite(current.getTime()) && Number.isFinite(expires.getTime()) && current < expires;
}

/**
 * JRA の 1 開催日データ（loadJraRaceDayByDate の戻り値）から有馬記念のレースを探す。
 * レース名に「有馬記念」を含むもの。名前が取れない（取込の文字化け等）場合は「中山・芝2500m の 11R」で認める。
 * @returns {{ venueIndex:number, race:object } | null}
 */
export function findArimaRace(day, spec = ARIMA_KINEN) {
  if (!day || day.date !== spec.date) return null;
  const venues = Array.isArray(day.venues) ? day.venues : [];
  for (let vi = 0; vi < venues.length; vi += 1) {
    const v = venues[vi];
    if (v?.venueName !== spec.venue) continue;
    const races = Array.isArray(v?.data?.predictions) ? v.data.predictions : [];
    const byName = races.find((r) => String(r?.raceInfo?.raceName || '').includes(spec.name));
    if (byName) return { venueIndex: vi, race: byName };
    const byShape = races.find((r) => r?.raceInfo?.raceNumber === 11 && Number(r?.raceInfo?.distance) === spec.distance);
    if (byShape) return { venueIndex: vi, race: byShape };
  }
  return null;
}

/**
 * horseHistories（JRA 公式の競走成績）の 1 走ぶんから、有馬記念の 1 年ぶんの結果を取り出す。
 * 勝ち馬自身の成績行は finish = "1" で、winnerName には「(2着馬)」が括弧付きで入る（JRA の表記）。
 * @param {Array<{horseName:string, run:object}>} runs
 * @returns {Array<object>} 年の新しい順
 */
export function extractArimaHistory(runs, spec = ARIMA_KINEN) {
  const byDate = new Map();
  for (const { horseName, run } of Array.isArray(runs) ? runs : []) {
    if (!run || run.raceName !== spec.name || run.venue !== spec.venue) continue;
    if (Number(run.distanceMeters) !== spec.distance || run.surface !== spec.surface) continue;
    if (String(run.finish) !== '1') continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(run.date || ''))) continue;
    const second = String(run.winnerName || '').match(/^\((.+)\)$/);
    const row = {
      year: Number(run.date.slice(0, 4)),
      date: run.date,
      winner: horseName,
      second: second ? second[1] : null,
      winnerPopularity: Number.isInteger(Number(run.popularity)) && Number(run.popularity) > 0 ? Number(run.popularity) : null,
      jockey: run.jockey || null,
      time: run.time || null,
      trackCondition: run.trackCondition || null,
      entryCount: Number(run.entryCount) || null,
      source: run.source || null,
    };
    const prev = byDate.get(row.date);
    // 同じ年が複数ファイルにある（同じ馬の別日の取込）。項目の多い方を残す。
    const filled = (r) => Object.values(r).filter((v) => v !== null && v !== '').length;
    if (!prev || filled(row) > filled(prev)) byDate.set(row.date, row);
  }
  return [...byDate.values()].sort((a, b) => b.year - a.year);
}

/**
 * 過去の結果から言える傾向（数えた事実だけ）。
 * @returns {{ years:number, from:number|null, to:number|null, popularity:Array<{popularity:number,count:number}>, maxPopularity:number|null, fastest:object|null }}
 */
export function summarizeArimaHistory(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const counts = new Map();
  for (const r of list) {
    if (r.winnerPopularity) counts.set(r.winnerPopularity, (counts.get(r.winnerPopularity) || 0) + 1);
  }
  const popularity = [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([p, c]) => ({ popularity: p, count: c }));
  const known = list.filter((r) => r.winnerPopularity);
  const timed = list.filter((r) => /^\d:\d{2}\.\d$/.test(String(r.time || '')));
  const fastest = timed.length ? [...timed].sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0))[0] : null;
  const years = list.map((r) => r.year);
  return {
    years: list.length,
    from: years.length ? Math.min(...years) : null,
    to: years.length ? Math.max(...years) : null,
    popularity,
    allKnown: known.length === list.length && list.length > 0,
    maxPopularity: known.length ? Math.max(...known.map((r) => r.winnerPopularity)) : null,
    fastest,
  };
}
