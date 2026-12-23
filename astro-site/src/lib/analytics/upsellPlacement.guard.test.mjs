/**
 * 有料化の導線が `data-ki-placement` を持ち、ki_pricing_link_click が "body" に潰れない（2026-10-21）。
 * RaceNewspaper / AIBettingSection は実績表示の固定（MK 最終決定 2026-10-19・trackRecordFreeze）の対象なので触らない。
 */
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { fileURLToPath } from 'node:url';

const read = (rel) => readFileSync(fileURLToPath(new URL(`../../components/${rel}`, import.meta.url)), 'utf8');
const VALUE_RE = /^[a-z0-9_-]{1,40}$/i; // funnelEvents.js と同じ

const CASES = [
  ['AIRaceComment.astro', 'ai_comment_mask'],
];

for (const [file, value] of CASES) {
  test(`${file}: the /pricing link carries data-ki-placement="${value}"`, () => {
    const links = read(file).match(/<a [^>]*href="\/pricing"[^>]*>/g) ?? [];
    assert.ok(links.length > 0);
    for (const l of links) assert.match(l, new RegExp(`data-ki-placement="${value}"`));
    assert.match(value, VALUE_RE);
  });
}

test('TierRibbon: the next-step link carries a placement per tone', () => {
  const src = read('newspaper/TierRibbon.astro');
  assert.match(src, /<a class="tr-cta" href=\{nextStep\.href\} data-ki-placement=\{`tier_ribbon_\$\{nextStep\.tone\}`\}>/);
  for (const tone of [...src.matchAll(/tone: '([a-z]+)'/g)].map((m) => m[1])) assert.match(`tier_ribbon_${tone}`, VALUE_RE);
});

// ---- 無料予想 → 買い目の入口（2026-12-18・docs/measurements/FREE_TO_PRICING_2026_12.md）

test('TierRibbon: 未登録の人だけに買い目の入口（プランの箱へ直接・主要 CTA は無料登録のまま）', () => {
  const src = read('newspaper/TierRibbon.astro');
  assert.match(src, /const showBetsLink = !view\?\.showMarks && !paid;/);
  assert.match(src, /\{showBetsLink && <a class="tr-bets" href="\/pricing#pr-plans" data-ki-placement="tier_ribbon_bets">馬単の買い目とAI結論を見る →<\/a>\}/);
});

test('RaceEntryTable: 印を無料で見る入口は出馬表の直前・未登録の人だけ（FREE_TO_REGISTER_2026_12.md）', () => {
  const src = read('newspaper/RaceEntryTable.astro');
  assert.match(src, /const showMarksLink = !showAttention && !showRanked;/);
  assert.match(src, /\{showMarksLink && \(\s*<a class="ret-marks" href=\{marksHref\} data-ki-placement="race_table_marks">[\s\S]*?<\/a>\s*\)\}\s*<div class="ret" /);
  assert.match(src, /const marksHref = registerHrefFor\(Astro\.url\.pathname, '#registerForm'\);/);
  assert.match('race_table_marks', VALUE_RE);
});

test('RaceEntryTable: 買い目の入口は出馬表の直後・未登録の人・最新開催日の無料予想だけ', () => {
  const src = read('newspaper/RaceEntryTable.astro');
  const cond = src.match(/const showBetsLink = !showAttention && !showRanked\s+&& (\/.+\/)\.test\(Astro\.url\.pathname\);/);
  assert.ok(cond, '表示条件が変わっている');
  const re = new RegExp(cond[1].slice(1, -1));
  for (const p of ['/free-prediction/nankan', '/free-prediction/nankan/', '/free-prediction/jra', '/free-prediction/jra/']) assert.ok(re.test(p), p);
  for (const p of ['/free-prediction/nankan/2026-12-17-kawasaki', '/free-prediction/jra/2026-12-13', '/prediction/nankan', '/prediction/jra']) assert.ok(!re.test(p), p);
  const body = src.slice(src.indexOf('</table>'));
  assert.match(body, /^<\/table>\s*<\/div>\s*\{showBetsLink && \(\s*<a class="ret-bets" href="\/pricing#pr-plans" data-ki-placement="race_table_bets">/);
  for (const v of ['tier_ribbon_bets', 'race_table_bets']) assert.match(v, VALUE_RE);
});
