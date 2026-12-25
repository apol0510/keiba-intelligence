/**
 * engine.js — ワンデイプラン（1 日 29,800 円）の専用プランを作る純関数
 *
 * 正本: docs/ONEDAY.md
 *
 * 入力は開催日の予想データとお客様の条件（買い方・予算・券種・レース）。同じ入力なら必ず同じ結果になる。
 * 🔴 通常版の買い目（bettingLines）・実績の計算には触れない。読むのは出走馬の評価（pt・役割）だけで、書き換えない。
 * 🔴 結果・払戻・オッズは読まない（未来情報を入れない）。
 */

export const TICKETS = Object.freeze({
  wide: { label: 'ワイド', size: 2, ordered: false },
  umaren: { label: '馬連', size: 2, ordered: false },
  umatan: { label: '馬単', size: 2, ordered: true },
  sanrenpuku: { label: '三連複', size: 3, ordered: false },
});

/** 買い方。mix は券種ごとの予算の割合、n は点数。pick は対象レースの選び方。 */
export const STYLES = Object.freeze({
  solid: { label: '堅実', lead: '当たりの本数を重ねる', pick: 'hit', mix: { wide: [0.6, 3], umaren: [0.4, 3] } },
  balance: { label: 'バランス', lead: '当たりと配当の両方をねらう', pick: 'hit', mix: { wide: [0.35, 3], umatan: [0.35, 4], sanrenpuku: [0.3, 4] } },
  dream: { label: '高配当', lead: '少ない当たりで大きくねらう', pick: 'open', mix: { umatan: [0.4, 6], sanrenpuku: [0.6, 8] } },
});

export const BUDGETS = Object.freeze([10000, 30000, 50000, 100000]);
export const RACE_COUNT = 3;
export const UNIT_YEN = 100;
/** 1 開催日の中でレースを一意に指す番号。南関は 1 場なのでレース番号、中央は全場から選ぶので raceDay.js が付けた key（場コード×100＋レース番号）。 */
export const raceKey = (race) => race.raceInfo.key ?? race.raceInfo.raceNumber;
/** 評価の差を勝つ見込みへ直す係数（2026-01〜08 の南関で推定・docs/ONEDAY.md §4） */
export const BETA = 1.1;

const round = (x, d = 4) => Math.round(x * 10 ** d) / 10 ** d;

/** 出走馬の評価 pt から勝つ見込みを作る。取消など評価の無い馬は除く。 */
export function winProbabilities(horses, beta = BETA) {
  const hs = (horses || []).filter((h) => Number.isInteger(h?.horseNumber) && Number.isFinite(h?.pt) && !h?.scratched);
  if (!hs.length) return [];
  const mean = hs.reduce((a, h) => a + h.pt, 0) / hs.length;
  const sd = Math.sqrt(hs.reduce((a, h) => a + (h.pt - mean) ** 2, 0) / hs.length) || 1;
  const e = hs.map((h) => Math.exp((beta * (h.pt - mean)) / sd));
  const total = e.reduce((a, b) => a + b, 0);
  return hs.map((h, i) => ({ number: h.horseNumber, p: e[i] / total }))
    .sort((a, b) => b.p - a.p || a.number - b.number);
}

/** 上位 3 着の並びの確率（Harville）。 */
function orderProb(p, a, b, c) {
  const ab = (p[a] * p[b]) / (1 - p[a]);
  return c === undefined ? ab : (ab * p[c]) / (1 - p[a] - p[b]);
}

const PERM3 = [[0, 1, 2], [0, 2, 1], [1, 0, 2], [1, 2, 0], [2, 0, 1], [2, 1, 0]];
function trioProb(p, t) {
  return PERM3.reduce((s, o) => s + orderProb(p, t[o[0]], t[o[1]], t[o[2]]), 0);
}

/** 券種ごとの候補（見込みの高い順）。 */
export function ticketCandidates(probs, type) {
  const p = Object.fromEntries(probs.map((x) => [x.number, x.p]));
  const nums = probs.map((x) => x.number);
  const top = nums.slice(0, 8);
  const out = [];
  for (let i = 0; i < top.length; i++) {
    for (let j = 0; j < top.length; j++) {
      if (i === j) continue;
      const [a, b] = [top[i], top[j]];
      if (type === 'umatan') out.push({ horses: [a, b], p: orderProb(p, a, b) });
      else if (i < j) {
        const horses = [a, b].sort((x, y) => x - y);
        if (type === 'umaren') out.push({ horses, p: orderProb(p, a, b) + orderProb(p, b, a) });
        if (type === 'wide') out.push({ horses, p: nums.reduce((s, c) => (c === a || c === b ? s : s + trioProb(p, [a, b, c])), 0) });
        if (type === 'sanrenpuku') {
          for (let k = j + 1; k < top.length; k++) out.push({ horses: [a, b, top[k]].sort((x, y) => x - y), p: trioProb(p, [a, b, top[k]]) });
        }
      }
    }
  }
  return out.sort((x, y) => y.p - x.p || x.horses.join('-').localeCompare(y.horses.join('-')));
}

