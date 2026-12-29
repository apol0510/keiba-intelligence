import { test } from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync } from 'node:fs';
import { buildPlan, allocate, winProbabilities, ticketCandidates, raceKey, STYLES, BUDGETS } from './engine.js';
import * as P from './product.js';
import { buildReport } from './report.js';
import { createOnedayCheckout } from './checkout.js';
import { onedayMail, sendOnedayMail } from './mail.js';

const D = '2026-12-23';
const races = Array.from({ length: 12 }, (_, i) => ({ raceInfo: { raceNumber: i + 1, raceName: 'R', startTime: `${11 + Math.floor(i / 2)}:${i % 2 ? '30' : '00'}`, distance: 1400 },
  horses: Array.from({ length: 8 + (i % 5) }, (_, k) => ({ horseNumber: k + 1, horseName: `H${k + 1}`, pt: 70 + ((k * 7 + i * 3) % 40) })) }));
const day = { date: D, slug: `${D}-urawa`, venueName: '浦和', races };
const at = (t) => Date.parse(`${D}T${t}:00+09:00`);
const order = { style: 'balance', budget: 30000, tickets: [], races: [] };
const text = () => ({ outlook: '', pace: '', horse: () => '', style: () => '' });
function fakeStripe(existing = []) {
  const list = [...existing]; const created = []; const expired = [];
  return { created, expired, list, checkout: { sessions: {
    list: () => (async function* () { yield* list; })(),
    create: async (p) => { created.push(p); const s = { id: `cs_test_${'n'.repeat(12)}${created.length}`, url: 'https://checkout.stripe.com/x', status: 'open', payment_status: 'unpaid', created: 9e9, expires_at: 9e9, metadata: p.metadata }; list.push(s); return s; },
    expire: async (id) => { expired.push(id); } } } };
}
const paid = (n, slug = day.slug) => ({ id: `cs_test_paid${n}`, status: 'complete', payment_status: 'paid', created: n, metadata: { ki_product: 'ki_oneday', ki_day: slug } });

