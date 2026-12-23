/** report.js — お客様の条件からレポートの中身（表示用の値）を作る純関数。正本: docs/ONEDAY.md §3 */
import { buildPlan, STYLES, TICKETS, mixFor } from './engine.js';
import { eligibleRaces } from './product.js';

const ROLE = { wide: '当たりの土台', umaren: '軸どうしの本線', umatan: '着順までねらう本線', sanrenpuku: '配当を伸ばす' };

/** 3 着以内の見込み（上位 3 着の並びの確率の合計）。 */
function top3Probs(probs) {
  const out = new Map(probs.map((x) => [x.number, x.p]));
  const add = (n, v) => out.set(n, out.get(n) + v);
  for (const a of probs) for (const b of probs) {
    if (a === b) continue;
    const ab = (a.p * b.p) / (1 - a.p); add(b.number, ab);
    for (const c of probs) if (c !== a && c !== b) add(c.number, (ab * c.p) / Math.max(1e-9, 1 - a.p - b.p));
  }
  return out;
}

function reasonFor(styleId, probs, custom) {
  const top3 = Math.round(probs.slice(0, 3).reduce((s, x) => s + x.p, 0) * 100);
  if (custom) return `ご指定のレース。勝つ見込みは上位3頭で合わせて${top3}%です。`;
  return STYLES[styleId].pick === 'open'
    ? `勝つ見込みは上位3頭で${top3}%。力が接近していて、伏兵まで届くレースとして選びました。`
    : `勝つ見込みが上位3頭に${top3}%集まり、軸を立てやすいレースとして選びました。`;
}

export function buildReport(day, { order, atMs }, textsOf) {
  const plan = buildPlan(eligibleRaces(day.date, day.races, atMs), order);
  if (!plan || !plan.races.length) return null;
  return {
    date: day.date, venueName: day.venueName, style: order.style, styleLabel: STYLES[order.style].label, styleLead: STYLES[order.style].lead,
    budget: order.budget, yen: plan.yen, custom: order.raceNumbers.length > 0,
    tickets: mixFor(order.style, order.tickets).map((m) => TICKETS[m.type].label),
    races: plan.races.map(({ race, probs, groups, yen }) => {
      const t = textsOf(race, day.featureScores); const top3 = top3Probs(probs); const info = race.raceInfo;
      const horse = new Map(race.horses.map((h) => [h.horseNumber, h]));
      return {
        number: info.raceNumber, name: info.raceName, startTime: info.startTime, distance: info.distance, field: race.horses.length, yen,
        reason: reasonFor(order.style, probs, order.raceNumbers.length > 0), outlook: t.outlook, pace: t.pace,
        key: probs.slice(0, 3).map((x) => ({ number: x.number, name: horse.get(x.number)?.horseName || '', win: Math.round(x.p * 100) })),
        groups: groups.map((g) => ({ ...g, role: ROLE[g.type], yen: g.bets.reduce((s, b) => s + b.yen, 0), sep: TICKETS[g.type].ordered ? '→' : '-' })),
        horses: probs.map((x) => ({
          number: x.number, name: horse.get(x.number)?.horseName || '', jockey: horse.get(x.number)?.jockey || '',
          win: Math.round(x.p * 100), top3: Math.min(99, Math.round(top3.get(x.number) * 100)), style: t.style(x.number), text: t.horse(x.number),
        })),
      };
    }),
  };
}