/** 予算を 100 円単位で、見込みに応じて配る（合計は必ず予算と同じ・各点 100 円以上）。 */
export function allocate(units, weights) {
  if (!weights.length || units < weights.length) return weights.map((_, i) => (i < units ? 1 : 0));
  const total = weights.reduce((a, b) => a + b, 0) || 1;
  const rest = units - weights.length;
  const raw = weights.map((w) => (rest * w) / total);
  const base = raw.map(Math.floor);
  const left = rest - base.reduce((a, b) => a + b, 0);
  raw.map((r, i) => [r - base[i], i]).sort((a, b) => b[0] - a[0] || a[1] - b[1]).slice(0, left).forEach(([, i]) => { base[i] += 1; });
  return base.map((b) => b + 1);
}

/** 選んだ券種だけに割合を寄せる。買い方に無い券種を選んだときも均等な割合で入れる。 */
export function mixFor(styleId, tickets) {
  const style = STYLES[styleId];
  const wanted = (tickets?.length ? tickets : Object.keys(style.mix)).filter((t) => TICKETS[t]);
  const rows = wanted.map((t) => [t, ...(style.mix[t] || [1 / Object.keys(style.mix).length, t === 'sanrenpuku' ? 6 : 4])]);
  const total = rows.reduce((s, r) => s + r[1], 0);
  return rows.map(([type, w, n]) => ({ type, share: w / total, n }));
}

/** 1 レースの買い目と金額。 */
export function planRace(race, { style, yen, tickets }) {
  const probs = winProbabilities(race.horses);
  if (probs.length < 5) return null;
  const mix = mixFor(style, tickets);
  const shareUnits = allocate(Math.floor(yen / UNIT_YEN), mix.map((m) => m.share));
  const groups = mix.map((m, i) => {
    const bets = ticketCandidates(probs, m.type).slice(0, Math.min(m.n, shareUnits[i]));
    const units = allocate(shareUnits[i], bets.map((b) => Math.sqrt(b.p)));
    return { type: m.type, label: TICKETS[m.type].label, bets: bets.map((b, k) => ({ horses: b.horses, yen: units[k] * UNIT_YEN })) };
  }).filter((g) => g.bets.length);
  return { probs, groups, yen: groups.reduce((s, g) => s + g.bets.reduce((a, b) => a + b.yen, 0), 0) };
}

/** 買い方に合う順にレースを並べる（hit: 上位の馬が抜けている / open: 上位が競り合い相手が多い）。 */
export function rankRaces(races, styleId) {
  const pick = STYLES[styleId].pick;
  return races.map((race) => {
    const p = winProbabilities(race.horses);
    const top3 = p.slice(0, 3).reduce((s, x) => s + x.p, 0);
    return { race, score: pick === 'hit' ? top3 : p.length >= 10 ? 1 - top3 : -top3, n: p.length };
  }).filter((x) => x.n >= 5)
    .sort((a, b) => b.score - a.score || raceKey(a.race) - raceKey(b.race))
    .map((x) => x.race);
}

/** 発走の早い順に並べる（時刻が無いレースはレース番号順のまま）。 */
function startMinutes(race) { const m = /^(\d{1,2}):(\d{2})$/.exec(race.raceInfo.startTime || ''); return m ? m[1] * 60 + Number(m[2]) : 0; }

/** お客様 1 人ぶんの 1 日プラン。raceNumbers が空ならおまかせで選ぶ。 */
export function buildPlan(races, { style, budget, tickets = [], raceNumbers = [] }) {
  if (!STYLES[style]) throw new Error('unknown_style');
  const chosen = raceNumbers.length
    ? races.filter((r) => raceNumbers.includes(raceKey(r)))
    : rankRaces(races, style).slice(0, RACE_COUNT);
  if (!chosen.length) return null;
  const strength = chosen.map((r) => winProbabilities(r.horses).slice(0, 3).reduce((s, x) => s + x.p, 0));
  const units = allocate(Math.floor(budget / UNIT_YEN), strength);
  const plans = chosen.map((race, i) => ({ race, ...planRace(race, { style, yen: units[i] * UNIT_YEN, tickets }) }))
    .filter((x) => x.groups)
    .sort((a, b) => startMinutes(a.race) - startMinutes(b.race) || raceKey(a.race) - raceKey(b.race));
  return { style, budget, yen: plans.reduce((s, x) => s + x.yen, 0), races: plans.map((x) => ({ ...x, probs: x.probs.map((q) => ({ number: q.number, p: round(q.p) })) })) };
}
