/**
 * venueHubs.js — 競馬場別「AI予想（無料）」入口ページの選定・文面・構造化データ（純関数）
 *
 * 正本: docs/measurements/SEARCH_HUBS_2026_12.md（MK 2026-12-05「訪問者を増やして。検索に出るページづくり」）
 *
 * 検索の受け皿: 「川崎競馬 ai予想 無料」「中央競馬 ai予想 無料」等。開催日ごとの URL（/free-prediction/nankan/<日付>-<場>）は
 * 毎日入れ替わり、Search Console で「クロール済み - インデックス未登録」が多い。そこで競馬場ごとに恒久 URL
 * （/free-prediction/<場>）を置き、deploy と時刻に応じて「次の開催（無ければ直近）の無料 AI 予想」へ中身を入れ替える。
 *
 * 🔴 公開範囲は既存の無料予想（未登録）と同じ。レース展望の文章・レース条件・日付ページへのリンクだけを出す。
 *    印・AI指数・買い目は出さない（ここでは扱わない）。
 * 🔴 的中は「的中したレース」だけを出す（不的中の行・分母・率は出さない。全件は /archive）。
 * 🔴 的中率・回収率を計算しない（2026-10-19 の固定）。archive の isHit と umatan をそのまま読むだけ。
 */

/** 競馬場別入口。slug は予想ファイル名（南関）と /course の venueSlug に合わせる。statsSlug は /stats/<slug>。 */
export const VENUE_HUBS = Object.freeze([
  { slug: 'ooi', name: '大井', category: 'nankan', statsSlug: 'ohi' },
  { slug: 'kawasaki', name: '川崎', category: 'nankan', statsSlug: 'kawasaki' },
  { slug: 'funabashi', name: '船橋', category: 'nankan', statsSlug: 'funabashi' },
  { slug: 'urawa', name: '浦和', category: 'nankan', statsSlug: 'urawa' },
  { slug: 'nakayama', name: '中山', category: 'jra', statsSlug: 'nakayama' },
  { slug: 'hanshin', name: '阪神', category: 'jra', statsSlug: 'hanshin' },
  { slug: 'chukyo', name: '中京', category: 'jra', statsSlug: 'chukyo' },
  { slug: 'tokyo', name: '東京', category: 'jra', statsSlug: 'tokyo' },
  { slug: 'kyoto', name: '京都', category: 'jra', statsSlug: 'kyoto' },
  { slug: 'kokura', name: '小倉', category: 'jra', statsSlug: 'kokura' },
  { slug: 'niigata', name: '新潟', category: 'jra', statsSlug: 'niigata' },
  { slug: 'fukushima', name: '福島', category: 'jra', statsSlug: 'fukushima' },
  { slug: 'sapporo', name: '札幌', category: 'jra', statsSlug: 'sapporo' },
  { slug: 'hakodate', name: '函館', category: 'jra', statsSlug: 'hakodate' },
]);

export const HUB_SLUGS = Object.freeze(VENUE_HUBS.map((h) => h.slug));

const BY_SLUG = new Map(VENUE_HUBS.map((h) => [h.slug, h]));
const BY_NAME = new Map(VENUE_HUBS.map((h) => [h.name, h]));

export const hubPath = (slug) => `/free-prediction/${slug}`;
export const hubBySlug = (slug) => BY_SLUG.get(slug) || null;
/** 「大井」等の日本語名から入口を引く（「大井競馬場」「大井・船橋」は分けてから渡す）。 */
export const hubByName = (name) => BY_NAME.get(String(name ?? '').replace(/競馬場?$/, '').trim()) || null;

export const categoryLabel = (category) => (category === 'jra' ? '中央競馬' : '南関競馬');
export const categoryPath = (category) => (category === 'jra' ? '/free-prediction/jra' : '/free-prediction/nankan');

/** 「大井・船橋」のような複数会場表記を入口の配列にする（未知の名前は捨てる・重複なし）。 */
export function hubsForVenueNames(names) {
  const out = [];
  for (const raw of Array.isArray(names) ? names : [names]) {
    for (const part of String(raw ?? '').split(/[・,、\s]+/)) {
      const hub = hubByName(part);
      if (hub && !out.includes(hub)) out.push(hub);
    }
  }
  return out;
}

const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;

/**
 * 日本時間のこの時刻以降の build は、翌日を「次の開催」の基準日にする。
 *   中央: 最終レースは 16 時台。翌日の予想の取込（土曜 18 時台）の build で日曜へ切り替わる。
 *   南関: ナイターは 21 時前に終わる。翌日の予想の取込（23 時）の build で翌日へ切り替わる。
 */
