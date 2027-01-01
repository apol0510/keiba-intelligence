/**
 * sitemap.test.mjs — sitemap・canonical・静的ページの URL 形の契約（TRAFFIC_GROWTH_2026_10.md §2.1）
 *
 * 実行: node --test src/lib/seo/sitemap.test.mjs（astro-site 直下）。`npm run build` の test:seo に組込み。
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, readdirSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import {
  SITE_ORIGIN, STATIC_PATHS, EXCLUDED_PREFIXES, buildSitemapEntries, renderSitemapXml,
} from './sitemap.js';
import { DEFAULT_SITE_ORIGIN } from '../http/siteOrigin.js';

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(here, '..', '..', '..');
const read = (p) => readFileSync(join(siteRoot, p), 'utf8');

const sample = () => buildSitemapEntries({
  archiveNankan: [{ date: '2026-10-21' }, { date: '2026-10-20' }, { date: 'bad' }, {}],
  archiveJra: [{ date: '2026-10-18' }],
  nankanPredictionSlugs: ['2026-10-21-ooi', '2026-10-21-OOI', 'archive', '../x'],
  jraPredictionDates: ['2026-10-18', '2026-1-1'],
});

describe('URL の選定', () => {
  test('主要な公開ページ（SSR を含む）が載る', () => {
    const paths = sample().map((e) => e.path);
    for (const p of ['/', '/free-prediction', '/free-prediction/jra', '/free-prediction/nankan', '/pricing', '/register',
      '/free-prediction/nankan/2026-10-21-ooi', '/free-prediction/jra/2026-10-18',
      '/archive/nankan/2026', '/archive/nankan/2026/10', '/archive/jra/2026/10',
      '/results/2026/10', '/results/2026/10/21', '/results/2026/10/18', '/stats/ohi', '/venues/ooi', '/free-prediction/nankan/new-year']) {
      assert.ok(paths.includes(p), `${p} が無い`);
    }
  });

  test('ログイン・会員・確認ファイル・有料 URL・一時ページは載せない', () => {
    for (const { path } of sample()) {
      for (const pre of EXCLUDED_PREFIXES) {
        assert.ok(!(path === pre || path.startsWith(`${pre}/`) || (pre === '/google' && path.startsWith(pre))), `${path} は載せない`);
      }
    }
    assert.ok(!STATIC_PATHS.includes('/login'));
    assert.ok(!STATIC_PATHS.includes('/lab/shutsuba'), 'noindex のページを載せない');
  });

  test('形式が不正なデータは URL にしない', () => {
    const paths = sample().map((e) => e.path);
    for (const bad of ['/free-prediction/nankan/2026-10-21-OOI', '/free-prediction/nankan/../x', '/free-prediction/jra/2026-1-1']) {
      assert.ok(!paths.includes(bad), bad);
    }
    assert.ok(!paths.some((p) => p.includes('bad') || p.includes('undefined')));
  });

  test('正規形: 末尾スラッシュなし（/ を除く）・重複なし・並びは決定的・lastmod は YYYY-MM-DD', () => {
    const entries = sample();
    const paths = entries.map((e) => e.path);
    assert.equal(new Set(paths).size, paths.length);
    assert.deepEqual(paths, [...paths].sort());
    for (const e of entries) {
      if (e.path !== '/') assert.ok(!e.path.endsWith('/'), e.path);
      if (e.lastmod) assert.match(e.lastmod, /^\d{4}-\d{2}-\d{2}$/);
    }
    // 月の lastmod はその月の最新日
    assert.equal(entries.find((e) => e.path === '/results/2026/10').lastmod, '2026-10-21');
  });

  test('XML は本番 origin・エスケープ済み', () => {
    const xml = renderSitemapXml(sample());
    assert.equal(SITE_ORIGIN, DEFAULT_SITE_ORIGIN);
    assert.match(xml, /^<\?xml version="1.0" encoding="UTF-8"\?>/);
    assert.match(xml, /<loc>https:\/\/keiba-intelligence\.jp\/<\/loc>/);
    assert.doesNotMatch(xml, /netlify\.app|google[0-9a-f]+|\/login</);
    assert.equal(renderSitemapXml([{ path: '/a&b' }]).includes('/a&amp;b'), true);
  });

  test('南関コース別データ: 集計ファイルのコースと一覧が載り、不正な slug は載らない', () => {
    const paths = buildSitemapEntries({ courseSlugs: ['ooi-1200', 'urawa-800', '../x', 'OOI-1200', null] }).map((e) => e.path);
    for (const p of ['/course', '/course/ooi-1200', '/course/urawa-800']) assert.ok(paths.includes(p), `${p} が無い`);
    assert.ok(!paths.some((p) => p.includes('..') || p.includes('OOI')));
    assert.ok(!buildSitemapEntries({}).some((e) => e.path.startsWith('/course')), 'コースが無ければ /course も載せない');
    const real = JSON.parse(read('src/data/course/nankanCourseStats.json')).courses.map((c) => c.slug);
    const realPaths = new Set(buildSitemapEntries({ courseSlugs: real }).map((e) => e.path));
    for (const s of real) assert.ok(realPaths.has(`/course/${s}`));
    assert.match(read('src/pages/sitemap.xml.js'), /courseSlugs: readCourseSlugs\(/);
  });

  test('実データでも組み立てられ、予想ファイルのある日がすべて載る', () => {
    const dataDir = join(siteRoot, 'src', 'data');
    const nankan = readdirSync(join(dataDir, 'predictions')).filter((f) => /^\d{4}-\d{2}-\d{2}-[a-z]+\.json$/.test(f)).map((f) => f.slice(0, -5));
    const entries = buildSitemapEntries({
      archiveNankan: JSON.parse(read('src/data/archiveResults.json')),
      archiveJra: JSON.parse(read('src/data/archiveResultsJra.json')),
      nankanPredictionSlugs: nankan,
      jraPredictionDates: [],
    });
    const paths = new Set(entries.map((e) => e.path));
    for (const s of nankan) assert.ok(paths.has(`/free-prediction/nankan/${s}`));
    assert.ok(entries.length < 50000, 'sitemap 1 ファイルの上限');
  });
});

describe('配信経路', () => {
  test('sitemap.xml.js は prerender で、lib の選定を使う', () => {
    const src = read('src/pages/sitemap.xml.js');
    assert.match(src, /export const prerender = true;/);
    assert.match(src, /buildSitemapEntries\(/);
    assert.match(src, /renderSitemapXml\(/);
  });

  test('開催日別予想の JSON を SSR Function へ明示同梱する（sitemap の prerender 化で依存トレースが消えるため）', () => {
    assert.match(read('astro.config.mjs'), /'\.\/src\/data\/predictions\/\*\*\/\*\.json',/);
  });

  test('@netlify/plugin-sitemap を使わない（dist の sitemap.xml が上書きされる）', () => {
    const toml = read('netlify.toml');
    assert.doesNotMatch(toml.split('\n').filter((l) => !l.trim().startsWith('#')).join('\n'), /plugin-sitemap/);
  });

  // prerender のページ（dist/<path>/index.html）を末尾スラッシュなしで 200 にする rewrite
  const PRERENDERED_REWRITES = [
    '/about', '/faq', '/terms', '/privacy', '/tokushoho', '/login', '/free-prediction',
    '/free-prediction/jra/archive', '/free-prediction/nankan/archive', '/archive', '/archive/jra', '/archive/nankan',
    '/lab/shutsuba', '/stats/:venue', '/results/:year/:month', '/results/:year/:month/:day',
  ];
  test('netlify.toml: prerender ページの rewrite（200・force）がそろっている', () => {
    const toml = read('netlify.toml');
    for (const from of PRERENDERED_REWRITES) {
      const re = new RegExp(`\\[\\[redirects\\]\\]\\n  from = "${from.replace(/[/:]/g, (c) => `\\${c}`)}"\\n  to = "${from.replace(/[/:]/g, (c) => `\\${c}`)}\\/index\\.html"\\n  status = 200\\n  force = true`);
      assert.match(toml, re, `${from} の rewrite が無い`);
    }
  });

  test('/results は年をまたいでも実在する南関の実績ページへ送る（旧 /archive/{年} を経由しない）', () => {
    const src = read('src/pages/results.astro');
    const targets = [...src.matchAll(/redirectUrl = (['`])(.*?)\1/g)].map((m) => m[2]);
    assert.deepEqual(targets, ['/archive/nankan', '/archive/nankan/${year}/${month}']);
    const toml = read('netlify.toml');
    for (const y of [2024, 2025, 2026, 2027]) assert.ok(toml.includes(`from = "/archive/${y}/*"\n  to = "/archive/nankan/${y}/:splat"`), `${y}`);
  });

  test('prerender = true のページは rewrite 対象か、意図的な対象外に限る', () => {
    const pagesDir = join(siteRoot, 'src', 'pages');
    const walk = (d) => readdirSync(d, { withFileTypes: true }).flatMap((e) => (e.isDirectory() ? walk(join(d, e.name)) : [join(d, e.name)]));
    const toRoute = (f) => f.slice(pagesDir.length).replace(/\.astro$/, '').replace(/\/index$/, '').replace(/\[([a-z]+)\]/g, ':$1') || '/';
    // 対象外: / は Netlify が dist/index.html をそのまま返す。detail は最新日の一時ページ（JS が取得）。
    const exempt = new Set(['/', '/free-prediction/jra/detail/:slug', '/free-prediction/jra/detail/panel/:slug']);
    for (const f of walk(pagesDir).filter((x) => x.endsWith('.astro'))) {
      if (!/^export const prerender = true;/m.test(readFileSync(f, 'utf8'))) continue;
      const route = toRoute(f);
      if (exempt.has(route)) continue;
      assert.ok(PRERENDERED_REWRITES.includes(route), `${route} は prerender だが rewrite が無い`);
    }
  });
});

describe('無料予想ページの canonical とタイトル', () => {
  const FILES = [
    'src/pages/free-prediction/jra/index.astro',
    'src/pages/free-prediction/nankan/index.astro',
    'src/pages/free-prediction/nankan/[slug].astro',
    'src/pages/free-prediction/jra/[date].astro',
  ];
  test('canonical を /prediction/*（未ログインは 302 で戻る）へ向けない＝自分自身', () => {
    for (const f of FILES) assert.doesNotMatch(read(f), /canonicalPath=/, f);
  });
  test('タイトルに「 - KEIBA Intelligence」を重ねない（BaseLayout が付ける）', () => {
    for (const f of FILES) {
      const src = read(f);
      const titleBlock = src.slice(src.indexOf('const title ='), src.indexOf('const description'));
      assert.doesNotMatch(titleBlock, /KEIBA Intelligence/, f);
    }
    assert.match(read('src/layouts/BaseLayout.astro'), /const siteTitle = `\$\{title\} \| KEIBA Intelligence`;/);
  });
  test('データの無い開催日は 404（soft 404 にしない）', () => {
    for (const f of ['src/pages/free-prediction/nankan/[slug].astro', 'src/pages/free-prediction/jra/[date].astro']) {
      assert.match(read(f), /if \(!day\.date\) Astro\.response\.status = 404;/, f);
    }
  });
});

describe('競馬AI指数とは（/ai-index・SEARCH_HUBS_2026_12.md §5）', () => {
  const page = read('src/pages/ai-index.astro');

  test('sitemap に載り、入口と同じ SSR ＋ CDN キャッシュで配信し、canonical は自分自身', () => {
    assert.ok(STATIC_PATHS.includes('/ai-index'));
    assert.match(page, /export const prerender = false;/);
    assert.match(page, /applyHubCacheHeaders\(Astro\.response\.headers\)/);
    assert.match(page, /canonicalPath=\{AI_INDEX_PATH\}/);
  });

  test('説明は ownIndexKi.js の項目どおり（近5走・上がり・同じ競馬場）で、FAQPage を出す', () => {
    for (const w of ['近5走', '上がり', '同じ競馬場', '開催日より前に確定した情報だけ']) assert.ok(page.includes(w), w);
    assert.match(page, /faqPageLd\(faq\)/);
  });

  test('実績の数値・指数の値・外部指数の名前を出さない', () => {
    assert.doesNotMatch(page, /的中率|回収率|収支|払戻|コンピ/);
  });

  test('無料予想の一覧・競馬場別入口・有馬記念から内部リンクがある', () => {
    for (const p of ['src/pages/free-prediction/index.astro', 'src/pages/free-prediction/[venue].astro', 'src/pages/g1/arima-kinen.astro']) {
      assert.match(read(p), /href=\{AI_INDEX_PATH\}/, p);
    }
  });
});
