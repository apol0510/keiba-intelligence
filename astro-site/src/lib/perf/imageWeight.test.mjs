// 画像の重さの検査（KAO b5f96f55・2026-12-30）
// スマホで全ページが重かった原因は、圧縮していない PNG（1 枚 1.6〜3.0MB）を
// そのまま表示していたこと。画面に出す画像は AVIF / WebP を先に出し、PNG は予備にする。
//
// 1. public/images の 300KB を超える PNG / JPEG は、public/images/light/ に同じ名前の .avif と .webp を持ち
//    （scripts/generateLightImages.mjs が build の最初に作る）、どちらも 300KB 以下であること
// 2. ページ・レイアウトから参照している重い PNG / JPEG は、同じファイルの中で
//    .avif と .webp も参照していること（<picture> の <source>・CSS の image-set）
// 3. フッターの背景画像は、最初の表示では読み込まない（.footer-bg-ready の中だけ）
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readdirSync, readFileSync, statSync, existsSync } from 'node:fs';
import { join, dirname, extname, basename } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const siteRoot = join(here, '..', '..', '..');
const imagesDir = join(siteRoot, 'public', 'images');
const lightDir = join(imagesDir, 'light');
const srcDir = join(siteRoot, 'src');
const LIMIT = 300 * 1024;

function walk(dir, out = []) {
  for (const name of readdirSync(dir)) {
    const p = join(dir, name);
    const st = statSync(p);
    if (st.isDirectory()) walk(p, out);
    else out.push(p);
  }
  return out;
}

const heavyRaster = walk(imagesDir).filter((p) => {
  const ext = extname(p).toLowerCase();
  return ['.png', '.jpg', '.jpeg'].includes(ext) && statSync(p).size > LIMIT;
});

test('300KB を超える PNG / JPEG には 300KB 以下の AVIF と WebP がある', () => {
  for (const p of heavyRaster) {
    const stem = join(lightDir, basename(p, extname(p)));
    for (const ext of ['.avif', '.webp']) {
      const alt = stem + ext;
      assert.ok(existsSync(alt), `${basename(alt)} がない（${basename(p)} は ${Math.round(statSync(p).size / 1024)}KB）`);
      const kb = Math.round(statSync(alt).size / 1024);
      assert.ok(statSync(alt).size <= LIMIT, `${basename(alt)} が ${kb}KB（上限 300KB）`);
    }
  }
});

test('ページから参照する重い PNG / JPEG は、同じファイルで AVIF と WebP も参照している', () => {
  const sources = walk(srcDir).filter((p) => /\.(astro|css|html|jsx?|tsx?)$/.test(p) && !p.endsWith('.test.mjs'));
  const heavyNames = heavyRaster.map((p) => basename(p));
  const problems = [];
  for (const file of sources) {
    const text = readFileSync(file, 'utf8');
    for (const name of heavyNames) {
      if (!text.includes(`/images/${name}`)) continue;
      const stem = name.slice(0, -extname(name).length);
      for (const ext of ['.avif', '.webp']) {
        if (!text.includes(`/images/light/${stem}${ext}`)) problems.push(`${file.slice(siteRoot.length + 1)}: ${name} に ${stem}${ext} がない`);
      }
    }
  }
  assert.deepEqual(problems, []);
});

test('フッターの背景画像は最初の表示で読み込まない（.footer-bg-ready の中だけ）', () => {
  const layout = readFileSync(join(srcDir, 'layouts', 'BaseLayout.astro'), 'utf8');
  const rules = [...layout.matchAll(/([^{}]+)\{([^{}]*footer_image_[^{}]*)\}/g)];
  assert.ok(rules.length >= 2, 'フッターの背景画像の指定が見つからない');
  for (const [, selector] of rules) {
    assert.match(selector, /\.main-footer\.footer-bg-ready/, `フッター画像が ${selector.trim()} で常に読み込まれる`);
  }
  assert.match(layout, /classList\.add\('footer-bg-ready'\)/, '.footer-bg-ready を付けるスクリプトがない');
});