export const HUB_CUTOVER_HOUR_JST = Object.freeze({ jra: 17, nankan: 21 });

/**
 * 入口ページの基準日（YYYY-MM-DD・日本時間）。Netlify は UTC で動くので +9h して暦日を取る。
 * 🔴 prerender は build の時刻で中身が決まる。夕方〜夜の取込（結果・翌日の予想）の build で翌日の予想へ切り替わるよう、
 *    cutoverHour 以降は翌日を基準にする（その日の開催は「前回」へ回る）。
 */
export function todayJst(now = Date.now(), cutoverHour = 24) {
  return new Date(now + (9 + (24 - cutoverHour)) * 60 * 60 * 1000).toISOString().slice(0, 10);
}

/**
 * 予想のある日付の一覧から「次の開催（今日以降で最も早い日）」と「直近の過去の開催」を選ぶ。
 * @param {string[]} dates
 * @param {string} today YYYY-MM-DD
 * @returns {{ upcoming: string[], latestPast: string|null }} upcoming は昇順
 */
export function splitByToday(dates, today) {
  const valid = [...new Set((Array.isArray(dates) ? dates : []).filter((d) => typeof d === 'string' && DATE_RE.test(d)))].sort();
  const upcoming = valid.filter((d) => d >= today);
  const past = valid.filter((d) => d < today);
  return { upcoming, latestPast: past.length ? past[past.length - 1] : null };
}

/** 南関の予想ファイル名（YYYY-MM-DD-<slug>.json）から、その場の開催日を取り出す。 */
export function nankanDatesForSlug(fileNames, slug) {
  const re = new RegExp(`^(\\d{4}-\\d{2}-\\d{2})-${slug}\\.json$`);
  const out = [];
  for (const f of Array.isArray(fileNames) ? fileNames : []) {
    const m = typeof f === 'string' ? f.match(re) : null;
    if (m) out.push(m[1]);
  }
  return out.sort();
}

/** 日付ページ内の特定レースへのリンク（RaceDayBoard が `#race-<会場index>-<R>` を読んでそのレースを開く）。 */
export function raceDeepLink(category, { date, venueSlug, venueIndex = 0, raceNumber }) {
  const base = category === 'jra' ? `/free-prediction/jra/${date}` : `/free-prediction/nankan/${date}-${venueSlug}`;
  return Number.isInteger(raceNumber) ? `${base}#race-${venueIndex}-${raceNumber}` : base;
}

/** 日付ページ（その日の全レース）へのリンク。 */
export function dayPagePath(category, { date, venueSlug }) {
  return category === 'jra' ? `/free-prediction/jra/${date}` : `/free-prediction/nankan/${date}-${venueSlug}`;
}

/**
 * その競馬場で的中したレース（新しい順）。不的中・配当不明は出さない。
 * @param {Array} archive archiveResults.json / archiveResultsJra.json（{ date, venue, races:[{ isHit, umatan, result, ... }] }）
 * @param {string} venueName 「川崎」等
 * @param {{ limit?: number }} [opts]
 */
export function recentHitsForVenue(archive, venueName, { limit = 8 } = {}) {
  const hits = [];
  const days = (Array.isArray(archive) ? archive : [])
    .filter((d) => d && typeof d.date === 'string' && DATE_RE.test(d.date) && Array.isArray(d.races))
    .sort((a, b) => (a.date < b.date ? 1 : a.date > b.date ? -1 : 0));
  for (const day of days) {
    const races = [...day.races].sort((a, b) => (Number(b?.raceNumber) || 0) - (Number(a?.raceNumber) || 0));
    for (const r of races) {
      const venue = r?.venue || day.venue;
      if (venue !== venueName) continue;
      if (r?.isHit !== true) continue;
      const payout = Number(r?.umatan?.payout);
      if (!Number.isFinite(payout) || payout <= 0) continue;
      hits.push({
        date: day.date,
        raceNumber: Number(r.raceNumber) || null,
        raceName: String(r.displayName || r.raceName || '').trim(),
        first: r?.result?.first?.name || null,
        second: r?.result?.second?.name || null,
        combination: String(r?.umatan?.combination || '').replace('-', '→'),
        payout,
      });
      if (hits.length >= limit) return hits;
    }
  }
  return hits;
}

/** 直近 days 日の的中のうち配当が最も高いもの（無ければ null）。 */
export function topHitWithin(archive, venueName, { today, days = 90 } = {}) {
  const all = recentHitsForVenue(archive, venueName, { limit: 10000 });
  const from = new Date(Date.parse(`${today}T00:00:00Z`) - days * 86400000).toISOString().slice(0, 10);
  let best = null;
  for (const h of all) {
    if (h.date < from) break;
    if (!best || h.payout > best.payout) best = h;
  }
  return best;
}

