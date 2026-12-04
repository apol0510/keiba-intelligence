/**
 * v2.js — v1 形式（event → { statusCode, headers, body }）の処理を Netlify Functions v2 の既定 export に包む。
 *
 * 🔴 KIポイントの台帳は Blobs の strong consistency で読む。strong には `uncachedEdgeURL` が要り、
 *    v1（connectLambda）には渡されない（2026-12-02 の deploy preview で 503 を実測）。v2 の環境には入っている。
 */
export function toV2(handle) {
  return async (req) => {
    const url = new URL(req.url);
    const headers = {};
    req.headers.forEach((v, k) => { headers[k.toLowerCase()] = v; });
    const event = {
      httpMethod: req.method,
      headers,
      body: req.method === 'GET' || req.method === 'HEAD' ? '' : await req.text(),
      isBase64Encoded: false,
      queryStringParameters: Object.fromEntries(url.searchParams),
    };
    const r = await handle(event);
    return new Response(r.body ?? '', { status: r.statusCode, headers: r.headers || {} });
  };
}
