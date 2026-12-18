/**
 * jraCornerEnrich.mjs — 中央の過去走（horseHistories の history）に、keiba-data-shared の確定成績（jra/results）の
 * 通過順（cornerPass）と上がり 3F（lastFurlong）を付ける。
 *
 * 中央の horseHistories（jra-official）には通過順・上がりが無く、中央の出馬表で脚質・展開予想・上がり比較が出せなかった
 * （2026-11-28 のお問い合わせ「無料会員に登録したが展開予想が見られない」）。確定成績には全馬の通過順と上がりがある。
 *   - 照合: 開催日 × 競馬場 × 馬名（同じ日に同じ馬は 1 走だけ）。合わない走は何も付けない（推測で埋めない）
 *   - 対象: 出走日より前の新しい 5 走のうち、中央・2026-02 以降の走だけ（海外・地方の走は確定成績が無い）
 *   - 既に値がある項目は上書きしない
 */

const VENUE_CODE = Object.freeze({
  東京: 'TOK', 中山: 'NAK', 京都: 'KYO', 阪神: 'HAN', 中京: 'CHU', 新潟: 'NII', 福島: 'FKS', 小倉: 'KOK', 札幌: 'SAP', 函館: 'HKD',
});

/** keiba-data-shared の中央の確定成績がそろう最初の日（これより前の走は読まない） */
export const FIRST_RESULTS_DATE = '2026-02-01';

/** 馬名の照合キー（空白と外国産・地方の印を除く） */
export function horseNameKey(name) {
  return typeof name === 'string' ? name.replace(/[\s　]/g, '').replace(/^[(（[［]?[外地市][)）\]］]/, '').replace(/^海(?=[ァ-ヶー])/, '') : '';
}

/** 確定成績の 1 頭 → { passingOrder, last3f }。値が使えなければ null の項目 */
export function cornerFieldsOf(result) {
  const cp = Array.isArray(result?.cornerPass) ? result.cornerPass.map((v) => String(v).trim()) : [];
  const passingOrder = cp.length && cp.every((v) => /^\d{1,2}$/.test(v)) ? cp.join('-') : null;
  const f = Number.parseFloat(String(result?.lastFurlong ?? ''));
  const last3f = Number.isFinite(f) && f > 30 && f < 50 ? f.toFixed(1) : null;
  return { passingOrder, last3f };
}

/**
 * @param {object} historiesJson jra/horseHistories の 1 会場分（破壊的に書き換える）
 * @param {(path: string) => Promise<object|null>} fetchResults keiba-data-shared のファイルを読む（無ければ null）
 * @param {{ date: string }} opts 出走日（これより前の走だけ）
 * @returns {Promise<{ runs: number, matched: number, files: number }>}
 */
export async function enrichHistoriesWithCorners(historiesJson, fetchResults, { date, maxRuns = 5 }) {
  const memo = new Map();
  const load = async (runDate, code) => {
    const path = `jra/results/${runDate.slice(0, 4)}/${runDate.slice(5, 7)}/${runDate}-${code}.json`;
    if (!memo.has(path)) {
      memo.set(path, (async () => {
        let json = null;
        try { json = await fetchResults(path); } catch { json = null; }
        const byName = new Map();
        for (const r of json?.races ?? []) for (const x of r?.results ?? []) {
          const k = horseNameKey(x?.name);
          if (k) byName.set(k, x);
        }
        return json ? byName : null;
      })());
    }
    return memo.get(path);
  };
  let runs = 0;
  let matched = 0;
  for (const h of Object.values(historiesJson?.horses ?? {})) {
    const key = horseNameKey(h?.horseName);
    // 表示（過去 5 走・脚質）に使う、出走日より前の新しい 5 走だけ（取込の API 呼び出しを抑える）
    const recent = (Array.isArray(h?.history) ? h.history : [])
      .filter((run) => typeof run?.date === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(run.date) && run.date < date)
      .sort((a, b) => b.date.localeCompare(a.date))
      .slice(0, maxRuns);
    for (const run of recent) {
      const code = VENUE_CODE[run?.venue];
      if (!key || !code || run.date < FIRST_RESULTS_DATE) continue;
      runs++;
      const byName = await load(run.date, code);
      const x = byName?.get(key);
      if (!x) continue;
      const { passingOrder, last3f } = cornerFieldsOf(x);
      if (passingOrder && !run.passingOrder) run.passingOrder = passingOrder;
      if (last3f && !run.last3f) run.last3f = last3f;
      if (passingOrder || last3f) matched++;
    }
  }
  return { runs, matched, files: [...memo.keys()].length };
}
