/**
 * 幅の狭いスマホで出馬表が枠からはみ出さないことのガード（2026-12-05）
 *
 * 本番 iPhone SE 幅（320px）で、出馬表 324px が枠 284px からはみ出し、ページ全体が 343px の横スクロールになっていた
 * （列: 枠 36・馬番 38・馬名 132・基礎指数 51・斤量 31・詳細 36）。
 * RaceEntryTable の @media (max-width: 380px) / (max-width: 340px) で列を詰めて 282px に収めた（本番 CSS へ同じ値を当てて実測）。
 * この 2 つの media の値が戻る（広がる）とまたはみ出すため、上限を固定する。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const src = readFileSync(
  fileURLToPath(new URL('../../components/newspaper/RaceEntryTable.astro', import.meta.url)),
  'utf8',
).replace(/\/\*[\s\S]*?\*\//g, '');

function mediaBlock(query) {
  const start = src.indexOf(`@media (${query})`);
  assert.ok(start >= 0, `@media (${query}) がある`);
  let i = src.indexOf('{', start);
  let depth = 0;
  for (let j = i; j < src.length; j++) {
    if (src[j] === '{') depth++;
    else if (src[j] === '}' && --depth === 0) return src.slice(i + 1, j);
  }
  throw new Error('media block not closed');
}

function rule(block, selector) {
  for (const m of block.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (m[1].trim() === selector) return m[2];
  }
  return null;
}

function px(body, prop) {
  const m = body.match(new RegExp(`(?:^|[;\\s])${prop}:\\s*([\\d.]+)(px|em)`));
  assert.ok(m, `${prop} がある`);
  return { v: Number(m[1]), unit: m[2] };
}

test('380px 以下: セルの左右余白は 3px 以下・枠 / 詳細の列は詰めてある', () => {
  const b = mediaBlock('max-width: 380px');
  const cell = rule(b, '.ret-row > td, .ret-table thead th');
  assert.ok(cell, 'セル余白のルールがある');
  const pad = cell.match(/padding:\s*(\d+)px\s+(\d+)px/);
  assert.ok(pad && Number(pad[2]) <= 3, 'セルの左右余白 ≤ 3px');
  assert.ok(px(rule(b, '.c-waku'), 'width').v <= 26);
  assert.ok(px(rule(b, '.c-waku'), 'padding-left').v <= 4);
  assert.ok(px(rule(b, '.waku-chip'), 'width').v <= 22);
  assert.ok(px(rule(b, '.uma-badge'), 'min-width').v <= 24);
  assert.ok(px(rule(b, '.c-more'), 'width').v <= 30);
  assert.ok(px(rule(b, '.c-more'), 'padding-right').v <= 4);
  assert.ok(rule(b, '.num-pill'), '指数の丸を詰めるルールがある');
});

test('340px 以下: 馬名列の最小幅は 9.6em 以下（9 文字の馬名が 1 行に収まる字の大きさ）', () => {
  const b = mediaBlock('max-width: 340px');
  const name = px(rule(b, '.c-name'), 'min-width');
  assert.equal(name.unit, 'em');
  assert.ok(name.v <= 9.6);
  const font = rule(b, '.horse-name').match(/font-size:\s*([\d.]+)rem/);
  assert.ok(font && Number(font[1]) <= 0.86 && Number(font[1]) >= 0.8, '馬名の字は 0.8〜0.86rem');
});

test('狭い幅の media は 560px の media より後ろにある（同じ詳細度で後勝ち）', () => {
  assert.ok(src.indexOf('@media (max-width: 560px)') < src.indexOf('@media (max-width: 380px)'));
  assert.ok(src.indexOf('@media (max-width: 380px)') < src.indexOf('@media (max-width: 340px)'));
});
