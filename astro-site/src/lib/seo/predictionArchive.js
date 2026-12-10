/**
 * predictionArchive.js — 過去の無料予想（開催日の一覧）への入口
 *
 * 2026-12-10: 開催日ごとの無料予想（馬柱・過去走・AI 短評・展開予想）は南関 1 月〜・中央 2 月〜すべて公開しているが、
 * 一覧ページ（/free-prediction/{nankan,jra}/archive）へのリンクがサイト内に無く、URL を直接入れるしかなかった
 * （12-01 のお客様の「過去の展開予想は見られますか」・KAO ee348742）。
 * 最新の無料予想・開催日のページ・/free-prediction の各カードから、この一覧へ入れるようにする。
 * 🔴 リンクを出すだけ。予想・実績の表示には触れない。
 */
export const PREDICTION_ARCHIVE = Object.freeze({
  nankan: Object.freeze({ path: '/free-prediction/nankan/archive', label: '過去の南関予想（展開予想つき）を開催日から見る' }),
  jra: Object.freeze({ path: '/free-prediction/jra/archive', label: '過去の中央予想（展開予想つき）を開催日から見る' }),
});

/** @param {'nankan'|'jra'} category */
export function archiveFor(category) {
  const a = PREDICTION_ARCHIVE[category];
  if (!a) throw new Error(`unknown category: ${category}`);
  return a;
}
