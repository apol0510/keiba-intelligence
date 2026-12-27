/**
 * jraGradedRaces.js — 中央重賞の特設ページ（/free-prediction/jusho/<slug>）の事実・過去の結果・当日の AI 予想の検出（純関数）
 *
 * 正本: docs/measurements/SEARCH_HUBS_2026_12.md §10
 *
 * 🔴 レースを増やす手順: JRA_GRADED_RACES に 1 行足し、`node scripts/buildJraGradedHistory.mjs` を実行して JSON を commit する。
 *    ページ・sitemap・入口・ほかの重賞へのリンクは、この配列から自動で出る。
 * 🔴 ページに出すレースの事実は次の 2 つだけ:
 *    1. JRA_GRADED_RACES（JRA 公式「2027 重賞レース一覧」の開催日・競馬場・コース・格・出走条件）
 *    2. src/data/graded/jraGradedHistory.json（JRA 公式のレース成績データ）
 *    傾向の文は 2. から機械的に数えたものだけ。
 * 🔴 当日の AI 予想は、既存の無料予想（JRA の予想 JSON）にそのレースがあるときだけ表示する。
 */

export const JRA_GRADED_BASE_PATH = '/free-prediction/jusho';

const race = (r) => Object.freeze({
  ...r,
  path: `${JRA_GRADED_BASE_PATH}/${r.slug}`,
  year: Number(r.date.slice(0, 4)),
  // 発走（15 時台）の後はサイト内の入口を自動で閉じる
  entryExpiresAt: `${r.date}T16:00:00+09:00`,
});

/**
 * 開催日順。jraName は JRA 公式の重賞一覧での表記（過去の成績の照合に使う）。aliases は予想 JSON のレース名の別表記。
 * 出典: https://www.jra.go.jp/datafile/seiseki/replay/2027/jyusyo.html（2026-12-28 確認）
 */
export const JRA_GRADED_RACES = Object.freeze([
  race({ slug: 'nakayama-kinpai', name: '中山金杯', jraName: '中山金杯', aliases: [], grade: 'GIII', date: '2027-01-04', venue: '中山', venueSlug: 'nakayama', surface: '芝', distance: 2000, condition: '4歳以上' }),
  race({ slug: 'kyoto-kinpai', name: '京都金杯', jraName: '京都金杯', aliases: [], grade: 'GIII', date: '2027-01-04', venue: '京都', venueSlug: 'kyoto', surface: '芝', distance: 1600, condition: '4歳以上' }),
  race({ slug: 'fairy-stakes', name: 'フェアリーS', jraName: 'フェアリーS', aliases: ['フェアリーステークス'], grade: 'GIII', date: '2027-01-10', venue: '中山', venueSlug: 'nakayama', surface: '芝', distance: 1600, condition: '3歳牝馬' }),
  race({ slug: 'shinzan-kinen', name: 'シンザン記念', jraName: 'シンザン記念', aliases: [], grade: 'GIII', date: '2027-01-11', venue: '京都', venueSlug: 'kyoto', surface: '芝', distance: 1600, condition: '3歳' }),
  race({ slug: 'keisei-hai', name: '京成杯', jraName: '京成杯', aliases: [], grade: 'GIII', date: '2027-01-17', venue: '中山', venueSlug: 'nakayama', surface: '芝', distance: 2000, condition: '3歳' }),
  race({ slug: 'nikkei-shinshun-hai', name: '日経新春杯', jraName: '日経新春杯', aliases: [], grade: 'GII', date: '2027-01-17', venue: '京都', venueSlug: 'kyoto', surface: '芝', distance: 2400, condition: '4歳以上' }),
  race({ slug: 'kokura-himba-stakes', name: '小倉牝馬S', jraName: '小倉牝馬S', aliases: ['小倉牝馬ステークス'], grade: 'GIII', date: '2027-01-23', venue: '小倉', venueSlug: 'kokura', surface: '芝', distance: 2000, condition: '4歳以上牝馬' }),
  race({ slug: 'ajcc', name: 'AJCC', jraName: 'アメリカJCC', aliases: ['アメリカJCC', 'アメリカジョッキークラブカップ', 'アメリカジョッキークラブC'], grade: 'GII', date: '2027-01-24', venue: '中山', venueSlug: 'nakayama', surface: '芝', distance: 2200, condition: '4歳以上' }),
  race({ slug: 'procyon-stakes', name: 'プロキオンS', jraName: 'プロキオンS', aliases: ['プロキオンステークス'], grade: 'GII', date: '2027-01-24', venue: '京都', venueSlug: 'kyoto', surface: 'ダート', distance: 1800, condition: '4歳以上' }),
  race({ slug: 'negishi-stakes', name: '根岸S', jraName: '根岸S', aliases: ['根岸ステークス'], grade: 'GIII', date: '2027-01-31', venue: '東京', venueSlug: 'tokyo', surface: 'ダート', distance: 1400, condition: '4歳以上' }),
  race({ slug: 'silk-road-stakes', name: 'シルクロードS', jraName: 'シルクロードS', aliases: ['シルクロードステークス'], grade: 'GIII', date: '2027-01-31', venue: '京都', venueSlug: 'kyoto', surface: '芝', distance: 1200, condition: '4歳以上' }),
]);

export const JRA_GRADED_PATHS = Object.freeze(JRA_GRADED_RACES.map((r) => r.path));

export function gradedRaceBySlug(slug) {
  return JRA_GRADED_RACES.find((r) => r.slug === slug) || null;
}

