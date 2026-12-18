#!/usr/bin/env node
/**
 * buildArimaKinenHistory.mjs — 有馬記念の過去の結果（/g1/arima-kinen）を JRA 公式由来の horseHistories から作る
 *
 * 使い方: node scripts/buildArimaKinenHistory.mjs（astro-site 直下）
 *   入力: src/data/horseHistories/jra/YYYY/MM/*.json（source: jra-official の競走成績）
 *   出力: src/data/g1/arimaKinenHistory.json
 *
 * 🔴 horseHistories は 200MB を超えるため build 中には読まない。ここで 1 度だけ抜き出して JSON を commit する。
 * 🔴 書き込むのは出力 JSON 1 つだけ。勝ち馬の成績行（finish=1）がある年だけを載せる（推測で埋めない）。
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractArimaHistory, ARIMA_KINEN } from '../src/lib/seo/arimaKinen.js';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', 'src', 'data', 'horseHistories', 'jra');
const OUT = join(here, '..', 'src', 'data', 'g1', 'arimaKinenHistory.json');

function listJson(dir) {
  const out = [];
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    if (statSync(p).isDirectory()) out.push(...listJson(p));
    else if (name.endsWith('.json')) out.push(p);
  }
  return out;
}

const runs = [];
for (const file of listJson(SRC).sort()) {
  const data = JSON.parse(readFileSync(file, 'utf-8'));
  if (data?.source !== 'jra-official') continue;
  for (const h of Object.values(data?.horses || {})) {
    for (const run of Array.isArray(h?.history) ? h.history : []) {
      runs.push({ horseName: h.horseName, run });
    }
  }
}

const rows = extractArimaHistory(runs);
const out = {
  schema: 'ki.g1.arimaKinenHistory.v1',
  race: { name: ARIMA_KINEN.name, venue: ARIMA_KINEN.venue, surface: ARIMA_KINEN.surface, distance: ARIMA_KINEN.distance },
  source: 'JRA 公式の競走成績（src/data/horseHistories/jra・source=jra-official）',
  rows,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
console.log(`wrote ${OUT}: ${rows.length} years (${rows.map((r) => r.year).join(', ')})`);
