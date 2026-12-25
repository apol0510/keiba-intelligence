/**
 * freePredictionHub.js — /free-prediction（無料予想の入口）の文面と「最新の開催」の中身
 *
 * 正本: docs/measurements/SEARCH_HUBS_2026_12.md §6。検索語「中央競馬ai予想 無料」「ai競馬予想 無料 全レース」
 * 「競馬コンピューター予想 無料」はすべてこのページが受けている（Search Console）。
 * 🔴 出すのは未登録の無料予想と同じ範囲（レース条件・レース展望）。印・AI指数・買い目・実績の数値は出さない。
 * 🔴 見られる範囲の説明は faq.astro・ai-index.astro と同じ内容にする（spec §10.6: 無料が主役・有料は自然な一言）。
 */
import { isMainRace } from '../../utils/mainRaceBetting.js';
import { venueRaceSummaries } from './hubData.js';
import { faqPageLd, hubByName, hubPath } from './venueHubs.js';

export const FREE_HUB_H1 = '競馬AI予想（無料）';
export const FREE_HUB_H1_SUB = '中央競馬・南関競馬の全レース';

/**
 * title。検索語「川崎競馬ai予想無料」「中央競馬 ai」「南関ai」はこのページが 8〜9 位で受けている（§9）。
 * 検索した人が自分の競馬場のページだと分かるよう、南関 4 場の名前まで入れる。先頭の「競馬AI予想【無料】中央競馬」は変えない。
 */
export const FREE_HUB_TITLE = '競馬AI予想【無料】中央競馬・南関競馬（川崎・大井・船橋・浦和）今日の全レース';

/**
 * description。最新の開催（日付・競馬場・レース数）を新しい順に先頭へ置く。日次データの build ごとに入れ替わる。
 * @param {Array<{ date: string, dateLabel: string, cards: Array<{ venueName: string, raceCount: number }> }>} groups
 */
export function freeHubDescription(groups = []) {
  const latest = (Array.isArray(groups) ? groups : [])
    .filter((g) => g?.dateLabel && g.cards?.length > 0)
    .sort((a, b) => String(b.date ?? '').localeCompare(String(a.date ?? '')))
    .map((g) => `${g.dateLabel} ${g.cards.map((c) => c.venueName).join('・')} 全${g.cards.reduce((n, c) => n + c.raceCount, 0)}レース`);
  const lead = latest.length > 0 ? `${latest.join('、')}のAI予想を無料公開中。` : '';
  return `${lead}中央競馬（JRA）と南関競馬（川崎・大井・船橋・浦和）の全レースをAIが予想。出走全頭の馬柱・AI短評・展開予想を登録なしで見られます。`;
}

export const FREE_HUB_FAQ = Object.freeze([
  {
    q: '中央競馬のAI予想は無料で見られますか？',
    a: 'はい。JRA全10場の全レースについて、出走全頭の馬柱・過去走・AI短評・レース展望・展開予想を登録なしで無料公開しています。土日の開催は前日の夜に更新します。',
  },
  {
    q: '競馬のコンピューター予想とAI予想は何が違いますか？',
    a: 'どちらも、過去の成績データをコンピューターで計算して出走馬を評価する予想です。KEIBA IntelligenceのAI予想は、近5走の内容・上がりの脚・同じ競馬場での実績を出走馬どうしで比べ、結果を1頭ごとの短評とレースごとの展開予想の文章にしてお届けします。',
  },
  {
    q: '南関競馬（大井・川崎・船橋・浦和）のAI予想も無料ですか？',
    a: 'はい。南関4場の全レースも、中央競馬と同じ内容を登録なしで無料公開しています。開催前日の夜に更新します。',
  },
  {
    q: '無料会員に登録すると何が増えますか？',
    a: '全レースの印（◎○▲△）が見られるようになります。登録はメールアドレスだけで完了します。AI指数の数値・AI結論・馬単の買い目は月額プレミアムでご利用いただけます。',
  },
]);

/**
 * 最新の開催日を、競馬場ごとの「レース数・メインレース・AI展望」にまとめる。
 * @param {object|null} day 検証済みの開催日（hubData の jraDay / nankanDay）
 * @param {{ category: 'jra'|'nankan', venueSlug?: string|null }} opts
 */
export function latestVenueCards(day, { category, venueSlug = null }) {
  const venues = Array.isArray(day?.venues) ? day.venues : [];
  return venues.flatMap((v, i) => {
    const races = venueRaceSummaries(day, i, { category, venueSlug });
    if (!races.length) return [];
    const hub = hubByName(v?.venueName);
    const main = races.find((r) => r.raceNumber != null && isMainRace(r.raceNumber, races.length)) || races[races.length - 1];
    return [{ venueName: v.venueName, raceCount: races.length, hubHref: hub ? hubPath(hub.slug) : null, main }];
  });
}

/** 構造化データ（パンくず＋FAQ）。 */
export function freeHubJsonLd(origin) {
  return {
    '@context': 'https://schema.org',
    '@graph': [
      {
        '@type': 'BreadcrumbList',
        itemListElement: [
          { '@type': 'ListItem', position: 1, name: 'ホーム', item: `${origin}/` },
          { '@type': 'ListItem', position: 2, name: '無料AI予想', item: `${origin}/free-prediction` },
        ],
      },
      faqPageLd(FREE_HUB_FAQ),
    ],
  };
}
