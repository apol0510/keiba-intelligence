/**
 * 中央の無料予想（最新開催日）の詳細パネルを、開いた時に読み込む（2026-12-05）。
 *
 * 背景: /free-prediction/jra は 3 場 36 レース・約 470 頭の詳細パネル（閉じた状態）を
 *   毎回 SSR していた。本番 12-05 で HTML 2.65MB のうち 1.82MB（68%）がパネルで、
 *   TTFB 1.4〜2.1 秒（南関 1.0〜1.5 秒・/pricing 0.7 秒）。
 *   パネルは SSR せず、レースごとの静的フラグメント（prerender・CDN 配信・Netlify Function 不使用）
 *   から、行を開いた時に差し込む。
 *
 * 🔴 差し込むのは **無料の見え方（showBetting=false）だけ**。HorseDetailPanel が view で変えるのは
 *    AI指数のモザイク（showMarks）だけなので、未登録（g）と無料会員以上（m）の 2 種を作る。
 *    有料の見え方（実数の AI指数）は静的ファイルにしない（URL を知れば誰でも読めるため）。
 * 🔴 対象は最新開催日のページ（/free-prediction/jra）だけ。日付別ページ・南関・有料ページは従来どおり。
 * 🔴 `?full=1` は従来どおりパネルを SSR する（読み込み失敗時の戻り先・本番の一致確認に使う）。
 */
import { venueCodeFromName } from '../../utils/loadFeatureScores.js';

/** フラグメントの置き場所（sitemap の EXCLUDED_PREFIXES '/free-prediction/jra/detail' の下）。 */
export const DETAIL_PANEL_BASE = '/free-prediction/jra/detail/panel';

/** フラグメントの描画に使う view（HorseDetailPanel が参照するのは showMarks・showBetting だけ）。 */
export const DETAIL_PANEL_VIEWS = Object.freeze({
  g: Object.freeze({ tier: 'guest', showMarks: false, showBetting: false, authenticated: false }),
  m: Object.freeze({ tier: 'free', showMarks: true, showBetting: false, authenticated: true }),
});

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/** 最新開催日の中央無料予想ページか（末尾スラッシュあり / なし）。 */
export function isDeferredDetailPage(pathname) {
  return /^\/free-prediction\/jra\/?$/.test(String(pathname || ''));
}

/**
 * view → フラグメントの種類。有料の見え方（showBetting）は null＝差し込まない。
 * @returns {'g'|'m'|null}
 */
export function detailPanelVariant(view) {
  if (!view || view.showBetting) return null;
  return view.showMarks ? 'm' : 'g';
}

/**
 * レース 1 本ぶんのフラグメントの slug。作れなければ null（＝従来どおり SSR）。
 * Netlify の pretty_urls は小文字・末尾スラッシュに寄せるため、小文字で作る。
 */
export function detailPanelSlug(raceInfo, variant) {
  const date = raceInfo?.date;
  const rn = raceInfo?.raceNumber;
  const code = venueCodeFromName('jra', raceInfo?.venue);
  if (!DATE_RE.test(String(date || '')) || !Number.isInteger(rn) || !code) return null;
  if (variant !== 'g' && variant !== 'm') return null;
  return `${date}-${code.toLowerCase()}-r${rn}-${variant}`;
}

/**
 * このページ・この view・このレースで、パネルを遅延にするなら取得先 URL を返す。しないなら null。
 */
export function detailPanelSrc({ pathname, search, view, raceInfo }) {
  if (!isDeferredDetailPage(pathname)) return null;
  if (new URLSearchParams(search || '').has('full')) return null;
  const slug = detailPanelSlug(raceInfo, detailPanelVariant(view));
  return slug ? `${DETAIL_PANEL_BASE}/${slug}/` : null;
}

/**
 * 出馬表の詳細行の id（RaceEntryTable の rowId と同じ作り方）。
 * raceKey は RaceNewspaper が `r${venue}${raceNumber}` で渡す。
 */
export function detailRowId(raceInfo, horseNumber, index) {
  const raceKey = `r${raceInfo?.venue ?? ''}${raceInfo?.raceNumber ?? ''}`;
  return `${raceKey}-h${horseNumber ?? index}`;
}
