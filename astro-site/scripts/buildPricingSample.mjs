#!/usr/bin/env node
/**
 * 料金ページの「有料版ではこう届きます」の 1 レースを build のたびに作る（src/data/pricingSample.json・Git 管理外）。
 * 選び方は src/lib/pricing/paidSample.js。作れない日はファイルを null にし、料金ページは枠を出さない（build は止めない）。
 */
import { writeFileSync } from 'node:fs';
import { join, dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { pickPaidSample } from '../src/lib/pricing/paidSample.js';
import { readArchive, jraDay, nankanDay, listNankanPredictionFiles } from '../src/lib/seo/hubData.js';
import { hubByName, todayJst } from '../src/lib/seo/venueHubs.js';

const root = join(dirname(fileURLToPath(import.meta.url)), '..');

function loadDay({ category, date, venue }) {
  if (category === 'jra') return jraDay(date, root);
  const slug = `${date}-${hubByName(venue)?.slug}`;
  return listNankanPredictionFiles(root).includes(`${slug}.json`) ? nankanDay(slug, root) : null;
}

let sample = null;
try {
  sample = pickPaidSample({ archives: { jra: readArchive('jra', root), nankan: readArchive('nankan', root) }, today: todayJst(), loadDay });
} catch (err) {
  console.warn(`料金ページの見本を作れませんでした: ${err?.message || err}`);
}
writeFileSync(join(root, 'src', 'data', 'pricingSample.json'), `${JSON.stringify(sample)}\n`);
console.log(sample ? `料金ページの見本: ${sample.date} ${sample.venue}${sample.raceNumber}R` : '料金ページの見本: なし（枠を出さない）');
