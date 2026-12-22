/**
 * monthToDateRecovery.js — 月間累積回収率（MK 2026-12-09「KI も AK と同じにする」）
 *
 * 正本: docs/decisions.md「2026-12-09 — 日別・最新の開催日の回収率を月間累積回収率にする（MK 指示・AK と同じ仕様）」
 *
 * 日別に出す回収率は、その日だけの値ではなく「月初からその開催日までの払戻合計 ÷ 投資合計 × 100」。
 * 月が変わると月初から積み上げ直す。最新の開催日の値 = その月の「月間回収率」（実績の月ページ上部）と同じ式・同じ値。
 * archive のエントリ（betAmount / totalPayout）を読むだけで、archive の再計算・書き換えはしない。
 */

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * date と同じ月で、date 以前（date を含む）の開催日の投資・払戻の合計。
 * 該当なし・投資 0 は null。
 */
export function monthToDateSums(entries, date) {
  if (typeof date !== 'string' || !DATE_RE.test(date)) return null;
  const ym = date.slice(0, 7);
  let betAmount = 0;
  let totalPayout = 0;
  let days = 0;
  for (const e of Array.isArray(entries) ? entries : []) {
    if (typeof e?.date !== 'string' || e.date.slice(0, 7) !== ym || e.date > date) continue;
    betAmount += Number(e.betAmount) || 0;
    totalPayout += Number(e.totalPayout) || 0;
    days += 1;
  }
  if (days === 0 || betAmount <= 0) return null;
  return { betAmount, totalPayout, days };
}

/** 月間累積回収率（丸める前の %）。算出できなければ null。 */
export function monthToDateRate(entries, date) {
  const s = monthToDateSums(entries, date);
  return s ? (s.totalPayout / s.betAmount) * 100 : null;
}

/** 最新の開催日のエントリ（date の最大）。無ければ null。 */
export function latestEntry(entries) {
  let latest = null;
  for (const e of Array.isArray(entries) ? entries : []) {
    if (typeof e?.date !== 'string' || !DATE_RE.test(e.date)) continue;
    if (!latest || e.date > latest.date) latest = e;
  }
  return latest;
}
