/**
 * 出馬表の詳細行が表の幅を押し広げないことのガード（2026-12-05）
 *
 * HorseDetailPanel の近走の表は min-width 720px で、.hdp-past-scroll の中で横スクロールする。
 * 詳細行（td colspan）の中身の最小幅が出馬表の列幅計算に入ると、スマホで行を開いた瞬間に
 * 出馬表が約 2 倍幅になり、ページ全体が横スクロールになる（本番 iPhone 13 幅で 390 → 793）。
 * RaceEntryTable の `.ret-detail > td > :global(*)` の width 0 / min-width 100% がそれを防ぐ。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const dir = fileURLToPath(new URL('../../components/newspaper/', import.meta.url));

function ruleBody(css, selectorRe) {
  const noComments = css.replace(/\/\*[\s\S]*?\*\//g, '');
  for (const m of noComments.matchAll(/([^{}]+)\{([^{}]*)\}/g)) {
    if (selectorRe.test(m[1].trim())) return m[2];
  }
  return null;
}

test('RaceEntryTable: 詳細行の中身は width 0 / min-width 100%（表の列幅を押し広げない）', () => {
  const src = readFileSync(dir + 'RaceEntryTable.astro', 'utf8');
  const body = ruleBody(src, /^\.ret-detail\s*>\s*td\s*>\s*:global\(\*\)$/);
  assert.ok(body, '.ret-detail > td > :global(*) のルールがある');
  assert.match(body, /\bwidth:\s*0\s*;/);
  assert.match(body, /\bmin-width:\s*100%\s*;/);
  assert.match(body, /\bbox-sizing:\s*border-box\s*;/);
});

test('HorseDetailPanel: 近走の表は横スクロール枠の中にある', () => {
  const src = readFileSync(dir + 'HorseDetailPanel.astro', 'utf8');
  assert.match(src, /<div class="hdp-past-scroll">\s*<table class="hdp-past-table">/);
  const body = ruleBody(src, /^\.hdp-past-scroll$/);
  assert.ok(body);
  assert.match(body, /overflow-x:\s*auto/);
});
