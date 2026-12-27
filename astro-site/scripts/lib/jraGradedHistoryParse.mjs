/**
 * jraGradedHistoryParse.mjs — JRA 公式の重賞レース一覧・成績ページの HTML を読む（純関数）
 *
 * 🔴 読めない項目があれば例外にする（推測で埋めない）。
 */
const text = (html) => String(html ?? '')
  .replace(/<!--[\s\S]*?-->/g, '')
  .replace(/<[^>]*>/g, '')
  .replace(/&#8544;/g, 'I').replace(/&#8545;/g, 'II').replace(/&#8546;/g, 'III').replace(/&nbsp;/g, ' ')
  .replace(/[\s\u3000]+/g, ' ')
  .trim();

const cell = (row, cls) => text(row.match(new RegExp(`<td[^>]*class="${cls}"[^>]*>([\\s\\S]*?)</td>`))?.[1]);
const rowsOf = (html) => html.replace(/<!--[\s\S]*?-->/g, '').match(/<tr[\s>][\s\S]*?<\/tr>/g) || [];
const SURFACE = { 芝: '芝', ダ: 'ダート', ダート: 'ダート' };

/** 重賞レース一覧（jyusyo.html）→ 1 レース 1 件。 */
export function parseJyusyoIndex(html, year) {
  const out = [];
  for (const row of rowsOf(html)) {
    const d = cell(row, 'date').match(/^(\d{1,2})月(\d{1,2})日/);
    const course = cell(row, 'course').match(/^(芝|ダート|ダ)\s*([\d,]+)/);
    if (!d || !course) continue; // 見出し・障害レース
    out.push({
      year,
      date: `${year}-${d[1].padStart(2, '0')}-${d[2].padStart(2, '0')}`,
      name: text(row.match(/<td[^>]*class="race"[^>]*>([\s\S]*?)<\/td>/)?.[1].replace(/<span class="grade_icon[\s\S]*?<\/span>/, '')),
      venue: cell(row, 'place'),
      surface: SURFACE[course[1]],
      distance: Number(course[2].replace(/,/g, '')),
      winner: cell(row, 'winner'),
      path: row.match(/href="(\/datafile\/seiseki\/replay\/\d{4}\/\d+\.html)"/)?.[1] || null,
    });
  }
  return out;
}

/** 成績表の 1 行。2019 年以降は class 名、2018 年以前は列の順（15 列）で読む。 */
function horseRow(row) {
  if (/<td[^>]*class="horse"/.test(row)) {
    return ['place', 'horse', 'jockey', 'time', 'pop'].map((c) => cell(row, c));
  }
  const cells = (row.match(/<td[^>]*>[\s\S]*?<\/td>/g) || []).map(text);
  return cells.length === 15 && /^(\d+|中止|失格|取消|除外)/.test(cells[0]) ? [0, 3, 7, 8, 14].map((i) => cells[i]) : null;
}

/** 1 レースの成績ページ → 馬場状態と全馬の着順。騎手名の空白・全角は年で違うのでそろえる。 */
export function parseRaceResult(html) {
  const src = html.replace(/<!--[\s\S]*?-->/g, '');
  const trackCondition = text(src.match(/<li class="(?:turf|durt|dirt)">[\s\S]*?<span class="txt">([\s\S]*?)<\/span>/)?.[1])
    || text(src.match(/天候：[^<]*?(?:芝|ダート)：\s*(良|稍重|重|不良)/)?.[1]);
  const horses = [];
  for (const row of rowsOf(src)) {
    const r = horseRow(row);
    if (!r || !r[0] || !r[1]) continue;
    const [place, horse, jockey, time, pop] = r;
    horses.push({
      finish: /^\d+$/.test(place) ? Number(place) : null,
      status: place,
      horse,
      jockey: jockey.normalize('NFKC').replace(/\s+/g, ''),
      time,
      popularity: /^\d+$/.test(pop) ? Number(pop) : null,
    });
  }
  return { trackCondition, horses };
}

/** 一覧の 1 件と成績ページから、JSON の 1 行を作る。 */
export function toHistoryRow(entry, result) {
  const at = (n) => result.horses.filter((h) => h.finish === n);
  const names = (n) => at(n).map((h) => h.horse).join('・') || null;
  const starters = result.horses.filter((h) => !/取消|除外/.test(h.status));
  const favorite = starters.find((h) => h.popularity === 1);
  const row = {
    year: entry.year,
    date: entry.date,
    venue: entry.venue,
    surface: entry.surface,
    distance: entry.distance,
    // 1 着同着の年は 2 頭以上（2 着は無し）
    winners: at(1).map((h) => ({ horse: h.horse, popularity: h.popularity, jockey: h.jockey })),
    time: at(1)[0]?.time,
    second: names(2),
    third: names(3),
    favoriteFinish: favorite?.finish ?? null, // 競走中止などで着順が無ければ null
    trackCondition: result.trackCondition,
    entryCount: starters.length,
  };
  const where = `${entry.year} ${entry.name}`;
  const top3 = result.horses.filter((h) => h.finish && h.finish <= 3).length;
  if (row.winners.length === 0 || top3 < 3) throw new Error(`${where}: 1〜3 着が読めない`);
  if (!row.winners.some((w) => entry.winner.includes(w.horse))) throw new Error(`${where}: 勝ち馬が一覧と成績ページで違う（${entry.winner} / ${row.winners.map((w) => w.horse).join('・')}）`);
  if (row.winners.some((w) => !w.popularity || !w.jockey) || !/^\d:\d{2}\.\d$/.test(row.time)) throw new Error(`${where}: 勝ち馬の人気・騎手・タイムが読めない`);
  if (!favorite) throw new Error(`${where}: 1番人気が読めない`);
  if (!/^(良|稍重|重|不良)$/.test(row.trackCondition)) throw new Error(`${where}: 馬場状態が読めない（${row.trackCondition}）`);
  return row;
}
