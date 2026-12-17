/**
 * githubOidc.js — GitHub Actions の署名付き ID token の検証（共有の鍵を置かずに、本 repo の main の workflow だけを通す）
 *
 * 🔴 fail-closed: 署名・発行元・宛先・期限・repository・ref・workflow のどれか 1 つでも合わなければ false。
 */
import { createPublicKey, verify } from 'node:crypto';

const ISSUER = 'https://token.actions.githubusercontent.com';
const JWKS_URL = `${ISSUER}/.well-known/jwks`;
const REPOSITORY = 'apol0510/keiba-intelligence';
const MAIN = 'refs/heads/main';

const json = (part) => JSON.parse(Buffer.from(part, 'base64url').toString('utf8'));

export async function verifyGithubOidc(token, { audience, workflow, nowMs = Date.now(), fetchImpl = fetch }) {
  try {
    const parts = String(token || '').split('.');
    if (parts.length !== 3) return false;
    const header = json(parts[0]);
    const claims = json(parts[1]);
    if (header.alg !== 'RS256' || !header.kid) return false;
    const nowSec = nowMs / 1000;
    if (claims.iss !== ISSUER || claims.aud !== audience) return false;
    if (!(claims.exp > nowSec) || (claims.nbf && claims.nbf > nowSec + 60)) return false;
    if (claims.repository !== REPOSITORY || claims.ref !== MAIN) return false;
    if (claims.workflow_ref !== `${REPOSITORY}/.github/workflows/${workflow}@${MAIN}`) return false;

    const res = await fetchImpl(JWKS_URL);
    if (!res.ok) return false;
    const jwk = ((await res.json()).keys || []).find((k) => k.kid === header.kid && k.kty === 'RSA');
    if (!jwk) return false;
    return verify('RSA-SHA256', Buffer.from(`${parts[0]}.${parts[1]}`), createPublicKey({ key: jwk, format: 'jwk' }), Buffer.from(parts[2], 'base64url'));
  } catch {
    return false;
  }
}
