// メールの白文字のヘッダーは、グラデーションの前に単色の background-color を持つ（MK 2026-12-05 の横展開）。
// グラデーションを捨てるメールソフト（Outlook・一部の Gmail）で、白い背景に白文字になって読めなくなるのを防ぐ。
import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';

const MAILS = ['netlify/functions/register-free.js', 'netlify/functions/contact-form.js'];

for (const file of MAILS) {
  test(`${file}: グラデーションの背景に単色の fallback がある`, () => {
    const src = readFileSync(new URL(`../../../${file}`, import.meta.url), 'utf8');
    const styles = src.match(/style="[^"]*linear-gradient[^"]*"/g) ?? [];
    assert.ok(styles.length > 0);
    for (const s of styles) assert.match(s, /background-color:\s*#[0-9a-f]{3,6};\s*background:\s*linear-gradient/i, s);
  });
}
