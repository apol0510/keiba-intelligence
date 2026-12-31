#!/usr/bin/env node
// 重い PNG / JPEG から、画面に出す AVIF / WebP を作る（KAO b5f96f55）
//
// public/images の 300KB を超える画像ごとに public/images/light/<名前>.avif と .webp を作る。
// `npm run build` と `npm run dev` の最初に走る。出力は git に入れない（元の PNG が正本）。
// sharp は astro の依存として入る。作れなければ build を落とす（画像の欠けたページを公開しない）。
import { mkdirSync, readdirSync, statSync, existsSync } from 'node:fs';
import { dirname, extname, join } from 'node:path';
import { fileURLToPath } from 'node:url';
import sharp from 'sharp';

const imagesDir = join(dirname(fileURLToPath(import.meta.url)), '..', 'public', 'images');
const outDir = join(imagesDir, 'light');
const HEAVY = 300 * 1024;

const DEFAULT_QUALITY = { avif: 52, webp: 77 };
// フッターの背景は 93% 以上の暗いオーバーレイ越しに見えるので、強めに圧縮しても見た目は変わらない
const QUALITY = {
  footer_image_mobile: { avif: 38, webp: 62 },
  footer_image_pc: { avif: 38, webp: 62 },
};

const jobs = [];
for (const name of readdirSync(imagesDir)) {
  const ext = extname(name);
  const src = join(imagesDir, name);
  if (!['.png', '.jpg', '.jpeg'].includes(ext.toLowerCase()) || statSync(src).size <= HEAVY) continue;
  const stem = name.slice(0, -ext.length);
  const quality = QUALITY[stem] ?? DEFAULT_QUALITY;
  for (const format of ['avif', 'webp']) {
    const out = join(outDir, `${stem}.${format}`);
    if (existsSync(out) && statSync(out).mtimeMs >= statSync(src).mtimeMs) continue;
    jobs.push({ src, out, format, quality: quality[format] });
  }
}

mkdirSync(outDir, { recursive: true });
await Promise.all(jobs.map(({ src, out, format, quality }) => sharp(src)[format]({ quality }).toFile(out)));
console.log(`✅ 軽い画像: ${jobs.length} 件を作成`);
