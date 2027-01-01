/**
 * paidSample.js — 料金ページの「有料版ではこう届きます」に出す 1 レースを選び、画面に要る値だけにまとめる（純関数）
 *
 * 正本: docs/measurements/PRICING_PAID_SAMPLE_2027_01.md
 *
 * 🔴 選ぶのは、結果が確定して馬単が的中したレースだけ（archive の isHit・払戻・決着がそろい、当時の買い目に決着が含まれる）。
 *    発走前・結果待ちのレースの買い目は、どの経路でも見本に入らない。
 * 🔴 買い目・AI結論・AI指数は、有料会員の画面（RaceNewspaper / RaceEntryTable）と同じ関数で作る。数字を手で書かない。
 * 🔴 率・収支は扱わない（2026-10-19 の固定）。
 */
import { buildBettingPlan } from '../../utils/bettingPlan.js';
import { isMainRace } from '../../utils/mainRaceBetting.js';
import { buildRaceNarrativeBundle } from '../../utils/raceNarrative.js';
import { resolveFrameNumber } from '../../utils/frameNumber.js';
import { racesOf, racesResolverFor, featuresResolverForRace } from '../prediction/loadRaceDay.js';
import { HIT_PAYOUT_MIN } from '../seo/searchSnippet.js';

/** 最新の開催日から何日前までのレースを見本にするか。 */
export const SAMPLE_DAYS = 7;
/** 出馬表に出す頭数（AI指数の高い順）。 */
export const SAMPLE_ROWS = 5;

const DAY_MS = 86400000;
const shiftDate = (date, days) => new Date(Date.parse(`${date}T00:00:00Z`) + days * DAY_MS).toISOString().slice(0, 10);

/** 買い目は形が 2 種類ある（配列 / { umatan: [...] }）。 */
export function bettingLinesOf(race) {
  const b = race?.bettingLines;
  const list = Array.isArray(b) ? b : Array.isArray(b?.umatan) ? b.umatan : [];
  return list.filter((x) => typeof x === 'string' && x.trim());
}

/**
 * 見本の候補（よい順）。新しい開催日を先に、同じ日の中は馬単の払戻が大きい順。
 * 払戻が HIT_PAYOUT_MIN 以上のものを先に並べる。
 * @param {{ jra: Array, nankan: Array }} archives
 * @param {string} today JST の日付 YYYY-MM-DD
 */
export function sampleCandidates(archives, today) {
  const all = ['jra', 'nankan'].flatMap((category) => (archives?.[category] || [])
    .filter((d) => /^\d{4}-\d{2}-\d{2}$/.test(d?.date) && d.date <= today && Array.isArray(d.races))
    .flatMap((d) => d.races
      .filter((r) => r?.isHit === true && Number(r?.umatan?.payout) > 0
        && r?.result?.first?.number && r?.result?.second?.number
        && r.umatan.combination === `${r.result.first.number}-${r.result.second.number}`)
      .map((r) => ({
        category,
        date: d.date,
        venue: r.venue || d.venue,
        raceNumber: Number(r.raceNumber),
        lines: bettingLinesOf(r),
        first: { number: r.result.first.number, name: r.result.first.name || '' },
        second: { number: r.result.second.number, name: r.result.second.name || '' },
        payout: Number(r.umatan.payout),
      }))));
  if (!all.length) return [];
  const from = shiftDate(all.reduce((a, c) => (c.date > a ? c.date : a), ''), -SAMPLE_DAYS);
  return all
    .filter((c) => c.date >= from)
    .sort((a, b) => Number(b.payout >= HIT_PAYOUT_MIN) - Number(a.payout >= HIT_PAYOUT_MIN)
      || b.date.localeCompare(a.date) || b.payout - a.payout);
}

/**
 * 候補 1 つを、その開催の予想データから有料会員の画面の値にする。
 * 予想と結果の買い目が違う・決着が買い目に無い・AI結論や AI指数が無いときは null（次の候補へ）。
 */
export function buildPaidSample(candidate, day) {
  const venue = (day?.venues || []).find((v) => v?.venueName === candidate.venue);
  const races = racesOf(venue);
  const race = races.find((r) => Number(r?.raceInfo?.raceNumber) === candidate.raceNumber);
  const horses = Array.isArray(race?.horses) ? race.horses : [];
  const lines = bettingLinesOf(race);
  if (!horses.length || !lines.length || lines.join('|') !== candidate.lines.join('|')) return null;

  const plan = buildBettingPlan(lines, { isMain: isMainRace(candidate.raceNumber, races.length), fieldSize: horses.length });
  const hitIndex = plan.combos.findIndex((c) => c.first === candidate.first.number && c.second === candidate.second.number);
  if (hitIndex < 0) return null;

  const bundle = buildRaceNarrativeBundle(
    { raceInfo: race.raceInfo, horses },
    {
      allowMarks: true,
      resolveRaces: racesResolverFor(candidate.category),
      resolveFeatures: featuresResolverForRace(race, venue.featureScores),
    },
  );
  const ranked = horses.filter((h) => Number.isFinite(h?.pt)).sort((a, b) => b.pt - a.pt || a.horseNumber - b.horseNumber);
  if (!bundle.conclusion?.text || ranked.length < SAMPLE_ROWS) return null;

  const { category, date, raceNumber, first, second, payout } = candidate;
  return {
    category,
    date,
    venue: candidate.venue,
    raceNumber,
    raceName: String(race.raceInfo?.raceName || '').trim(),
    distance: Number(race.raceInfo?.distance) || null,
    headCount: horses.length,
    conclusion: bundle.conclusion.text,
    // 画面が読む項目だけ（点数・金額は出さない・2026-10-06 MK 決定）
    plan: { betType: plan.betType, isMain: plan.isMain, combos: plan.combos, lines: plan.lines, hold: plan.hold },
    hitIndex,
    horses: ranked.slice(0, SAMPLE_ROWS).map((h) => ({
      horseNumber: h.horseNumber,
      horseName: h.horseName,
      pt: h.pt,
      baseIndex: h.baseIndex ?? null,
      computerIndex: h.computerIndex ?? null,
      frameNumber: resolveFrameNumber(h, horses.length),
      age: h.age ?? null,
      weight: h.weight ?? null,
      jockey: h.jockey ?? null,
      trainer: h.trainer ?? null,
      sentences: bundle.horses.get(h.horseNumber)?.sentences ?? [],
    })),
    first,
    second,
    payout,
  };
}

/** 候補を順に試し、最初に作れた見本を返す。無ければ null（料金ページは枠ごと出さない）。 */
export function pickPaidSample({ archives, today, loadDay }) {
  for (const c of sampleCandidates(archives, today)) {
    const sample = buildPaidSample(c, loadDay(c));
    if (sample) return sample;
  }
  return null;
}
