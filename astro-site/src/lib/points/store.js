/**
 * store.js — KIポイントの保存先（Netlify Blobs・strong consistency・会員ごとに 1 文書）
 *
 * - 会員の文書 `m/<sha256(email) 先頭 32>`（キーにメールアドレスを入れない）
 * - コードの索引 `c/<KI-XXXX-XXXX>` → { m }（どの会員の予約か。状態の正本は会員の文書）
 * - 更新は etag の一致を条件に書く（onlyIfMatch / onlyIfNew）。競合したら読み直して数回やり直す
 *   → 同じ会員への同時の付与・予約でも、二重付与・取りこぼしをしない。
 */

import { createHash } from 'node:crypto';

export const POINTS_STORE = 'ki-points';
export const memberKey = (email) => `m/${createHash('sha256').update(String(email || '').trim().toLowerCase()).digest('hex').slice(0, 32)}`;
export const codeKey = (code) => `c/${code}`;

/** Netlify Blobs の store を開く（Functions v1 では connectLambda(event) を先に呼ぶ） */
export async function openBlobPointsStore({ event = null } = {}) {
  const { getStore, connectLambda } = await import('@netlify/blobs');
  if (event?.blobs && typeof connectLambda === 'function') {
    try { connectLambda(event); } catch { /* v2 / SSR では不要 */ }
  }
  return blobAdapter(getStore({ name: POINTS_STORE, consistency: 'strong' }));
}

/** Blobs の store を共通の形に包む */
export function blobAdapter(store) {
  return {
    async get(key) {
      const r = await store.getWithMetadata(key, { type: 'json' });
      return r ? { data: r.data, etag: r.etag } : null;
    },
    async put(key, data, { etag = null } = {}) {
      const r = await store.setJSON(key, data, etag ? { onlyIfMatch: etag } : { onlyIfNew: true });
      return Boolean(r?.modified ?? true);
    },
    async putIfNew(key, data) {
      const r = await store.setJSON(key, data, { onlyIfNew: true });
      return Boolean(r?.modified ?? true);
    },
    async list(prefix) {
      const { blobs } = await store.list({ prefix });
      return blobs.map((b) => b.key);
    },
    async del(key) {
      await store.delete(key);
    },
  };
}

/** テスト・fixture 用（同じ条件付き書き込みの意味を持つ） */
export function memoryPointsStore() {
  const m = new Map();
  let n = 0;
  return {
    _map: m,
    async get(key) {
      const v = m.get(key);
      return v ? { data: JSON.parse(v.json), etag: v.etag } : null;
    },
    async put(key, data, { etag = null } = {}) {
      const cur = m.get(key);
      if (etag ? !cur || cur.etag !== etag : cur) return false;
      m.set(key, { json: JSON.stringify(data), etag: `e${++n}` });
      return true;
    },
    async putIfNew(key, data) {
      if (m.has(key)) return false;
      m.set(key, { json: JSON.stringify(data), etag: `e${++n}` });
      return true;
    },
    async list(prefix) {
      return [...m.keys()].filter((k) => k.startsWith(prefix));
    },
    async del(key) {
      m.delete(key);
    },
  };
}

/**
 * 会員の文書を読み・変えて・条件付きで書く。fn(doc) → { doc, ...結果 }（doc が同じ参照なら書かない）。
 * init() は文書が無いときに最初の文書を作る（開始残高の引き継ぎ）。
 */
export async function updateMember(store, email, { init, fn, tries = 5 }) {
  const key = memberKey(email);
  for (let i = 0; i < tries; i++) {
    const cur = await store.get(key);
    const base = cur ? cur.data : await init();
    const r = await fn(base);
    if (r.doc === base && cur) return r;
    const ok = await store.put(key, r.doc, { etag: cur ? cur.etag : null });
    if (ok) return r;
  }
  throw new Error('points_conflict');
}

export async function readMember(store, email) {
  const cur = await store.get(memberKey(email));
  return cur ? cur.data : null;
}