test('全ての買い方・予算・券種で、金額の合計が予算と一致し、買い目が重複しない', () => {
  for (const style of Object.keys(STYLES)) for (const budget of BUDGETS) for (const tickets of [[], ['wide'], ['umatan', 'sanrenpuku'], ['umaren']]) {
    const p = buildPlan(races, { style, budget, tickets });
    assert.equal(p.yen, budget); assert.equal(p.races.length, 3);
    for (const r of p.races) for (const g of r.groups) {
      assert.equal(new Set(g.bets.map((b) => b.horses.join('-'))).size, g.bets.length);
      for (const b of g.bets) assert.ok(b.yen >= 100 && b.yen % 100 === 0);
      if (tickets.length) assert.ok(tickets.includes(g.type));
    }
  }
});
test('同じ条件なら同じプラン・確率の合計は 1', () => {
  assert.deepEqual(buildPlan(races, order), buildPlan(races, order));
  const p = winProbabilities(races[0].horses); assert.ok(Math.abs(p.reduce((s, x) => s + x.p, 0) - 1) < 1e-9);
  assert.ok(ticketCandidates(p, 'wide').every((x) => x.p > 0 && x.p <= 1)); assert.deepEqual(allocate(2, [1, 1, 1]), [1, 1, 0]);
});
test('発走が近いレースは選ばない・残りが 3 未満なら受付しない', () => {
  assert.equal(P.eligibleRaces(D, races, at('10:15'))[0].raceInfo.raceNumber, 1);
  assert.equal(P.eligibleRaces(D, races, at('10:16'))[0].raceInfo.raceNumber, 2);
  assert.equal(P.saleState({ mode: 'live', raceDate: D, races, nowMs: at('15:00') }).reason, 'closed_today');
  assert.equal(P.saleState({ mode: 'live', raceDate: D, races, nowMs: at('09:00') + 864e5 }).reason, 'no_race_day');
  assert.equal(P.saleState({ mode: 'live', raceDate: D, races, nowMs: at('09:00') }).open, true);
});
test('販売モード: 本番は許可があるときだけ・プレビューは実の鍵で販売しない', () => {
  assert.equal(P.salesMode({ secretKey: 'sk_live_x', enabled: false }), 'closed');
  assert.equal(P.salesMode({ secretKey: 'sk_live_x', enabled: true }), 'live');
  assert.equal(P.salesMode({ secretKey: 'sk_live_x', enabled: true, preview: true }), 'closed');
  assert.equal(P.salesMode({ secretKey: 'sk_test_x', preview: true }), 'test');
  assert.equal(P.salesMode({ secretKey: 'sk_test_x', enabled: true }), 'closed');
});
test('入力の検証と metadata の往復', () => {
  assert.equal(P.parseOrder({ ...order, budget: 29999 }, races), null); assert.equal(P.parseOrder({ ...order, style: 'constructor' }, races), null);
  assert.equal(P.parseOrder({ ...order, races: [1, 2] }, races), null); assert.equal(P.parseOrder({ ...order, races: [1, 2, 99] }, races), null); assert.equal(P.parseOrder({ ...order, tickets: ['x'] }, races), null);
  const o = P.parseOrder({ ...order, races: [5, 3, 4], tickets: ['wide'] }, races);
  assert.deepEqual(P.fromMetadata(P.toMetadata(o, { slug: day.slug, atMs: 5 })), { slug: day.slug, atMs: 5, order: o });
  assert.equal(P.fromMetadata({ ki_plan: 'premium' }), null);
});
test('決済: 29,800 円・単発・会員の権限に触れる metadata なし', async () => {
  const s = fakeStripe(); const r = await createOnedayCheckout({ stripe: s, day, body: { ...order, price: 1 }, mode: 'live', nowMs: at('09:00'), base: 'https://x.test' });
  assert.equal(r.status, 200); const c = s.created[0];
  assert.equal(c.mode, 'payment'); assert.equal(c.line_items[0].price_data.unit_amount, 29800); assert.equal(c.line_items[0].price_data.currency, 'jpy');
  assert.equal(c.metadata.ki_plan, undefined); assert.equal(c.metadata.ki_email, undefined);
});
test('決済: 最初の流入元 ki_source は列挙値だけを session と payment_intent に付ける・注文の復元は変わらない', async () => {
  const go = async (source) => { const s = fakeStripe(); assert.equal((await createOnedayCheckout({ stripe: s, day, body: { ...order, ki_source: 'ai' }, mode: 'live', nowMs: at('09:00'), base: 'https://x.test', source })).status, 200); return s.created[0]; };
  const c = await go('youtube'); assert.equal(c.metadata.ki_source, 'youtube'); assert.equal(c.payment_intent_data.metadata.ki_source, 'youtube');
  const { ki_source: _, ...rest } = c.metadata; assert.deepEqual(P.fromMetadata(c.metadata), P.fromMetadata(rest));
  for (const bad of [undefined, null, '', 'evil', 'a@example.com']) assert.equal('ki_source' in (await go(bad)).metadata, false);
  assert.match(readFileSync(new URL('../../pages/oneday/checkout.js', import.meta.url), 'utf8'), /source: readFirstSourceCookie\(request\.headers\.get\('cookie'\)\)/);
});
test('3 名で満席・別の日の購入は数えない・同時申込の 4 人目は閉じる', async () => {
  const go = (s) => createOnedayCheckout({ stripe: s, day, body: order, mode: 'live', nowMs: at('09:00'), base: 'https://x.test' });
  const full = fakeStripe([paid(1), paid(2), paid(3)]); assert.equal((await go(full)).error, 'sold_out'); assert.equal(full.created.length, 0);
  assert.equal((await go(fakeStripe([paid(1), paid(2), paid(3, '2026-12-22-urawa')]))).status, 200);
  const race = fakeStripe([paid(1), paid(2)]); const orig = race.checkout.sessions.create;
  race.checkout.sessions.create = async (p) => { race.list.push(paid(3)); return orig(p); };
  assert.equal((await go(race)).error, 'sold_out'); assert.equal(race.expired.length, 1);
});
test('受付していないときは Stripe を呼ばない', async () => {
  const s = fakeStripe(); assert.equal((await createOnedayCheckout({ stripe: s, day, body: order, mode: 'closed', nowMs: at('09:00'), base: '' })).status, 503); assert.equal(s.created.length, 0);
});
test('レポート: 指定したレース・合計・全頭', () => {
  const r = buildReport(day, { order: { style: 'solid', budget: 10000, tickets: [], raceNumbers: [4, 6, 8] }, atMs: at('09:00') }, text);
  assert.deepEqual(r.races.map((x) => x.number), [4, 6, 8]); assert.equal(r.yen, 10000); assert.equal(r.races[0].horses.length, races[3].horses.length);
  for (const h of r.races[0].horses) assert.ok(h.top3 >= h.win && h.top3 <= 99);
});
test('メール: 支払い済みだけ・失敗は例外（Stripe が再送する）', async () => {
  const s = { id: 'cs_live_abcdefghijkl', payment_status: 'paid', customer_details: { email: 'a@example.com' }, metadata: P.toMetadata({ style: 'solid', budget: 30000, tickets: [], raceNumbers: [] }, { slug: day.slug, atMs: 1 }) };
  assert.ok(onedayMail(s, 'https://x.test').text.includes('https://x.test/oneday/report?sid=cs_live_abcdefghijkl'));
  assert.equal(onedayMail({ ...s, payment_status: 'unpaid' }, ''), null);
  await assert.rejects(sendOnedayMail(s, { base: '', env: {}, fetchImpl: async () => ({ ok: false }) }));
});

