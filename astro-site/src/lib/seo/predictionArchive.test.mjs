/**
 * predictionArchive.test.mjs — 過去の無料予想の一覧へ、サイト内から入れること（KAO ee348742）
 *
 * 実行: node --test src/lib/seo/predictionArchive.test.mjs（astro-site 直下）。`npm run build` の test:seo に組込み。
 */
import { test, describe } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, existsSync } from 'node:fs';
import { fileURLToPath } from 'node:url';
import { dirname, join } from 'node:path';

import { PREDICTION_ARCHIVE, archiveFor } from './predictionArchive.js';
import { STATIC_PATHS } from './sitemap.js';

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(here, '..', '..', '..');
const read = (p) => readFileSync(join(siteRoot, p), 'utf8');

describe('過去の無料予想の一覧', () => {
  test('一覧ページが実在し、sitemap に載っている', () => {
    for (const category of ['nankan', 'jra']) {
      const { path } = archiveFor(category);
      assert.ok(existsSync(join(siteRoot, 'src', 'pages', `${path}.astro`)), `${path}.astro が無い`);
      assert.ok(STATIC_PATHS.includes(path), `${path} が sitemap に無い`);
    }
    assert.throws(() => archiveFor('chihou'));
  });

  test('最新・開催日のページ（VenueHubLinks）から一覧へのリンクが出る', () => {
    const c = read('src/components/VenueHubLinks.astro');
    assert.match(c, /archiveFor\(category\)/);
    assert.match(c, /href=\{archive\.path\}/);
    for (const page of ['nankan/index', 'nankan/[slug]', 'jra/index', 'jra/[date]']) {
      assert.match(read(`src/pages/free-prediction/${page}.astro`), /<VenueHubLinks category=/, `${page} に VenueHubLinks が無い`);
    }
  });

  test('/free-prediction の南関・中央のカードから一覧へのリンクが出る', () => {
    const s = read('src/pages/free-prediction/index.astro');
    for (const category of ['nankan', 'jra']) {
      assert.match(s, new RegExp(`href=\\{PREDICTION_ARCHIVE\\.${category}\\.path\\}`));
    }
    assert.equal(PREDICTION_ARCHIVE.nankan.path, '/free-prediction/nankan/archive');
    assert.equal(PREDICTION_ARCHIVE.jra.path, '/free-prediction/jra/archive');
  });
});
