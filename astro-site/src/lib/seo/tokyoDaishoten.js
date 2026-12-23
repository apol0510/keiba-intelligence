/**
 * tokyoDaishoten.js — 東京大賞典の特設ページ（/g1/tokyo-daishoten）の事実・過去の結果・当日の AI 予想の検出（純関数）
 *
 * 正本: docs/measurements/SEARCH_HUBS_2026_12.md §8
 *
 * 🔴 ページに出すレースの事実は次の 2 つだけ（有馬記念 arimaKinen.js と同じ決まり）:
 *    1. TOKYO_DAISHOTEN（開催日・競馬場・コース）
 *    2. src/data/g1/tokyoDaishotenHistory.json（scripts/buildTokyoDaishotenHistory.mjs が JRA 公式由来の horseHistories から作る）
 *    創作の予想・数字は書かない。分からない値は null（ページでは「—」）。
 * 🔴 発走時刻と出走馬は、南関の予想 JSON（主催者の出馬表から取り込んだもの）に東京大賞典のレースが入ってから出す。
 * 翌年は year・date・entryExpiresAt を差し替える（URL は同じ）。
 */

export const TOKYO_DAISHOTEN = Object.freeze({
  slug: 'tokyo-daishoten',
  path: '/g1/tokyo-daishoten',
  name: '東京大賞典',
  year: 2026,
  date: '2026-12-29',
  venue: '大井',
  venueSlug: 'ooi',
  surface: 'ダート',
  // horseHistories（JRA 公式の競走成績）での馬場の表記
  dataSurface: 'ダ',
  distance: 2000,
  // サイト内の入口（トップ・料金・南関の無料予想）を出す期限
  entryExpiresAt: '2026-12-29T23:59:59+09:00',
});

/** 南関の予想ファイルの slug（YYYY-MM-DD-<場>）。 */
export const tokyoDaishotenDaySlug = (spec = TOKYO_DAISHOTEN) => `${spec.date}-${spec.venueSlug}`;

/**
 * 南関の 1 開催（nankanDay の戻り値）から東京大賞典のレースを探す。
 * レース名に「東京大賞典」を含むものだけ（同じ日に 2000m のレースが複数あるため、距離では推測しない）。
 * @returns {{ venueIndex:number, race:object } | null}
 */
export function findTokyoDaishotenRace(day, spec = TOKYO_DAISHOTEN) {
  if (!day || day.date !== spec.date) return null;
  const venues = Array.isArray(day.venues) ? day.venues : [];
  for (let vi = 0; vi < venues.length; vi += 1) {
    const v = venues[vi];
    if (v?.venueName !== spec.venue) continue;
    const d = v?.data;
    const races = Array.isArray(d?.predictions) ? d.predictions : Array.isArray(d?.races) ? d.races : [];
    const race = races.find((r) => String(r?.raceInfo?.raceName || '').includes(spec.name));
    if (race) return { venueIndex: vi, race };
  }
  return null;
}

const posInt = (v) => (Number.isInteger(Number(v)) && Number(v) > 0 ? Number(v) : null);

/**
 * horseHistories（JRA 公式の競走成績）の行から、東京大賞典の 1 年ぶんの結果を取り出す。
 * JRA の表記: 勝ち馬自身の行は finish = "1" で winnerName に「(2着馬)」、それ以外の馬の行は winnerName に勝ち馬の名前。
 *   - 勝ち馬の名前: 勝ち馬自身の行、無ければ他の馬の行の winnerName（全行で 1 つに揃うときだけ）
 *   - 人気・騎手・タイム: 勝ち馬自身の行があるときだけ（他の馬の行からは推測しない）
 *   - 2 着: 勝ち馬の行の「(2着馬)」、無ければ 2 着の馬自身の行
 *   - 馬場・頭数: レース共通の値（全行で 1 つに揃うときだけ）
 * @param {Array<{horseName:string, run:object}>} runs
 * @returns {Array<object>} 年の新しい順
 */
export function extractTokyoDaishotenHistory(runs, spec = TOKYO_DAISHOTEN) {
  const byDate = new Map();
  for (const { horseName, run } of Array.isArray(runs) ? runs : []) {
    if (!run || run.raceName !== spec.name || run.venue !== spec.venue) continue;
    if (Number(run.distanceMeters) !== spec.distance || run.surface !== spec.dataSurface) continue;
    if (!/^\d{4}-\d{2}-\d{2}$/.test(String(run.date || '')) || !horseName) continue;
    if (!byDate.has(run.date)) byDate.set(run.date, new Map());
    // 同じ馬の同じ年が複数ファイルにある（別日の取込）。馬ごとに 1 行。
    const horses = byDate.get(run.date);
    if (!horses.has(horseName)) horses.set(horseName, run);
  }
  const one = (values) => {
    const set = new Set(values.filter((v) => v !== null && v !== undefined && v !== ''));
    return set.size === 1 ? [...set][0] : null;
  };
  const rows = [];
  for (const [date, horses] of byDate) {
    const list = [...horses.entries()].map(([horseName, run]) => ({ horseName, run }));
    const winnerRow = list.find((x) => String(x.run.finish) === '1') || null;
    const others = list.filter((x) => x !== winnerRow);
    const fromOthers = one(others.map((x) => String(x.run.winnerName || '')).filter((n) => !/^\(/.test(n)));
    if (others.length && fromOthers === null) continue; // 他の馬の行で勝ち馬の名前が揃わない年は載せない
    const winner = winnerRow ? winnerRow.horseName : fromOthers;
    if (!winner || (winnerRow && fromOthers && fromOthers !== winner)) continue;
    const secondFromWinner = winnerRow ? String(winnerRow.run.winnerName || '').match(/^\((.+)\)$/)?.[1] || null : null;
    const secondRow = list.find((x) => String(x.run.finish) === '2');
    rows.push({
      year: Number(date.slice(0, 4)),
      date,
      winner,
      second: secondFromWinner || secondRow?.horseName || null,
      winnerPopularity: winnerRow ? posInt(winnerRow.run.popularity) : null,
      jockey: winnerRow?.run.jockey || null,
      time: winnerRow?.run.time || null,
      trackCondition: one(list.map((x) => x.run.trackCondition)),
      entryCount: posInt(one(list.map((x) => x.run.entryCount))),
      source: one(list.map((x) => x.run.source)),
    });
  }
  return rows.sort((a, b) => b.year - a.year);
}

/**
 * 過去の結果から言える事実（数えたものだけ）。
 * @returns {{ years:number, from:number|null, to:number|null, repeatWinners:Array<{winner:string, years:number[]}>, fastest:object|null }}
 */
export function summarizeTokyoDaishotenHistory(rows) {
  const list = Array.isArray(rows) ? rows : [];
  const wins = new Map();
  for (const r of list) {
    if (!wins.has(r.winner)) wins.set(r.winner, []);
    wins.get(r.winner).push(r.year);
  }
  const repeatWinners = [...wins.entries()]
    .filter(([, ys]) => ys.length > 1)
    .map(([winner, ys]) => ({ winner, years: [...ys].sort((a, b) => a - b) }));
  const timed = list.filter((r) => /^\d:\d{2}\.\d$/.test(String(r.time || '')));
  const fastest = timed.length ? [...timed].sort((a, b) => (a.time < b.time ? -1 : a.time > b.time ? 1 : 0))[0] : null;
  const years = list.map((r) => r.year);
  return {
    years: list.length,
    from: years.length ? Math.min(...years) : null,
    to: years.length ? Math.max(...years) : null,
    repeatWinners,
    fastest,
  };
}