test('案内ページの実績は record.json と一致し、事例は払戻額の上位 3 日', async () => {
  const { styleStats, buildPreview, PREVIEW_DAYS } = await import('./proof.js'); const { dayBySlug } = await import('./raceDay.js');
  const read = (f) => JSON.parse(readFileSync(new URL(`../../data/${f}`, import.meta.url)));
  for (const [market, dir] of [['nankan', 'oneday'], ['jra', 'oneday/jra']]) {
  const rec = read(`${dir}/record.json`);
  for (const [id, rows] of Object.entries(rec.styles)) {
    const s = styleStats(rec, id); const pays = rows.map((r) => r[5]).sort((a, b) => b - a);
    assert.equal(s.top.ret, pays[0]); assert.deepEqual(rec.best[id].map((x) => x.ret), pays.slice(0, 3));
    for (const b of rec.best[id]) { assert.equal(b.won.length, b.hits); assert.equal(b.won.reduce((a, w) => a + w.ret, 0), b.ret); assert.ok(rows.some((r) => r[0] === b.date && r[4] === b.stake)); }
  }
  // 販売ページの見出し「N 開催日連続的中」が成り立つこと（崩れたら文言を直す）
  assert.equal(styleStats(rec, 'solid').streak, rec.styles.solid.length);
  assert.deepEqual(buildPreview(dayBySlug(PREVIEW_DAYS[market].slug)), read(`${dir}/preview.json`));
  }
});
test('受付終了は、3 レース選べる最後の時刻と一致する', () => {
  const c = P.closesAtMs(day.date, day.races);
  assert.ok(P.eligibleRaces(day.date, day.races, c).length >= 3); assert.ok(P.eligibleRaces(day.date, day.races, c + 1).length < 3);
});

test('同じ日に 2 場ある日は、受付が遅くまで開いている場を並び順によらず選ぶ', async () => {
  const { pickVenue } = await import('./raceDay.js');
  const venue = (venueSlug, times) => ({ venueSlug, data: { predictions: times.map((startTime) => ({ raceInfo: { startTime }, horses: [1, 2, 3, 4, 5] })) } });
  const early = venue('funabashi', ['12:10', '17:00', '17:35', '18:10']); const late = venue('ooi', ['14:55', '19:35', '20:10', '20:50']);
  assert.equal(pickVenue('2026-12-24', [early, late]).venueSlug, 'ooi');
  assert.equal(pickVenue('2026-12-24', [late, early]).venueSlug, 'ooi');
  assert.equal(pickVenue('2026-12-24', []), undefined);
});

test('有料会員限定: 会員だけが入れ、未ログイン・無料会員・判定の失敗は入れない', async () => {
  const { memberRedirect, onedayGate } = await import('./access.js');
  assert.equal(memberRedirect({ tier: 'premium', authenticated: true }), null);
  assert.equal(memberRedirect({ tier: 'light', authenticated: true }), null);
  assert.equal(memberRedirect({ tier: 'free', authenticated: true }), '/mypage');
  for (const e of [{ tier: 'guest' }, { tier: 'gold' }, {}, null, undefined]) assert.equal(memberRedirect(e), '/login');
  assert.equal(await onedayGate({ request: { headers: new Headers() }, url: new URL('https://keiba-intelligence.jp/oneday') }), '/login');
  assert.equal(await onedayGate(null), '/login');
});
test('非公開: ONE DAY の全ページは入場の判定を通し、公開のページ・配信設定・sitemap に名前を出さない', () => {
  const read = (f) => readFileSync(new URL(`../../../${f}`, import.meta.url), 'utf8');
  for (const f of ['index', 'sample', 'record', 'report']) {
    const s = read(`src/pages/oneday/${f}.astro`);
    assert.match(s, /export const prerender = false/, f); assert.match(s, /await onedayGate\(Astro\)/, f); assert.match(s, /noindex, nofollow/, f);
  }
  const api = read('src/pages/oneday/checkout.js');
  assert.ok(api.indexOf('await onedayGate(context)') < api.indexOf('await request.json()'));
  for (const f of ['src/pages/tokushoho.astro', 'src/pages/index.astro', 'src/pages/sitemap.xml.js', 'netlify.toml', 'src/layouts/BaseLayout.astro']) assert.doesNotMatch(read(f), /one ?day/i, f);
  for (const f of ['mypage', 'pricing', 'prediction/nankan/index', 'prediction/[slug]', 'free-prediction/nankan/index', 'prediction/jra/index', 'free-prediction/jra/index']) {
    const s = read(`src/pages/${f}.astro`);
    assert.match(s, /export const prerender = false/, f); assert.match(s, /<MemberCard member=\{!memberRedirect\((view|ent)\)\}/, f);
  }
});

