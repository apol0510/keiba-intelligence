/** ワンデイプランの開催日単位の検証。正本: docs/ONEDAY.md §4
 *  node scripts/onedayBacktest.mjs <keiba-data-shared の path> [--write]（--write で src/data/oneday/record.json を作り直す）
 *  レースはおまかせの 3 つ・予算 3 万円。確定した払戻表で判定し、取消の馬を含む買い目は返還として除く。 */
import { readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildPlan, winProbabilities, STYLES } from '../src/lib/oneday/engine.js';
import { buildPreview, PREVIEW_DAY, SAMPLE_ORDER } from '../src/lib/oneday/proof.js';
import { dayBySlug, raceTexts } from '../src/lib/oneday/raceDay.js';
import { buildReport } from '../src/lib/oneday/report.js';

const kds = process.argv[2]; const BUDGET = 30000;
const names = { ooi: '大井', funabashi: '船橋', kawasaki: '川崎', urawa: '浦和' };
const pay = new Map();
const nums = (s) => String(s).match(/\d+/g).map(Number);
for (const m of readdirSync(join(kds, 'nankan/results/2026'))) for (const f of readdirSync(join(kds, 'nankan/results/2026', m))) {
  if (!f.endsWith('.json')) continue;
  const d = JSON.parse(readFileSync(join(kds, 'nankan/results/2026', m, f)));
  for (const r of d.races || []) {
    const t = {};
    for (const k of ['wide', 'umaren', 'umatan', 'sanrenpuku']) t[k] = new Map((r.payouts?.[k] || []).map((x) => {
      const h = nums(x.combination); return [(k === 'umatan' ? h : h.sort((a, b) => a - b)).join('-'), Number(String(x.payout).replace(/\D/g, ''))];
    }));
    const ran = new Set((r.results || []).map((x) => Number(x.number)));
    pay.set(`${d.date}|${r.venue || d.venue}|${Number(r.raceNumber)}`, { t, ran, win: (r.results || []).filter((x) => String(x.rank) === '1').map((x) => Number(x.number)) });
  }
}
const days = [];
for (const f of readdirSync('src/data/predictions').filter((x) => /^2026-.*\.json$/.test(x)).sort()) {
  const d = JSON.parse(readFileSync(join('src/data/predictions', f))); const date = f.slice(0, 10); const v = names[f.slice(11, -5)];
  const races = (d.predictions || []).filter((r) => pay.get(`${date}|${v}|${r.raceInfo.raceNumber}`)?.win.length);
  if (races.length >= 8) days.push({ date, v, races });
}
let ll = {}; for (const b of [0.6, 0.8, 0.95, 1.1, 1.3]) { let s = 0, n = 0; for (const d of days) if (d.date < '2026-09-01') for (const r of d.races) { const w = pay.get(`${d.date}|${d.v}|${r.raceInfo.raceNumber}`).win[0]; const q = winProbabilities(r.horses, b).find((x) => x.number === w); if (q) { s -= Math.log(q.p); n++; } } ll[b] = (s / n).toFixed(4); }
console.log('開催日', days.length, days[0].date, days.at(-1).date, 'β別の対数損失', ll);
const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const record = { from: '2026-09-01', budget: BUDGET, styles: {}, best: {} };
const BEST_DAYS = 3; // 案内ページの事例。払戻額の高い順に機械的に選ぶ（手で選ばない）
for (const style of Object.keys(STYLES)) for (const [nm, a, b] of [['1〜8月', '2026-01', '2026-09'], ['9〜12月', '2026-09', '2027']]) {
  const rows = [];
  for (const d of days.filter((x) => x.date >= a && x.date < b)) {
    const plan = buildPlan(d.races, { style, budget: BUDGET }); let ret = 0, hits = 0, stake = 0, hr = 0; const won = [];
    for (const r of plan.races) {
      const o = pay.get(`${d.date}|${d.v}|${r.race.raceInfo.raceNumber}`); let one = 0;
      for (const g of r.groups) for (const t of g.bets) {
        if (t.horses.some((h) => !o.ran.has(h))) continue; // 取消は返還（購入に数えない）
        stake += t.yen; const x = o.t[g.type].get(t.horses.join('-')); if (x) { one++; hits++; ret += (x * t.yen) / 100; won.push({ race: r.race.raceInfo.raceNumber, type: g.type, horses: t.horses, yen: t.yen, pay: x, ret: (x * t.yen) / 100 }); }
      }
      if (one) hr++;
    }
    rows.push({ date: d.date, v: d.v, ret, stake, hits, hr, won });
  }
  if (a === '2026-09') {
    record.styles[style] = rows.map((x) => [x.date, x.v, x.hr, x.hits, x.stake, x.ret]);
    record.best[style] = [...rows].sort((x, y) => y.ret - x.ret || x.date.localeCompare(y.date)).slice(0, BEST_DAYS)
      .map((x) => ({ date: x.date, v: x.v, races: x.hr, hits: x.hits, stake: x.stake, ret: x.ret, won: x.won }));
  }
  const R = rows.map((x) => x.ret).sort((x, y) => x - y); const S = rows.reduce((s, x) => s + x.stake, 0); const T = R.reduce((s, x) => s + x, 0);
  console.log(`${STYLES[style].label} ${nm} ${rows.length}日 的中した日${(rows.filter((x) => x.hits).length / rows.length * 100).toFixed(0)}% 3R全的中${(rows.filter((x) => x.hr === 3).length / rows.length * 100).toFixed(0)}% 平均的中${(rows.reduce((s, x) => s + x.hits, 0) / rows.length).toFixed(1)}本 プラスの日${(rows.filter((x) => x.ret > x.stake).length / rows.length * 100).toFixed(0)}% 29,800円も超えた日${(rows.filter((x) => x.ret > x.stake + 29800).length / rows.length * 100).toFixed(1)}% 払戻/3万円予算 中央${q(R, .5) | 0} 上位25%${q(R, .75) | 0} 上位10%${q(R, .9) | 0} 最高${R.at(-1) | 0} 払戻計/購入計${(T / S * 100).toFixed(1)}%`);
}
if (process.argv[3] === '--write') { mkdirSync('src/data/oneday', { recursive: true }); writeFileSync('src/data/oneday/record.json', JSON.stringify(record));
  const pd = days.find((d) => d.date === PREVIEW_DAY.date); const src = JSON.parse(readFileSync(join('src/data/predictions', `${PREVIEW_DAY.slug}.json`)));
  writeFileSync('src/data/oneday/preview.json', JSON.stringify(buildPreview({ date: pd.date, venueName: pd.v, races: src.predictions })));
  writeFileSync('src/data/oneday/sample.json', JSON.stringify(buildReport(dayBySlug(PREVIEW_DAY.slug), { order: SAMPLE_ORDER, atMs: PREVIEW_DAY.atMs }, raceTexts))); }
