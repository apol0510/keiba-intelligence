/**
 * activation.js — 有料会員の活性化率（加入後 48 時間以内に有料の予想を開いたか）の記録と集計
 *
 * 正本: docs/measurements/ACTIVATION_2026_12.md
 *
 * 記録（Netlify Blobs `ki-activation`）: `v/<sha256(email) 先頭 32>/<YYYY-MM-DD JST>` → { at }（その日の最初の閲覧時刻）
 *   - 有料ページ（/prediction/*）を描画したときだけ、会員 × 日 で 1 回書く（同じ日の 2 回目からは Cookie の印で書かない）。
 *   - 🔴 メールアドレス・見たレース・買い目は保存しない。
 *   - 🔴 失敗・遅延でページを止めない。
 * 集計: Stripe の契約（開始・終了時刻）と突き合わせ、件数だけにする（会員・契約を識別できる値を出さない）。
 */
import { createHash } from 'node:crypto';

export const ACTIVATION_SCHEMA = 'ki.activation/v1';
export const ACTIVATION_STORE = 'ki-activation';
export const VIEW_MARK_COOKIE = 'ki_pv';
export const WINDOW_HOURS = 48;
export const EARLY_CHURN_DAYS = 14;
/** KIポイントのログイン記録が始まった日（加入後の再訪の代わりの指標に使う） */
export const VISIT_LOG_START = '2026-12-02';

const HOUR = 3600000;
const DAY = 24 * HOUR;
const JST = 9 * HOUR;
const WRITE_TIMEOUT_MS = 800;
const PRODUCTION_HOSTS = new Set(['keiba-intelligence.jp', 'www.keiba-intelligence.jp']);

export const jstDay = (ms) => new Date(ms + JST).toISOString().slice(0, 10);
const jstMidnight = (day) => Date.parse(`${day}T00:00:00+09:00`);

/** JST の月曜始まりの週 */
export function weekOf(ms) {
  const d = new Date(ms + JST);
  return new Date(d.getTime() - ((d.getUTCDay() + 6) % 7) * DAY).toISOString().slice(0, 10);
}

const memberHash = (email) => createHash('sha256').update(String(email || '').trim().toLowerCase()).digest('hex').slice(0, 32);
export const viewPrefix = (email) => `v/${memberHash(email)}/`;

async function openStore() {
  const { getStore } = await import('@netlify/blobs');
  return getStore(ACTIVATION_STORE);
}

/**
 * 有料ページの閲覧を記録する（/prediction/* の frontmatter で、入場判定の後に呼ぶ）。
 * @returns {Promise<'recorded'|'skipped'|'failed'>}
 */
export async function recordPremiumView(Astro, entitlement, { store = null, nowMs = Date.now(), timeoutMs = WRITE_TIMEOUT_MS } = {}) {
  try {
    if (!entitlement?.showBetting || !entitlement.email || entitlement.preview) return 'skipped';
    const host = String(Astro.request.headers.get('host') || '').toLowerCase().split(':')[0];
    if (!PRODUCTION_HOSTS.has(host)) return 'skipped';
    const day = jstDay(nowMs);
    const hash = memberHash(entitlement.email);
    // 同じ端末を別の会員が使っても取り違えないよう、印に会員のハッシュの先頭を含める
    const mark = `${day}.${hash.slice(0, 8)}`;
    if (Astro.cookies.get(VIEW_MARK_COOKIE)?.value === mark) return 'skipped';

    let timer;
    const timeout = new Promise((_, reject) => { timer = setTimeout(() => reject(new Error('timeout')), timeoutMs); });
    const write = (async () => {
      const s = store || await openStore();
      await s.setJSON(`v/${hash}/${day}`, { at: nowMs }, { onlyIfNew: true });
    })();
    write.catch(() => {});
    try { await Promise.race([write, timeout]); } finally { clearTimeout(timer); }

    Astro.cookies.set(VIEW_MARK_COOKIE, mark, { path: '/prediction', httpOnly: true, secure: true, sameSite: 'lax', maxAge: 2 * 24 * 3600 });
    return 'recorded';
  } catch (err) {
    console.error('⚠️ activation: view not recorded:', err?.message === 'timeout' ? 'timeout' : err?.name || 'error');
    return 'failed';
  }
}

/* ---------------- 集計 ---------------- */

/** KI の月額契約だけを { email, joinMs, endMs } にする。支払いが成立しなかった契約は数えない。 */
export function contractsOf(subscriptions) {
  const out = [];
  for (const s of subscriptions || []) {
    const email = String(s?.metadata?.ki_email || '').trim().toLowerCase();
    if (!email || !s.metadata.ki_plan) continue; // 同じ Stripe アカウントの他事業の契約を除く
    if (s.status === 'incomplete' || s.status === 'incomplete_expired') continue;
    const joinSec = Number(s.start_date || s.created);
    if (!Number.isFinite(joinSec) || joinSec <= 0) continue;
    const ended = s.status === 'canceled' ? Number(s.ended_at || s.canceled_at) : NaN;
    out.push({ email, joinMs: joinSec * 1000, endMs: Number.isFinite(ended) && ended > 0 ? ended * 1000 : null });
  }
  return out.sort((a, b) => a.joinMs - b.joinMs);
}

