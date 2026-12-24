/** proof.js — 案内ページの実績と見本の値を作る純関数（数字は必ず record.json から出す・手で書かない）。正本: docs/ONEDAY.md §4 */
import { STYLES, TICKETS } from './engine.js';
import { buildReport } from './report.js';
import { marketOf } from './product.js';

/** 案内ページの見本。/oneday/sample と同じ開催日・時刻（結果を見て選び直さない）。 */
export const PREVIEW_DAYS = Object.freeze({
  nankan: { date: '2026-12-22', slug: '2026-12-22-urawa', atMs: Date.parse('2026-12-22T10:00:00+09:00') },
  jra: { date: '2026-12-20', slug: '2026-12-20-jra', atMs: Date.parse('2026-12-20T08:00:00+09:00') },
});
export const SAMPLE_ORDER = Object.freeze({ style: 'balance', budget: 30000, tickets: [], raceNumbers: [] });

/** 買い方ごとのまとめ。rows は [開催日, 会場, 的中レース数, 的中本数, 購入額, 払戻額]。 */
export function styleStats(record, id) {
  const rows = record.styles[id]; const top = rows.reduce((a, b) => (b[5] > a[5] ? b : a));
  let run = 0, streak = 0;
  for (const r of rows) { run = r[3] > 0 ? run + 1 : 0; streak = Math.max(streak, run); }
  return {
    id, label: STYLES[id].label, lead: STYLES[id].lead, days: rows.length, streak,
    hitDays: rows.filter((r) => r[3] > 0).length, allDays: rows.filter((r) => r[2] === 3).length, twoDays: rows.filter((r) => r[2] >= 2).length,
    perDay: (rows.reduce((s, r) => s + r[3], 0) / rows.length).toFixed(1),
    over50k: rows.filter((r) => r[5] >= 50000).length,
    top: { date: top[0], v: top[1], stake: top[4], ret: top[5] }, from: rows[0][0], to: rows.at(-1)[0],
  };
}

/** 見本の 1 レースと、同じ開催日を 3 つの買い方で組んだときの違い。 */
export function buildPreview(day) { // day は raceDay.js の形（date・slug・venueName・races）
  const make = (style) => buildReport(day, { order: { ...SAMPLE_ORDER, style }, atMs: PREVIEW_DAYS[marketOf(day.slug)].atMs }, () => ({ outlook: '', pace: '', horse: () => '', style: () => '' }));
  const main = make(SAMPLE_ORDER.style); const r = main.races.at(-1);
  return {
    date: day.date, venueName: day.venueName, styleLabel: main.styleLabel, budget: main.budget, yen: main.yen,
    races: main.races.map((x) => ({ label: x.label, startTime: x.startTime, yen: x.yen })),
    race: { label: `${r.place}${r.number}R`, startTime: r.startTime, distance: r.distance, field: r.field, yen: r.yen, reason: r.reason, build: r.build,
      groups: r.groups.map((g) => ({ label: g.label, role: g.role, yen: g.yen, sep: g.sep, bets: g.bets })), horses: r.horses.slice(0, 5).map(({ number, name, win, top3 }) => ({ number, name, win, top3 })) },
    byStyle: Object.keys(STYLES).map((id) => {
      const p = make(id); const bets = p.races.flatMap((x) => x.groups.flatMap((g) => g.bets));
      return { id, label: p.styleLabel, lead: p.styleLead, races: p.races.map((x) => x.label), tickets: p.tickets, points: bets.length, min: Math.min(...bets.map((b) => b.yen)), max: Math.max(...bets.map((b) => b.yen)) };
    }),
  };
}
export const ticketLabel = (type) => TICKETS[type].label;
export const ticketSep = (type) => (TICKETS[type].ordered ? '→' : '-');
