/**
 * gradedMarks.js — 重賞の特設ページと登録画面に出す「印の公開の案内」と「重賞・メインの的中」（純関数）
 *
 * 正本: docs/measurements/SEARCH_HUBS_2026_12.md §11
 *
 * 🔴 印の案内は 3 通り。予想の JSON にレースがあるかだけで決める（公開前に「いま見られる」と書かない）。
 *    open     … 予想を公開済み。登録するとすぐ印を見られる
 *    upcoming … 開催日より前で、まだ予想が無い。開催前日の夜に公開する
 *    none     … 開催日を過ぎても予想が無い。レース名の案内は出さない
 * 🔴 的中は archive の isHit と umatan をそのまま読むだけ（競馬場別の入口 recentHitsForVenue と同じ）。率・収支は計算しない（2026-10-19 の固定）。
 */
import { formatRaceDate } from '../prediction/raceDayDate.js';

const DAY_MS = 86400000;
const shiftDate = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);
const jstDate = (now) => new Date(new Date(now).getTime() + 9 * 3600000).toISOString().slice(0, 10);

/** @returns {'open'|'upcoming'|'none'} */
export function gradedMarksPhase({ published, date }, now = new Date()) {
  if (published) return 'open';
  return jstDate(now) < date ? 'upcoming' : 'none';
}

/** 印を公開する日（開催日の前日）。「1月3日(日)の夜」 */
export const marksOpenLabel = (date) => `${formatRaceDate(shiftDate(date, -1))}の夜`;

const normalizeName = (s) => String(s || '').normalize('NFKC').replace(/\s+/g, ' ').trim();

// 南関の archive は「ゴールドカップ ＳⅠ」「全日本２歳優駿 ＪｐｎⅠ」のように格が付く
const NANKAN_GRADE_RE = /\s(?:G|Jpn|S)I{1,3}$/;
// 中央の archive には格が無いので、JRA の GI の名前で見分ける
const JRA_G1_RE = new RegExp([
  'フェブラリーステークス', '高松宮記念', '大阪杯', '桜花賞', '皐月賞', '天皇賞', 'NHKマイルカップ', 'ヴィクトリアマイル', '優駿牝馬', '東京優駿',
  '安田記念', '宝塚記念', 'スプリンターズステークス', '秋華賞', '菊花賞', 'エリザベス女王杯', 'マイルチャンピオンシップ', 'ジャパンカップ',
  'チャンピオンズカップ', '阪神ジュベナイルフィリーズ', '朝日杯フューチュリティステークス', 'ホープフルステークス', '有馬記念',
].map((n) => `^${n}`).join('|'));
const MAIN_RACE_NUMBER = 11;

/**
 * 直近の重賞の的中（新しい順）。足りない分は 11R の的中で埋める。不的中・配当不明は出さない。
 * @param {Array} archive archiveResults.json / archiveResultsJra.json
 * @param {'jra'|'nankan'} category
 * @param {{ limit?: number, days?: number }} [opts] days は archive の最新の開催日から数える
 */
export function recentGradedHits(archive, category, { limit = 3, days = 60 } = {}) {
  const list = (Array.isArray(archive) ? archive : []).filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d?.date) && Array.isArray(d.races));
  if (!list.length) return [];
  const latest = list.reduce((a, d) => (d.date > a ? d.date : a), '');
  const from = shiftDate(latest, -days);
  const gradeRe = category === 'jra' ? JRA_G1_RE : NANKAN_GRADE_RE;
  const hits = list
    .filter((d) => d.date >= from)
    .flatMap((d) => d.races.map((r) => ({
      isHit: r?.isHit === true,
      date: d.date,
      venue: r?.venue || d.venue || '',
      raceNumber: Number(r?.raceNumber) || null,
      raceName: normalizeName(r?.displayName || r?.raceName),
      payout: Number(r?.umatan?.payout) || 0,
    })))
    .filter((h) => h.isHit && h.payout > 0 && h.raceName)
    .map(({ isHit, ...h }) => ({ ...h, graded: gradeRe.test(h.raceName) }))
    .sort((a, b) => b.date.localeCompare(a.date) || b.payout - a.payout);
  return [...hits.filter((h) => h.graded), ...hits.filter((h) => !h.graded && h.raceNumber === MAIN_RACE_NUMBER)].slice(0, limit);
}
