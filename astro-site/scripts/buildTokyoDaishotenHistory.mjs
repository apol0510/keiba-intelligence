#!/usr/bin/env node
/**
 * buildTokyoDaishotenHistory.mjs — 東京大賞典の過去の結果（/g1/tokyo-daishoten）を JRA 公式由来の horseHistories から作る
 *
 * 使い方: node scripts/buildTokyoDaishotenHistory.mjs（astro-site 直下）
 *   入力: src/data/horseHistories/jra/YYYY/MM/*.json（source: jra-official の競走成績。中央所属馬の地方交流重賞の成績も入っている）
 *   出力: src/data/g1/tokyoDaishotenHistory.json
 *
 * 🔴 horseHistories は 200MB を超えるため build 中には読まない。ここで 1 度だけ抜き出して JSON を commit する（buildArimaKinenHistory.mjs と同じ）。
 * 🔴 書き込むのは出力 JSON 1 つだけ。勝ち馬の名前が成績行から確かめられる年だけを載せ、分からない値は null（推測で埋めない）。
 */
import { readFileSync, readdirSync, writeFileSync, mkdirSync, statSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { extractTokyoDaishotenHistory, TOKYO_DAISHOTEN } from '../src/lib/seo/tokyoDaishoten.js';

const here = dirname(fileURLToPath(import.meta.url));
const SRC = join(here, '..', 'src', 'data', 'horseHistories', 'jra');
const OUT = join(here, '..', 'src', 'data', 'g1', 'tokyoDaishotenHistory.json');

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

const rows = extractTokyoDaishotenHistory(runs);
const T = TOKYO_DAISHOTEN;
const out = {
  schema: 'ki.g1.tokyoDaishotenHistory.v1',
  race: { name: T.name, venue: T.venue, surface: T.surface, distance: T.distance },
  source: 'JRA 公式の競走成績（src/data/horseHistories/jra・source=jra-official）',
  rows,
};
mkdirSync(dirname(OUT), { recursive: true });
writeFileSync(OUT, `${JSON.stringify(out, null, 2)}\n`);
console.log(`wrote ${OUT}: ${rows.length} years (${rows.map((r) => r.year).join(', ')})`);
