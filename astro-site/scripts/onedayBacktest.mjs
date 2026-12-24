/** ワンデイプランの開催日単位の検証（南関 / 中央）。正本: docs/ONEDAY.md §4
 *  node scripts/onedayBacktest.mjs <keiba-data-shared の path> [nankan|jra] [--write]
 *  レースはおまかせの 3 つ（中央は全場から）・予算 3 万円。確定した払戻表で判定し、取消の馬を含む買い目は返還として除く。 */
import { existsSync, readdirSync, readFileSync, writeFileSync, mkdirSync } from 'node:fs';
import { join } from 'node:path';
import { buildPlan, winProbabilities, raceKey, STYLES } from '../src/lib/oneday/engine.js';
import { buildPreview, PREVIEW_DAYS, SAMPLE_ORDER } from '../src/lib/oneday/proof.js';
import { dayBySlug, jraShape, raceTexts } from '../src/lib/oneday/raceDay.js';
import { buildReport } from '../src/lib/oneday/report.js';

const kds = process.argv[2]; const market = process.argv.includes('jra') ? 'jra' : 'nankan'; const BUDGET = 30000;
/** 案内ページに載せている期間の終わり。伸ばすときは画面の数字と一緒に確かめてから変える。 */
const TO = { nankan: '2026-12-22', jra: '2026-12-20' }[market];
const names = { ooi: '大井', funabashi: '船橋', kawasaki: '川崎', urawa: '浦和' };
const jsonIn = (dir) => readdirSync(dir, { recursive: true }).filter((f) => f.endsWith('.json')).sort().map((f) => join(dir, f));
const read = (f) => JSON.parse(readFileSync(f));
const pay = new Map(); const nums = (s) => String(s).match(/\d+/g).map(Number);
/** 🔴 着順の項目名は時期で違う: 中央は 2026-04-25 まで rank・以降 position、南関は rank。片方だけ読むと結果のあるレースを落とす。 */
const placeOf = (x) => Number(x.position ?? x.rank);
for (const f of jsonIn(join(kds, market, 'results/2026'))) {
  const d = read(f);
  for (const r of d.races || []) {
    const t = {};
    for (const k of ['wide', 'umaren', 'umatan', 'sanrenpuku']) t[k] = new Map((r.payouts?.[k] || []).map((x) => {
      const h = nums(x.combination); return [(k === 'umatan' ? h : h.sort((a, b) => a - b)).join('-'), Number(String(x.payout).replace(/\D/g, ''))];
    }));
    pay.set(`${d.date}|${r.venue || d.venue}|${Number(r.raceNumber)}`, { t, ran: new Set((r.results || []).map((x) => Number(x.number))), win: (r.results || []).filter((x) => placeOf(x) === 1).map((x) => Number(x.number)) });
  }
}
const days = []; const lost = [];
const add = (date, v, all) => {
  const out = (r) => pay.get(`${date}|${r.raceInfo.place || v}|${r.raceInfo.raceNumber}`);
  const races = all.filter((r) => out(r)?.win.length); for (const r of all) if (!races.includes(r)) lost.push(`${date} ${r.raceInfo.place || v}${r.raceInfo.raceNumber}R`);
  if (races.length >= 8) days.push({ date, v, races, out });
};
if (market === 'nankan') for (const f of readdirSync('src/data/predictions').filter((x) => /^2026-.*\.json$/.test(x)).sort()) { if (f.slice(0, 10) <= TO) add(f.slice(0, 10), names[f.slice(11, -5)], read(join('src/data/predictions', f)).predictions || []); }
else for (const f of jsonIn('src/data/predictions/jra/2026')) {
  const d = read(f); if (d.date > TO) continue;
  const s = jraShape({ date: d.date, venues: (d.venues || []).map((v) => ({ venueName: v.venue, data: { predictions: v.predictions } })) }); add(d.date, null, s.races);
}
console.log(`結果の無いレース ${lost.length}`, lost.slice(0, 40).join(' '));
const ll = {}; for (const b of [0.6, 0.8, 0.95, 1.1, 1.3]) { let s = 0, n = 0; for (const d of days) if (d.date < '2026-09-01') for (const r of d.races) { const w = d.out(r).win[0]; const q = winProbabilities(r.horses, b).find((x) => x.number === w); if (q) { s -= Math.log(q.p); n++; } } ll[b] = (s / n).toFixed(4); }
console.log('開催日', days.length, days[0].date, days.at(-1).date, 'β別の対数損失', ll);
const q = (a, p) => a[Math.min(a.length - 1, Math.floor(a.length * p))];
const record = { from: '2026-09-01', budget: BUDGET, styles: {}, best: {} };
const BEST_DAYS = 3; // 案内ページの事例。払戻額の高い順に機械的に選ぶ（手で選ばない）
for (const style of Object.keys(STYLES)) for (const [nm, a, b] of [['1〜8月', '2026-01', '2026-09'], ['9〜12月', '2026-09', '2027']]) {
  const rows = [];
  for (const d of days.filter((x) => x.date >= a && x.date < b)) {
    const plan = buildPlan(d.races, { style, budget: BUDGET }); let ret = 0, hits = 0, stake = 0, hr = 0; const won = [];
    for (const r of plan.races) {
      const o = d.out(r.race); const place = r.race.raceInfo.place; let one = 0;
      for (const g of r.groups) for (const t of g.bets) {
        if (t.horses.some((h) => !o.ran.has(h))) continue; // 取消は返還（購入に数えない）
        stake += t.yen; const x = o.t[g.type].get(t.horses.join('-')); if (x) { one++; hits++; ret += (x * t.yen) / 100; won.push({ race: r.race.raceInfo.raceNumber, ...(place && { place }), type: g.type, horses: t.horses, yen: t.yen, pay: x, ret: (x * t.yen) / 100 }); }
      }
      if (one) hr++;
    }
    const v = d.v || [...new Set([...plan.races].sort((x, y) => raceKey(x.race) - raceKey(y.race)).map((r) => r.race.raceInfo.place))].join('・');
    rows.push({ date: d.date, v, ret, stake, hits, hr, won });
  }
  if (a === '2026-09') {
    record.styles[style] = rows.map((x) => [x.date, x.v, x.hr, x.hits, x.stake, x.ret]);
    record.best[style] = [...rows].sort((x, y) => y.ret - x.ret || x.date.localeCompare(y.date)).slice(0, BEST_DAYS)
      .map((x) => ({ date: x.date, v: x.v, races: x.hr, hits: x.hits, stake: x.stake, ret: x.ret, won: x.won }));
  }
  const R = rows.map((x) => x.ret).sort((x, y) => x - y); const S = rows.reduce((s, x) => s + x.stake, 0); const T = R.reduce((s, x) => s + x, 0);
  console.log(`${STYLES[style].label} ${nm} ${rows.length}日 的中した日${rows.filter((x) => x.hits).length} 3R全的中${rows.filter((x) => x.hr === 3).length} 平均的中${(rows.reduce((s, x) => s + x.hits, 0) / rows.length).toFixed(1)}本 プラスの日${rows.filter((x) => x.ret > x.stake).length} 29,800円も超えた日${rows.filter((x) => x.ret > x.stake + 29800).length} 払戻 中央${q(R, .5) | 0} 上位25%${q(R, .75) | 0} 最高${R.at(-1) | 0} 払戻計/購入計${(T / S * 100).toFixed(1)}%`);
}
if (process.argv.includes('--write')) {
  const dir = market === 'jra' ? 'src/data/oneday/jra' : 'src/data/oneday'; if (!existsSync(dir)) mkdirSync(dir, { recursive: true });
  const put = (f, x) => writeFileSync(join(dir, f), JSON.stringify(x)); const at = PREVIEW_DAYS[market]; const day = dayBySlug(at.slug);
  put('record.json', record); put('preview.json', buildPreview(day)); put('sample.json', buildReport(day, { order: SAMPLE_ORDER, atMs: at.atMs }, raceTexts));
}
