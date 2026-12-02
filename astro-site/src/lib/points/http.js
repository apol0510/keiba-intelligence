/**
 * http.js — KIポイントの Netlify Functions の共通部品（CORS・session・KO の署名）
 */
import { createHmac, timingSafeEqual } from 'node:crypto';
import { normalizeSiteOrigin } from '../http/siteOrigin.js';

const DEFAULT_ORIGIN = 'https://keiba-intelligence.jp';

export function memberHeaders(event, methods = 'POST, OPTIONS') {
  return {
    'Access-Control-Allow-Origin': normalizeSiteOrigin(event.headers?.origin || '') || DEFAULT_ORIGIN,
    'Access-Control-Allow-Methods': methods,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Credentials': 'true',
    'Cache-Control': 'no-store',
    'Content-Type': 'application/json; charset=utf-8',
  };
}

export const reply = (statusCode, headers, body) => ({ statusCode, headers, body: JSON.stringify(body) });

/** KO の確定・取消の署名: hex(HMAC-SHA256(secret, "<ts>.<body>"))・時刻のずれ 300 秒まで */
export function verifyKoSignature({ secret, timestamp, signature, body, nowMs = Date.now() }) {
  if (!secret || typeof timestamp !== 'string' || typeof signature !== 'string') return false;
  if (!/^\d{9,11}$/.test(timestamp) || !/^[0-9a-f]{64}$/i.test(signature)) return false;
  if (Math.abs(nowMs / 1000 - Number(timestamp)) > 300) return false;
  const want = createHmac('sha256', secret).update(`${timestamp}.${body}`).digest();
  const got = Buffer.from(signature, 'hex');
  return got.length === want.length && timingSafeEqual(got, want);
}

export const signKo = (secret, timestamp, body) => createHmac('sha256', secret).update(`${timestamp}.${body}`).digest('hex');