export const yen = (n) => `${Number(n).toLocaleString('ja-JP')}円`;

/** 入口ページの title（BaseLayout が「 | KEIBA Intelligence」を付ける）。 */
export function hubTitle(hub) {
  return `${hub.name}競馬 AI予想【無料】今日の全レース`;
}

/** 入口ページの description。次の開催があればその日付とレース数を先頭に置く。 */
export function hubDescription(hub, { featuredDateLabel = null, raceCount = 0 } = {}) {
  const lead = featuredDateLabel && raceCount > 0
    ? `${featuredDateLabel}の${hub.name}競馬 全${raceCount}レースのAI予想を無料公開。`
    : `${hub.name}競馬の全レースのAI予想を無料公開。`;
  return `${lead}馬柱・過去走・AI短評・展開予想を登録なしで見られます。${hub.name}での最近の的中とデータも掲載。`;
}

/**
 * 入口ページの FAQ（画面に出す内容と JSON-LD の両方に同じものを使う）。
 * 🔴 「有料」を前に出さない（MK 2026-11-05）。プレミアムは自然な一言にとどめる。
 */
export function hubFaq(hub, { featuredDateLabel = null, raceCount = 0, hits = [], hitDateLabel = (d) => d } = {}) {
  const faq = [
    {
      q: `${hub.name}競馬のAI予想は無料で見られますか？`,
      a: `はい。${hub.name}競馬の全レースについて、馬柱・過去走・AI短評・展開予想を登録なしで無料公開しています。無料会員に登録すると印（◎○▲△）も見られます。AI指数の数値と馬単の買い目は月額プレミアムでご利用いただけます。`,
    },
    {
      q: `${hub.name}競馬のAI予想はいつ公開されますか？`,
      a: featuredDateLabel && raceCount > 0
        ? `開催前日の夜に、その日の全レースのAI予想を公開します。いまは${featuredDateLabel}の${hub.name}競馬 全${raceCount}レースを公開中です。`
        : `開催前日の夜に、その日の全レースのAI予想を公開します。`,
    },
  ];
  if (hits.length > 0) {
    const sample = hits.slice(0, 3).map((h) => `${hitDateLabel(h.date)}の${h.raceNumber}R（馬単 ${yen(h.payout)}）`).join('、');
    faq.push({
      q: `${hub.name}競馬で最近AI予想が的中したレースは？`,
      a: `直近では${sample}などを的中しています。`,
    });
  }
  return faq;
}

/** BreadcrumbList と FAQPage の JSON-LD（@graph）。origin は sitemap.js の SITE_ORIGIN（循環 import を避けて引数で受ける）。 */
export function hubJsonLd(hub, faq, origin) {
  if (!origin) throw new Error('hubJsonLd: origin が必要');
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: '無料AI予想', item: `${origin}/free-prediction` },
          { '@type': 'ListItem', position: 3, name: categoryLabel(hub.category), item: `${origin}${categoryPath(hub.category)}` },
          { '@type': 'ListItem', position: 4, name: `${hub.name}競馬 AI予想`, item: `${origin}${hubPath(hub.slug)}` },
        ],
      },
      faqPageLd(faq),
    ],
  };
}

export function faqPageLd(faq) {
  return {
    '@type': 'FAQPage',
    mainEntity: faq.map((f) => ({ '@type': 'Question', name: f.q, acceptedAnswer: { '@type': 'Answer', text: f.a } })),
  };
}

/**
 * 入口・有馬記念ページ（SSR）の CDN キャッシュ。
 * 🔴 Netlify Functions の回数を増やさない: 応答は Netlify の durable キャッシュ（全 edge で共有）に 1 時間置き、deploy で自動的に破棄される。
 *    1 ページあたりの関数実行は「1 時間に 1 回程度＋deploy ごとに 1 回」。
 * 🔴 ナビの表示（ログイン中か）は ki_session で変わるため、キャッシュの鍵に ki_session を入れる（未ログインは全員で 1 つを共有）。
 *    クエリは Deploy Preview の見え方プレビュー（view・key）だけを鍵にし、utm 等で分けない。
 */
export const HUB_CACHE_HEADERS = Object.freeze({
  'Cache-Control': 'public, max-age=0, must-revalidate',
  'Netlify-CDN-Cache-Control': 'public, durable, s-maxage=3600, stale-while-revalidate=86400',
  'Netlify-Vary': 'query=view|key,cookie=ki_session',
});

export function applyHubCacheHeaders(headers) {
  for (const [k, v] of Object.entries(HUB_CACHE_HEADERS)) headers.set(k, v);
}