const inWindow = (times, joinMs) => times.some((t) => t > joinMs && t <= joinMs + WINDOW_HOURS * HOUR);

/**
 * @param {object} o
 * @param {{email,joinMs,endMs}[]} o.contracts
 * @param {(email: string, joinMs: number) => Promise<number[]>} o.viewTimes  有料ページの閲覧時刻
 * @param {(email: string) => Promise<number[]>} o.visitTimes                 ログインポイントの時刻
 * @param {string|null} o.instrumentedFrom 閲覧を漏れなく記録している最初の日（JST）。無ければ活性化率は出さない
 */
export async function summarizeActivation({ contracts, viewTimes, visitTimes, instrumentedFrom = null, nowMs = Date.now() }) {
  const viewFromMs = instrumentedFrom ? jstMidnight(instrumentedFrom) : Infinity;
  const visitFromMs = jstMidnight(VISIT_LOG_START);
  const weeks = new Map();
  const cell = () => ({ contracts: 0, ended_14d: 0 });
  const relation = {
    prediction_view_48h: { yes: cell(), no: cell() },
    site_visit_48h: { yes: cell(), no: cell() },
  };
  const seen = new Set();

  for (const c of contracts) {
    const rejoin = seen.has(c.email);
    seen.add(c.email);
    if (c.joinMs < visitFromMs || c.joinMs > nowMs) continue;

    const key = weekOf(c.joinMs);
    if (!weeks.has(key)) weeks.set(key, { week: key, joined: 0, rejoined: 0, view_due: 0, view_48h: 0, visit_due: 0, visit_48h: 0, churn_due: 0, ended_14d: 0 });
    const w = weeks.get(key);
    w.joined += 1;
    if (rejoin) w.rejoined += 1;

    const due = nowMs >= c.joinMs + WINDOW_HOURS * HOUR;
    const churnDue = nowMs >= c.joinMs + EARLY_CHURN_DAYS * DAY;
    const ended = c.endMs !== null && c.endMs <= c.joinMs + EARLY_CHURN_DAYS * DAY;
    if (churnDue) { w.churn_due += 1; if (ended) w.ended_14d += 1; }
    if (!due) continue;

    const tally = (name, yes) => {
      if (!churnDue) return;
      const r = relation[name][yes ? 'yes' : 'no'];
      r.contracts += 1;
      if (ended) r.ended_14d += 1;
    };
    const visited = inWindow(await visitTimes(c.email), c.joinMs);
    w.visit_due += 1;
    if (visited) w.visit_48h += 1;
    tally('site_visit_48h', visited);

    if (c.joinMs >= viewFromMs) {
      const viewed = inWindow(await viewTimes(c.email, c.joinMs), c.joinMs);
      w.view_due += 1;
      if (viewed) w.view_48h += 1;
      tally('prediction_view_48h', viewed);
    }
  }

  const list = [...weeks.values()].sort((a, b) => (a.week < b.week ? -1 : 1));
  const sum = (k) => list.reduce((n, w) => n + w[k], 0);
  const rate = (n, d) => (d > 0 ? Math.round((n / d) * 1000) / 10 : null);
  return {
    schema: ACTIVATION_SCHEMA,
    generated_at: new Date(nowMs).toISOString(),
    visit_log_from: VISIT_LOG_START,
    instrumented_from: instrumentedFrom,
    totals: {
      joined: sum('joined'),
      activation_rate_pct: rate(sum('view_48h'), sum('view_due')),
      activation_due: sum('view_due'),
      site_visit_48h_pct: rate(sum('visit_48h'), sum('visit_due')),
      site_visit_due: sum('visit_due'),
      early_churn_pct: rate(sum('ended_14d'), sum('churn_due')),
      early_churn_due: sum('churn_due'),
    },
    weeks: list,
    relation,
  };
}

/** 保存先から閲覧・ログインの時刻を読む口を作る（集計口で使う）。 */
export async function readers({ activationStore, pointsStore, pointsKeyOf }) {
  const { blobs } = await activationStore.list({ prefix: 'v/' });
  const keys = new Set(blobs.map((b) => b.key));
  const days = [...keys].map((k) => k.slice(-10)).sort();
  return {
    // 最初の記録の日は途中から始まっているので、翌日からを「漏れなく記録している日」とする
    instrumentedFrom: days.length ? jstDay(jstMidnight(days[0]) + DAY) : null,
    viewTimes: async (email, joinMs) => {
      const out = [];
      for (let i = 0; i <= WINDOW_HOURS / 24; i += 1) {
        const key = viewPrefix(email) + jstDay(joinMs + i * DAY);
        if (!keys.has(key)) continue;
        const v = await activationStore.get(key, { type: 'json' });
        if (Number.isFinite(v?.at)) out.push(v.at);
      }
      return out;
    },
    visitTimes: async (email) => {
      const doc = await pointsStore.get(pointsKeyOf(email), { type: 'json' });
      return (doc?.hist || []).filter((h) => typeof h?.key === 'string' && h.key.startsWith('login:') && Number.isFinite(h.at)).map((h) => h.at);
    },
  };
}
