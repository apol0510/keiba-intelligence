/**
 * searchSnippet.js — トップと /free-prediction/nankan の検索結果に出る文（title・description）
 *
 * 正本: docs/measurements/SEARCH_HUBS_2026_12.md §14。「南関東ai」「南関東競馬ai予想」で見られているのに押されないため、
 * 最新の的中・次に見られる開催・登録なしで無料、を先に言い切る。日次データの deploy ごとに入れ替わる。
 * 🔴 数字は公開済みの archive と予想 JSON の実データだけ。的中したレースの数と馬単の払戻だけを使い、率・分母・不的中は書かない。
 * 🔴 無料が主役・有料は自然な一言（spec §10.6）。
 */
import { latestEntry } from '../stats/monthToDateRecovery.js';
import { racesOf } from '../prediction/loadRaceDay.js';
import { formatRaceDate } from '../prediction/raceDayDate.js';

const SCOPE = '無料会員は印（◎○▲△）も、月額プレミアムはAI指数と馬単の買い目も見られます。';
/** この金額以上の払戻だけ金額まで書く（円）。 */
export const HIT_PAYOUT_MIN = 1000;

/** その archive の最新の開催日の的中。的中が無い日は null。 */
export function latestHit(archive) {
  const entry = latestEntry(archive);
  const hits = (entry?.races || []).filter((r) => r.isHit);
  if (hits.length === 0) return null;
  const maxPayout = Math.max(...hits.map((r) => Number(r.payouts?.umatan?.[0]?.payout || r.umatan?.payout) || 0));
  return { date: entry.date, venue: entry.venue || '', count: hits.length, maxPayout };
}

/** 例: 「12月31日(木) 大井は馬単4,520円など6レース的中。」 */
export function hitSentence(hit) {
  if (!hit) return '';
  const where = `${formatRaceDate(hit.date)} ${hit.venue}`.trim();
  if (hit.maxPayout < HIT_PAYOUT_MIN) return `${where}は${hit.count}レース的中。`;
  return `${where}は馬単${hit.maxPayout.toLocaleString('ja-JP')}円${hit.count > 1 ? `など${hit.count}レース` : 'を'}的中。`;
}

/** 開催日データ → 「1月1日(金) 川崎 全12レース」。データが無ければ空文字。 */
export function dayLabel(day) {
  const venues = Array.isArray(day?.venues) ? day.venues : [];
  const races = venues.reduce((n, v) => n + racesOf(v).length, 0);
  if (!day?.date || races === 0) return '';
  return `${formatRaceDate(day.date)} ${venues.map((v) => v.venueName).join('・')} 全${races}レース`;
}

const newest = (items) => items.filter(Boolean).sort((a, b) => String(b.date).localeCompare(String(a.date)))[0] ?? null;

/** トップの description。的中と開催は、南関・中央のうち新しいほうを使う。 */
export function topDescription({ days = [], hits = [] } = {}) {
  const label = dayLabel(newest(days.filter((d) => dayLabel(d))));
  return `南関東競馬と中央競馬（JRA）の全レースをAIが予想。${hitSentence(newest(hits))}${label ? `${label}の馬柱・AI短評・展開予想` : '馬柱・AI短評・展開予想'}を登録なしで無料公開中。${SCOPE}`;
}

/** /free-prediction/nankan の title（「南関東ai」「南関東競馬ai予想」で出始めたページ）。 */
export function nankanTitle(day) {
  const label = dayLabel(day);
  return `南関東競馬 AI予想【無料】${label || '大井・川崎・船橋・浦和 全レース'}`;
}

/** /free-prediction/nankan の description。 */
export function nankanDescription(day, hit) {
  const label = dayLabel(day);
  return `${label ? `${label}の` : ''}南関AI予想を登録なしで無料公開中。${hitSentence(hit)}南関東4場（大井・川崎・船橋・浦和）の馬柱・過去走・AI短評・展開予想が見られます。${SCOPE}`;
}