/** まだ発走していない重賞（開催日順）。 */
export function upcomingGradedRaces(now = new Date(), races = JRA_GRADED_RACES) {
  const t = (now instanceof Date ? now : new Date(now)).getTime();
  if (!Number.isFinite(t)) return [];
  return races.filter((r) => t < Date.parse(r.entryExpiresAt)).sort((a, b) => a.date.localeCompare(b.date));
}

/** 次に重賞がある開催日のレース（同じ日に 2 つあれば両方）。 */
export function nextGradedRaces(now = new Date(), races = JRA_GRADED_RACES) {
  const list = upcomingGradedRaces(now, races);
  return list.filter((r) => r.date === list[0].date);
}

/** 読めるレース名（かな・「杯」「Ｓ」などを含む）。文字化けや空の名前はこれに当たらない。 */
const READABLE_NAME_RE = /[ぁ-んァ-ヶ]|杯|賞|記念|特別|[ＳＣＬSCL]/;

/** 全角英数・空白の揺れをそろえる（「フェアリーＳ ＧⅢ」→「フェアリーSGIII」）。 */
const normalizeName = (s) => String(s || '').normalize('NFKC').replace(/\s+/g, '');

/**
 * JRA の 1 開催日データ（loadJraRaceDayByDate の戻り値）からそのレースを探す。
 * レース名で見つける。名前が空・文字化けで読めないときだけ「同じ場・同じ距離の 11R」で認める。
 * @returns {{ venueIndex:number, race:object } | null}
 */
export function findGradedRace(day, spec) {
  if (!day || !spec || day.date !== spec.date) return null;
  const venues = Array.isArray(day.venues) ? day.venues : [];
  const names = [spec.name, ...spec.aliases].map(normalizeName);
  for (let vi = 0; vi < venues.length; vi += 1) {
    const v = venues[vi];
    if (v?.venueName !== spec.venue) continue;
    const races = Array.isArray(v?.data?.predictions) ? v.data.predictions : [];
    const byName = races.find((r) => names.some((n) => normalizeName(r?.raceInfo?.raceName).includes(n)));
    if (byName) return { venueIndex: vi, race: byName };
    const byShape = races.find((r) => r?.raceInfo?.raceNumber === 11 && Number(r?.raceInfo?.distance) === spec.distance
      && !READABLE_NAME_RE.test(String(r?.raceInfo?.raceName || '')));
    if (byShape) return { venueIndex: vi, race: byShape };
  }
  return null;
}

/** その行が今年と同じコース（競馬場・芝ダート・距離）か。 */
export const isSameCourse = (row, spec) => row.venue === spec.venue && row.surface === spec.surface && row.distance === spec.distance;

/**
 * 過去の結果から言える傾向（数えた事実だけ）。
 * @param {Array<object>} rows jraGradedHistory.json の 1 レース分（年の新しい順）
 */
export function summarizeGradedHistory(rows, spec) {
  const list = Array.isArray(rows) ? rows : [];
  const counts = new Map();
  const winners = list.flatMap((r) => r.winners); // 1 着同着の年は 2 頭とも数える
  for (const w of winners) counts.set(w.popularity, (counts.get(w.popularity) || 0) + 1);
  const years = list.map((r) => r.year);
  const same = list.filter((r) => isSameCourse(r, spec));
  return {
    years: list.length,
    from: years.length ? Math.min(...years) : null,
    to: years.length ? Math.max(...years) : null,
    popularity: [...counts.entries()].sort((a, b) => a[0] - b[0]).map(([popularity, count]) => ({ popularity, count })),
    favoriteWins: list.filter((r) => r.favoriteFinish === 1).length,
    favoriteTop3: list.filter((r) => r.favoriteFinish >= 1 && r.favoriteFinish <= 3).length,
    longshotWins: winners.filter((w) => w.popularity >= 6).length,
    sameCourseCount: same.length,
    allSameCourse: list.length > 0 && same.length === list.length,
    fastestSameCourse: same.length ? [...same].sort((a, b) => a.time.localeCompare(b.time))[0] : null,
  };
}

/** 勝ち馬の名前（1 着同着の年は「A・B」）。 */
export const winnerNames = (row) => row.winners.map((w) => w.horse).join('・');

/** 傾向の文（数えた事実だけ）。 */
export function gradedTrendLines(rows, spec) {
  const s = summarizeGradedHistory(rows, spec);
  if (s.years < 3) return [];
  const lines = [`過去${s.years}年（${s.from}〜${s.to}年）の勝ち馬の人気は、${s.popularity.map((p) => `${p.popularity}番人気${p.count}回`).join('・')}。`];
  if (s.favoriteTop3 > 0) lines.push(`1番人気は${s.years}年で${s.favoriteWins > 0 ? `${s.favoriteWins}勝・` : ''}3着以内${s.favoriteTop3}回。`);
  if (s.longshotWins >= 2) lines.push(`6番人気以下の馬が${s.longshotWins}回勝っています。`);
  const course = `${spec.venue}${spec.surface}${spec.distance}m`;
  if (s.sameCourseCount >= 3) {
    const f = s.fastestSameCourse;
    lines.push(`${s.allSameCourse ? `この${s.years}年` : `今年と同じ${course}で行われた${s.sameCourseCount}回`}で最も速い勝ちタイムは${f.year}年${winnerNames(f)}の${f.time}。`);
  }
  return lines;
}