test('中央: 全場のレースを一意の番号で扱い、同じレース番号でも場を取り違えない', async () => {
  const { jraShape, dayBySlug, raceDayFor } = await import('./raceDay.js');
  const src = { date: D, venues: ['中山', '阪神'].map((venueName, i) => ({ venueName, featureScores: { v: venueName }, data: { predictions: races.map((r) => ({ ...r, horses: r.horses.map((h) => ({ ...h, horseName: `${venueName}${h.horseNumber}`, pt: h.pt + (i ? h.horseNumber : 0) })) })) } })) };
  const j = jraShape(src); assert.equal(j.slug, `${D}-jra`); assert.equal(j.races.length, 24); assert.equal(new Set(j.races.map(raceKey)).size, 24);
  assert.equal(src.venues[0].data.predictions[0].raceInfo.key, undefined); // 元のデータを書き換えない
  assert.deepEqual(j.featuresOf(j.races[12]), { v: '阪神' });
  const o = P.parseOrder({ ...order, races: [911, 611, 901] }, j.races); assert.deepEqual(o.raceNumbers, [611, 901, 911]);
  assert.equal(P.parseOrder({ ...order, races: [1, 2, 3] }, j.races), null);
  const got = P.fromMetadata(P.toMetadata(o, { slug: j.slug, atMs: at('08:00') })); assert.deepEqual(got.order, o);
  const r = buildReport(j, got, text);
  assert.deepEqual(r.races.map((x) => [x.place, x.number]), [['阪神', 1], ['中山', 11], ['阪神', 11]]); assert.deepEqual(r.races.map((x) => x.label), ['阪神1R', '中山11R', '阪神11R']);
  for (const x of r.races) assert.ok(x.horses.every((h) => h.name.startsWith(x.place))); assert.equal(r.yen, 30000);
  assert.equal(jraShape({ date: D, venues: [] }), null);
  // 実データ: 今日の開催日を、後の日付のデータがあっても選ぶ
  const past = Date.parse('2026-12-19T09:00:00+09:00'); assert.equal(raceDayFor('jra', past).date, '2026-12-19'); assert.equal(raceDayFor('nankan', Date.parse('2026-12-22T09:00:00+09:00')).slug, '2026-12-22-urawa');
  assert.equal(dayBySlug('2026-12-20-jra').races.length, 36); assert.equal(dayBySlug('2026-12-21-jra'), null);
});
test('残席は南関と中央で別々に 3 名・価格は同じ', async () => {
  const j = { ...day, slug: `${D}-jra`, venueName: '中央' }; const s = fakeStripe([paid(1), paid(2), paid(3)]);
  const r = await createOnedayCheckout({ stripe: s, day: j, body: order, mode: 'live', nowMs: at('09:00'), base: 'https://x.test' });
  assert.equal(r.status, 200); assert.equal(s.created[0].line_items[0].price_data.unit_amount, 29800); assert.match(s.created[0].line_items[0].price_data.product_data.name, /中央/); assert.match(s.created[0].cancel_url, /m=jra/);
  const full = fakeStripe([1, 2, 3].map((n) => paid(n, j.slug))); assert.equal((await createOnedayCheckout({ stripe: full, day: j, body: order, mode: 'live', nowMs: at('09:00'), base: '' })).error, 'sold_out');
  assert.equal(P.marketOf(j.slug), 'jra'); assert.equal(P.marketOf(day.slug), 'nankan'); assert.equal(P.isMarket('constructor'), false);
});
