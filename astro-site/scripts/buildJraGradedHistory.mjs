#!/usr/bin/env node
/**
 * buildJraGradedHistory.mjs — 中央重賞の特設ページ（/free-prediction/jusho/<slug>）の過去の結果を JRA 公式のレース成績データから作る
 *
 * 使い方: node scripts/buildJraGradedHistory.mjs [最初の年] [最後の年]（astro-site 直下・既定は直近の 10 年）
 *   入力: https://www.jra.go.jp/datafile/seiseki/replay/<年>/jyusyo.html（重賞レース一覧）と各レースの成績ページ
 *   出力: src/data/graded/jraGradedHistory.json
 *
 * 🔴 build 中には読まない。レースを足したとき・年が替わったときに手元で 1 度だけ実行し、JSON を commit する（同時に 3 ページまで・約 1 分）。
 * 🔴 勝ち馬が一覧と成績ページで一致し、必要な項目がすべて取れた年だけを載せる。取れなければ失敗で終わる（推測で埋めない）。
 */
import { writeFileSync, mkdirSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { JRA_GRADED_RACES } from '../src/lib/seo/jraGradedRaces.js';
import { parseJyusyoIndex, parseRaceResult, toHistoryRow } from './lib/jraGradedHistoryParse.mjs';

const here = dirname(fileURLToPath(import.meta.url));
const OUT = join(here, '..', 'src', 'data', 'graded', 'jraGradedHistory.json');
const ORIGIN = 'https://www.jra.go.jp';
const lastYear = Number(process.argv[3]) || JRA_GRADED_RACES[0].year - 1;
const firstYear = Number(process.argv[2]) || lastYear - 9;

async function get(path) {
  const res = await fetch(`${ORIGIN}${path}`);
  if (!res.ok) throw new Error(`${path}: HTTP ${res.status}`);
  return new TextDecoder('shift_jis').decode(await res.arrayBuffer());
}

/** 同時に 3 件まで・1 件ごとに 0.3 秒空けて順に処理する。 */
async function mapLimited(items, fn, limit = 3) {
  const out = new Array(items.length);
  let next = 0;
  await Promise.all(Array.from({ length: limit }, async () => {
    while (next < items.length) {
      const i = next;
      next += 1;
      out[i] = await fn(items[i]);
      await new Promise((r) => { setTimeout(r, 300); });
    }
  }));
  return out;
}

const years = Array.from({ length: lastYear - firstYear + 1 }, (_, i) => lastYear - i);
const indexes = await mapLimited(years, async (year) => parseJyusyoIndex(await get(`/datafile/seiseki/replay/${year}/jyusyo.html`), year));
const jobs = JRA_GRADED_RACES.flatMap((spec) => indexes.flatMap((index) => index.filter((e) => e.name === spec.jraName).map((entry) => ({ spec, entry }))));
const missing = jobs.filter((j) => !j.entry.path);
if (missing.length) throw new Error(`成績ページが無い: ${missing.map((j) => `${j.entry.year} ${j.entry.name}`).join('、')}`);
const rows = await mapLimited(jobs, async ({ entry }) => toHistoryRow(entry, parseRaceResult(await get(entry.path))));
const races = Object.fromEntries(JRA_GRADED_RACES.map((r) => [r.slug, rows.filter((_, i) => jobs[i].spec === r)]));

mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify({ schema: 'ki.jraGradedHistory.v1', source: `JRA 公式のレース成績データ（${ORIGIN}/datafile/seiseki/replay/<年>/jyusyo.html）`, races }, null, 1)}\n`);
for (const [slug, list] of Object.entries(races)) console.log(slug, list.length, list.map((r) => r.year).join(','));
