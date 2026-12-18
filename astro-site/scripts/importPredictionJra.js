#!/usr/bin/env node

/**
 * importPredictionJra.js
 *
 * keiba-data-sharedから中央競馬の予想JSONを取得して、
 * normalizeAndAdjustして、keiba-intelligenceに保存する
 *
 * 使い方:
 *   node scripts/importPredictionJra.js --date 2026-02-08
 *   node scripts/importPredictionJra.js  # 今日の日付を使用
 *
 * 環境変数:
 *   KEIBA_DATA_SHARED_TOKEN: keiba-data-shared 読み取り用 PAT（required）
 *   token 不足は HTTP 前 fail-fast（resolveToken で即時エラー）
 *   匿名 fallback なし
 */

import { readFileSync, writeFileSync, existsSync, mkdirSync } from 'fs';
import { join, dirname } from 'path';
import { fileURLToPath, pathToFileURL } from 'url';
import crypto from 'crypto';
import { createSharedClient, resolveSharedToken } from './lib/sharedFetch.mjs';

// ESモジュールで __dirname を取得
const __filename = fileURLToPath(import.meta.url);
const __dirname = dirname(__filename);

// プロジェクトルート
const projectRoot = join(__dirname, '..');

// src/utils から正規化関数をインポート
import { normalizeAndAdjust } from '../src/utils/normalizePrediction.js';
import { toComputerIndexString } from '../src/utils/computerIndexContract.js';

// メインレース10点ロジック
import { isMainRace, generateMainRaceUmatanLines } from '../src/utils/mainRaceBetting.js';
// KI の独自指数 OWN_INDEX_KI_V1（2026-11-28 の開催から・docs/spec.md §4）
import { applyOwnIndexToDay, publishedPt, publishedBaseIndex, publishedComputerIndex } from './lib/ownIndexImport.mjs';

// データ検証関数をインポート
import { validateJRAPrediction } from './utils/validatePrediction.js';

/**
 * JST（日本時間）の今日の日付を取得
 *
 * @returns {string} YYYY-MM-DD形式の日付
 */
function getTodayJST() {
  const now = new Date();
  const jstOffset = 9 * 60; // JST = UTC+9
  const jstTime = new Date(now.getTime() + jstOffset * 60 * 1000);

  const year = jstTime.getUTCFullYear();
  const month = String(jstTime.getUTCMonth() + 1).padStart(2, '0');
  const day = String(jstTime.getUTCDate()).padStart(2, '0');

  return `${year}-${month}-${day}`;
}

/**
 * keiba-data-sharedから予想JSONを取得
 *
 * GitHub Contents APIを使用（private対応）
 *
 * @param {string} date - 日付（YYYY-MM-DD）
 * @param {string} venue - 競馬場カテゴリ（デフォルト: 'jra'）
 * @returns {Promise<Object>} 予想JSON
 */
async function fetchSharedPrediction(date, venue = 'jra', client) {
  const [year, month] = date.split('-');
  const path = `${venue}/predictions/${year}/${month}/${date}.json`;

  console.log(`📡 keiba-data-sharedから取得中: ${path}`);

  const data = await client.fetchJson(path, { ref: 'main', required: false });
  if (data === null) {
    console.log(`⏭️  予想データが見つかりません: ${path}`);
    return null;
  }
  console.log(`✅ 取得成功: ${path}`);
  return data;
}

/**
 * keiba-data-sharedからcomputer/配下の会場別予想JSONを取得（JRA用）
 *
 * パス: jra/predictions/computer/YYYY/MM/YYYY-MM-DD-VENUE.json
 * 戻り値: { date, venues: [computerFileContent, ...] }
 * 各 venueFile は { date, venue, races: [{ raceNumber, raceName, horses:[{number,name,computerIndex,...}] }] }
 *
 * @param {string} date - 日付（YYYY-MM-DD）
 * @param {string} category - 競馬場カテゴリ（デフォルト: 'jra'）
 * @returns {Promise<Object|null>} venues配列を持つ統合JSON、またはnull
 */
async function fetchComputerPredictions(date, category = 'jra', client) {
  const [year, month] = date.split('-');
  const dirPath = `${category}/predictions/computer/${year}/${month}`;

  console.log(`📡 [COMPUTER] computer/配下取得中: ${dirPath}`);

  const entries = await client.listDirectory(dirPath, { ref: 'main', required: false });
  if (!entries) {
    console.log(`⏭️  [COMPUTER] ディレクトリなし: ${dirPath}`);
    return null;
  }

  const dateEntries = entries.filter(e => e.name.startsWith(`${date}-`) && e.name.endsWith('.json'));
  if (dateEntries.length === 0) {
    console.log(`⏭️  [COMPUTER] ${date}の会場別ファイルなし`);
    return null;
  }

  console.log(`✅ [COMPUTER] ${dateEntries.length}会場のファイルを検出: ${dateEntries.map(e => e.name).join(', ')}`);

  const venues = [];
  for (const entry of dateEntries) {
    const venueData = await client.fetchJsonFromEntry(entry, { ref: 'main', required: false });
    if (venueData === null) {
      console.log(`   ⚠️  [COMPUTER] ${entry.name} 取得失敗: 404`);
      continue;
    }
    console.log(`   ✅ [COMPUTER] ${entry.name} 取得完了 (${venueData.races?.length || 0}R)`);
    venues.push(venueData);
  }

  if (venues.length === 0) return null;
  return { date, venues, totalVenues: venues.length };
}

/**
 * keiba-data-sharedからracebook JSONを取得（JRA用）
 */
async function fetchRacebookData(date, category = 'jra', client) {
  const [year, month] = date.split('-');
  const dirPath = `${category}/racebook/${year}/${month}`;

  console.log(`📡 [RACEBOOK] racebookデータ取得中: ${dirPath}`);

  const entries = await client.listDirectory(dirPath, { ref: 'main', required: false });
  if (!entries) {
    console.log(`⏭️  [RACEBOOK] ディレクトリなし: ${dirPath}`);
    return null;
  }

  const dateEntries = entries.filter(e => e.name.startsWith(`${date}-`) && e.name.endsWith('.json'));
  if (dateEntries.length === 0) {
    console.log(`⏭️  [RACEBOOK] ${date}のracebookファイルなし`);
    return null;
  }

  const venues = [];
  for (const entry of dateEntries) {
    const rbData = await client.fetchJsonFromEntry(entry, { ref: 'main', required: false });
    if (rbData === null) continue;

    console.log(`   ✅ [RACEBOOK] ${entry.name} 取得完了 (${rbData.races?.length || 0}R)`);

    venues.push({
      date, venue: rbData.track, totalRaces: rbData.races?.length || 0,
      races: (rbData.races || []).map(r => ({
        raceInfo: {
          raceNumber: `${r.raceNumber}R`, raceName: r.raceClass || '',
          startTime: r.startTime || '', distance: r.distance || '', raceType: r.conditions || ''
        },
        horses: (r.horses || []).map(h => ({
          number: h.number, name: h.name, totalScore: h.totalScore || 0, assignment: h.assignment || '無',
          jockey: h.jockey || '', trainer: h.trainer || '', seirei: h.sexAge || '',
          // shared racebook の computerIndex は契約(10-99)を満たす値だけ運ぶ。
          // 契約外（PUA 除去残骸の 1〜9 等）は値なし=null とし、0 や固定値で補完しない。
          kinryo: h.weight != null ? String(h.weight) : '', computerIndex: toComputerIndexString(h.computerIndex),
          marks: h.marks || [], ranking: h.ranking || null,
          _pastRaces: h.pastRaces || [],
          // 予想オッズはソースに97.8%存在するが、ここで拾わないと
          // normalizeDetailed(L132)→convertToLegacyFormat(L566)まで運ばれず
          // 期待値が全頭-25%固定になる（2026-05-22修正）。
          _predictedOdds: h.predictedOdds ?? null
        }))
      }))
    });
  }

  if (venues.length === 0) return null;
  return { date, venues };
}

/**
 * 馬名から (地)地方馬・(外)外国産馬のプレフィックスを除去（lookup用の正規化）。
 * computer源は "(地)タイトニット" / "(外)モンスエ"、racebook源は素の馬名で
 * プレフィックスが不一致のため、両側を正規化してマッチさせる（2026-05-23）。
 * (父)(市)等は実データに出現しないため対象外（出現確認後に追加する）。
 */
function normalizeHorseName(n) {
  return String(n || '').replace(/^[（(](地|外)[）)]\s*/, '').trim();
}

/**
 * racebook JSONをhorseDataMapに変換（純粋関数）
 * nankan版importPrediction.jsと同一ロジック
 */
function buildHorseDataMapFromRacebook(rbData, targetMap = new Map()) {
  for (const race of (rbData.races || [])) {
    for (const horse of (race.horses || [])) {
      const rawName = horse.name || horse.horseName;
      if (!rawName) continue;
      const name = normalizeHorseName(rawName);
      const data = {
        jockey: horse.jockey || null,
        trainer: horse.trainer || null,
        weight: horse.weight || horse.kinryo || null,
        age: horse.sexAge || horse.seirei || null,
        sire: horse.sire || null,
        // 予想オッズもracebook由来でhorseDataMapに載せる。
        // computer/経由のデータはhorse再マッピングされず_predictedOddsを持たないため、
        // ここから convertToLegacyFormat で補完する（期待値-25%固定の解消）。
        predictedOdds: horse.predictedOdds ?? null,
        // 人気指数（AI人気指数=+10表示の元値）もracebook由来で運ぶ。2026-05-23
        computerIndex: toComputerIndexString(horse.computerIndex)
      };
      const pastRaces = horse.pastRaces || horse._pastRaces || [];
      if (pastRaces.length > 0) {
        // racebook pastRaces は古い順([0]=最古) → 新しい順に反転
        data.recentRaces = pastRaces.slice(-5).reverse().map(pr => ({
          date: null, venue: pr.venue || null,
          distance: pr.distance || null,
          distanceMeters: pr.distanceMeters || null,
          rank: pr.finish, finishStatus: pr.finishStatus || null, headCount: null,
          raceName: pr.raceClass || null, popularity: null,
          passingOrder: null, last3f: pr.final3F || null,
          time: pr.time || null, paceType: pr.paceType || null,
          bodyWeight: pr.bodyWeight || null, winner: pr.winner || null,
          jockey: pr.jockey || null, weight: pr.weight || null, courseNote: pr.courseNote || null,
          distanceGaiji: pr.distanceGaiji || null
        }));
      }
      targetMap.set(name, data);
    }
  }
  return targetMap;
}

/**
 * racebook生データを取得してhorseDataMapを構築（JRA用）
 */
async function fetchRacebookPastRaces(date, category = 'jra', client) {
  const [year, month] = date.split('-');
  const dirPath = `${category}/racebook/${year}/${month}`;

  console.log(`📡 [RACEBOOK-PAST] pastRaces取得中: ${dirPath}`);

  const entries = await client.listDirectory(dirPath, { ref: 'main', required: false });
  if (!entries) {
    console.log(`⏭️  [RACEBOOK-PAST] ディレクトリなし: ${dirPath}`);
    return null;
  }

  const dateEntries = entries.filter(e => e.name.startsWith(`${date}-`) && e.name.endsWith('.json'));
  if (dateEntries.length === 0) {
    console.log(`⏭️  [RACEBOOK-PAST] ${date}のracebookファイルなし`);
    return null;
  }

  const horseDataMap = new Map();
  for (const entry of dateEntries) {
    const rbData = await client.fetchJsonFromEntry(entry, { ref: 'main', required: false });
    if (rbData === null) continue;
    console.log(`   ✅ [RACEBOOK-PAST] ${entry.name} 取得完了 (${rbData.races?.length || 0}R)`);
    buildHorseDataMapFromRacebook(rbData, horseDataMap);
  }

  console.log(`✅ [RACEBOOK-PAST] ${horseDataMap.size}頭のpastRacesを取得`);
  return horseDataMap.size > 0 ? horseDataMap : null;
}

/**
 * 会場ごとの racebook（出馬表）の有無と整合を索引にする（JRA 用）。
 * 戻り値: Map<会場名, { date, races }>。racebook 配下が無ければ空 Map。
 */
export async function fetchRacebookVenueIndex(date, category = 'jra', client) {
  const [year, month] = date.split('-');
  const dirPath = `${category}/racebook/${year}/${month}`;
  const index = new Map();
  const entries = await client.listDirectory(dirPath, { ref: 'main', required: false });
  if (!entries) return index;
  for (const entry of entries.filter(e => e.name.startsWith(`${date}-`) && e.name.endsWith('.json'))) {
    const rb = await client.fetchJsonFromEntry(entry, { ref: 'main', required: false });
    if (rb === null) continue;
    const name = rb.track || rb.venue || null;
    if (!name) continue;
    index.set(name, { date: rb.date ?? null, races: Array.isArray(rb.races) ? rb.races.length : 0 });
  }
  return index;
}

/**
 * 【会場公開の必須条件】racebook が無い・整合しない会場は、その会場だけ公開しない（MK 決定 2026-09-30）。
 *
 * ⚠️ 2026-09-21: 中山が開催中止（9/22 へ順延）となり racebook は保存されなかったが、computer だけで
 *   会場が成立し、中止の中山 12R が会員向けに公開された（keiba-data-shared-admin progress 2026-09-20）。
 *   警告付きで出す方式にはしない。健全な他会場は継続して公開する（異常の範囲を会場単位に限定する）。
 *
 * @returns {{ kept: object[], excluded: Array<{ venue: string, reason: string }> }}
 */
export function gateVenuesByRacebook(venues, racebookIndex, date) {
  const kept = [];
  const excluded = [];
  for (const v of venues) {
    const name = v?.venue || v?.name || v?.track || null;
    const rb = name ? racebookIndex.get(name) : undefined;
    let reason = null;
    if (!name) reason = 'venue_name_missing';
    else if (!rb) reason = 'racebook_missing';
    else if (rb.date && rb.date !== date) reason = `racebook_date_mismatch(${rb.date})`;
    else if (rb.races === 0) reason = 'racebook_no_races';
    if (reason) excluded.push({ venue: name ?? '(不明)', reason });
    else kept.push(v);
  }
  return { kept, excluded };
}

/**
 * 予想データを取り込み（正規化 + 調整ルール適用）
 *
 * @param {string} date - 日付（YYYY-MM-DD）
 * @param {string} venue - 競馬場カテゴリ（デフォルト: 'jra'）
 * @returns {Promise<Object>} 調整済みNormalizedPrediction
 */
export async function importPrediction(date, venue = 'jra', { client } = {}) {
  console.log(`\n━━━ ${date} 中央競馬予想データ取り込み開始 ━━━`);

  // 優先順位1: predictions（従来の統合ファイル）
  let sharedJSON = await fetchSharedPrediction(date, venue, client);

  // 優先順位2: computer/ 配下の会場別ファイル（コンピ指数）
  if (!sharedJSON) {
    console.log(`📡 [IMPORT] computer/配下をチェック`);
    sharedJSON = await fetchComputerPredictions(date, venue, client);
  }

  // 優先順位3: racebook（race-data-importer保存データ）
  if (!sharedJSON) {
    console.log(`📡 [IMPORT] racebook配下をチェック`);
    sharedJSON = await fetchRacebookData(date, venue, client);
  }

  // 予想データがない場合はスキップ
  if (!sharedJSON) {
    console.log(`⏭️  予想データがないため、スキップします`);
    return null;
  }

  // 【会場公開の必須条件】racebook が無い・整合しない会場を除外する（会場単位・他会場は継続）
  const racebookIndex = await fetchRacebookVenueIndex(date, venue, client);
  const candidateVenues = Array.isArray(sharedJSON.venues) ? sharedJSON.venues : [sharedJSON];
  const { kept, excluded } = gateVenuesByRacebook(candidateVenues, racebookIndex, date);
  for (const x of excluded) {
    console.warn(`🛑 [VENUE-GATE] ${date} ${x.venue}: 公開しない（${x.reason}）— racebook は会場公開の必須条件`);
  }
  if (kept.length === 0) {
    console.warn(`🛑 [VENUE-GATE] ${date}: racebook と整合する会場が 0 のため、この日は公開しない（除外 ${excluded.length} 会場）`);
    return null;
  }
  if (excluded.length > 0) {
    console.log(`✅ [VENUE-GATE] ${date}: 公開 ${kept.length} 会場 / 除外 ${excluded.length} 会場（${excluded.map(x => x.venue).join(', ')}）`);
  }
  if (Array.isArray(sharedJSON.venues)) {
    sharedJSON = { ...sharedJSON, venues: kept, totalVenues: kept.length };
  }

  // racebook pastRaces を取得してhorseDataMapを構築
  let horseDataMap = await fetchRacebookPastRaces(date, venue, client);

  // recentRaces紐付け結果をログ
  if (horseDataMap && horseDataMap.size > 0) {
    let withRecent = 0;
    for (const v of horseDataMap.values()) {
      if (v?.recentRaces?.length > 0) withRecent++;
    }
    console.log(`🧩 [IMPORT] recentRaces紐付け: ${withRecent}/${horseDataMap.size}頭`);
    if (withRecent === 0) console.warn(`⚠️  [IMPORT] recentRaces 0件 → 特徴量50固定の可能性`);
  } else {
    console.warn(`⚠️  [IMPORT] horseDataMap取得失敗 → recentRaces無しで継続`);
  }

  // 複数会場対応：venues配列がある場合
  if (sharedJSON.venues && Array.isArray(sharedJSON.venues)) {
    console.log(`⚙️  複数会場データを正規化中...`);
    const normalizedVenues = [];
    const ownTargets = [];

    for (const venueData of sharedJSON.venues) {
      // 各会場のデータを正規化
      const singleVenueData = {
        date: sharedJSON.date,
        venue: venueData.venue,
        totalRaces: venueData.totalRaces,
        races: venueData.races
      };

      const normalized = normalizeAndAdjust(singleVenueData);
      normalizedVenues.push(normalized);
      ownTargets.push({ normalized, raw: venueData });

      console.log(`   ✅ ${normalized.venue}: ${normalized.totalRaces}レース`);
    }

    // 独自指数（2026-11-28 の開催から）: 役割を独自指数の順に付け直す（新聞の印・本紙順位は使わない）
    await applyOwnIndexToDay(ownTargets, { date, category: venue, client });

    // 複数会場統合データ
    const result = {
      date: sharedJSON.date,
      totalVenues: normalizedVenues.length,
      totalRaces: normalizedVenues.reduce((sum, v) => sum + v.totalRaces, 0),
      venues: normalizedVenues
    };

    console.log(`✅ 正規化完了`);
    console.log(`   - 開催日: ${result.date}`);
    console.log(`   - 会場数: ${result.totalVenues}`);
    console.log(`   - 総レース数: ${result.totalRaces}`);

    return { normalizedResult: result, horseDataMap };
  }

  // 単一会場の場合（従来フォーマット）
  console.log(`⚙️  正規化 + 調整ルール適用中...`);
  const normalizedAndAdjusted = normalizeAndAdjust(sharedJSON);
  await applyOwnIndexToDay([{ normalized: normalizedAndAdjusted, raw: sharedJSON }], { date, category: venue, client });

  console.log(`✅ 正規化完了`);
  console.log(`   - 開催日: ${normalizedAndAdjusted.date}`);
  console.log(`   - 競馬場: ${normalizedAndAdjusted.venue}`);
  console.log(`   - レース数: ${normalizedAndAdjusted.totalRaces}`);

  return { normalizedResult: normalizedAndAdjusted, horseDataMap };
}

// ===== jra/results 突合で過去走の公式 distance を取得（2026-05-23 段階3B） =====
// 推測ゼロ。jra/results が現状2026年分のみのため、2025年以前の過去走は null のまま。
// 時計からの距離推定は誤判定リスクのため不採用(マコ指示)。
const JRA_VENUE_CODE = {
  '京': 'KYO', '東': 'TOK', '阪': 'HAN', '中': 'NAK', '小': 'KOK',
  '新': 'NII', '福': 'FKS', '札': 'SAP', '函': 'HKD', '名': 'CHU'
};
const _resultsCache = new Map();
export function clearResultsCache() { _resultsCache.clear(); }
export async function fetchJraResultDay(yr, mo, da, vc, client) {
  const yyyy = String(yr);
  const mm = String(mo).padStart(2, '0');
  const dd = String(da).padStart(2, '0');
  const key = `${yyyy}-${mm}-${dd}-${vc}`;
  if (_resultsCache.has(key)) return _resultsCache.get(key);
  const path = `jra/results/${yyyy}/${mm}/${key}.json`;
  const data = await client.fetchJson(path, { ref: 'main', required: false });
  if (data === null) { _resultsCache.set(key, null); return null; }
  _resultsCache.set(key, data.races || []);
  return data.races || [];
}
export async function lookupPastRaceDistance(horseName, venueStr, raceDateStr, client) {
  if (!horseName || !venueStr || !raceDateStr) return null;
  const md = String(venueStr).match(/(\d{1,2})\.(\d{1,2})\s*$/);
  if (!md) return null;
  const mo = Number(md[1]); const da = Number(md[2]);
  const [ry, rm, rd] = String(raceDateStr).split('-').map(Number);
  let yr = ry;
  if (mo > rm || (mo === rm && da > rd)) yr -= 1;
  if (yr !== 2026) return null; // results 2026年分のみ、推測しない
  const venueChar = String(venueStr).replace(/^\d+/, '').replace(/\d{1,2}\.\d{1,2}\s*$/, '').trim();
  const vc = JRA_VENUE_CODE[venueChar];
  if (!vc) return null;
  const races = await fetchJraResultDay(yr, mo, da, vc, client);
  if (!races) return null;
  const normName = normalizeHorseName(horseName);
  for (const race of races) {
    for (const r of (race.results || [])) {
      if (normalizeHorseName(r.name) === normName) {
        return race.distance || null;
      }
    }
  }
  return null;
}
export async function enrichRecentRacesDistance(convertedData, raceDate, client) {
  let attempted = 0, enriched = 0;
  const venues = convertedData.venues || [convertedData];
  for (const venue of venues) {
    const races = venue.predictions || venue.races || [];
    for (const race of races) {
      for (const horse of (race.horses || [])) {
        for (const pr of (horse.recentRaces || [])) {
          if (pr.distanceMeters) continue;
          attempted++;
          const dist = await lookupPastRaceDistance(horse.horseName, pr.venue, raceDate, client);
          if (dist) { pr.distanceMeters = dist; enriched++; }
        }
      }
    }
  }
  console.log(`📐 [DISTANCE] jra/results 突合: ${enriched}/${attempted}件取得 (推測ゼロ・2026年分のみ)`);
}

/**
 * keiba-data-shared標準フォーマットを既存の予想ページフォーマットに変換
 *
 * @param {Object} data - 正規化・調整済みデータ
 * @param {string} date - 日付
 * @param {Map|null} horseDataMap - 馬名→{recentRaces, jockey, ...}のMap
 * @returns {Object} 既存フォーマット
 */
function convertToLegacyFormat(data, date, horseDataMap = null) {
  // メインレース判定は会場別レース数で行う（防御）。
  // JRAは1日3場×12R=36Rが渡るパターンに備えて、race.venue ごとに数える。
  const dataVenue = data.venue || '';
  const racesByVenue = new Map();
  for (const r of (Array.isArray(data.races) ? data.races : [])) {
    const v = r.venue || r.raceInfo?.venue || dataVenue;
    racesByVenue.set(v, (racesByVenue.get(v) || 0) + 1);
  }
  const predictions = data.races.map((race) => {
    // 役割別に馬を抽出
    const honmei = race.horses.find(h => h.role === '本命');
    const taikou = race.horses.find(h => h.role === '対抗');
    const main = race.horses.filter(h => h.role === '本命' || h.role === '対抗' || h.role === '単穴' || h.role === '連下最上位');
    const renka = race.horses.filter(h => h.role === '連下');
    const osae = race.horses.filter(h => h.role === '補欠' || h.role === '抑え');

    // 買い目生成（馬単）
    let umatanLines = [];

    // メインレースは最大10点ロジック（本命軸・上位5頭・双方向）
    const venueKey = race.venue || race.raceInfo?.venue || dataVenue;
    const venueRaces = racesByVenue.get(venueKey) || (Array.isArray(data.races) ? data.races.length : 0);
    if (isMainRace(race.raceNumber, venueRaces)) {
      umatanLines = generateMainRaceUmatanLines(race.horses);
    } else if (honmei || taikou) {
      // 通常レース: 本命軸 + 対抗軸の従来ロジック
      if (honmei) {
        const aite = main.filter(h => h.number !== honmei.number).map(h => h.number).join('.');
        const renkaNumbers = renka.map(h => h.number).join('.');
        const osaeNumbers = osae.map(h => h.number).join('.');

        let line = `${honmei.number}-${aite}`;
        if (renkaNumbers) line += `.${renkaNumbers}`;
        if (osaeNumbers) line += `(抑え${osaeNumbers})`;
        umatanLines.push(line);
      }

      if (taikou) {
        const aite = main.filter(h => h.number !== taikou.number).map(h => h.number).join('.');
        const renkaNumbers = renka.map(h => h.number).join('.');
        const osaeNumbers = osae.map(h => h.number).join('.');

        let line = `${taikou.number}-${aite}`;
        if (renkaNumbers) line += `.${renkaNumbers}`;
        if (osaeNumbers) line += `(抑え${osaeNumbers})`;
        umatanLines.push(line);
      }
    }

    return {
      raceInfo: {
        date: date,
        venue: data.venue,
        raceNumber: race.raceNumber,
        raceName: race.raceInfo?.raceName || race.raceName || `第${race.raceNumber}レース`,
        startTime: race.raceInfo?.startTime || '', // 発走時刻
        distance: race.raceInfo?.distance || '', // 距離
        horseCount: race.horses?.length || 0 // 頭数
      },
      horses: race.horses
        .map(h => {
          const horseObj = {
            horseNumber: h.number,
            horseName: h.name,
            pt: publishedPt(h, h.displayScore || h.rawScore || 70), // ptフィールド。独自指数がある開催は 独自指数 + 70
            role: h.role, // roleをそのまま保持（JRAのassignmentをそのまま使用）
            jockey: h.jockey || h.kisyu || '', // 騎手
            trainer: h.trainer || h.kyusya || '', // 厩舎
            age: h.age || h.seirei || '', // 馬齢
            weight: h.weight || h.kinryo || '' // 斤量
          };
          // racebook由来の基本情報で補完
          // (地)プレフィックス対応の正規化lookup（2026-05-23）
          const lookupName = normalizeHorseName(h.name);
          if (horseDataMap && horseDataMap.has(lookupName)) {
            const rbInfo = horseDataMap.get(lookupName);
            if (rbInfo && typeof rbInfo === 'object' && !Array.isArray(rbInfo)) {
              if (!horseObj.jockey && rbInfo.jockey) horseObj.jockey = rbInfo.jockey;
              if (!horseObj.trainer && rbInfo.trainer) horseObj.trainer = rbInfo.trainer;
              if (!horseObj.weight && rbInfo.weight) horseObj.weight = String(rbInfo.weight);
              if (!horseObj.age && rbInfo.age) horseObj.age = rbInfo.age;
              if (rbInfo.sire) horseObj.sire = rbInfo.sire;
              if (rbInfo.predictedOdds != null) horseObj.predictedOdds = rbInfo.predictedOdds;
              // 契約外値は注入しない（既存 horseObj 側の値も上書きしない）
              // 独自指数の開催は指数そのものを出さない（独自指数の無い馬も・基礎指数の列は baseIndex）
              const ci = publishedComputerIndex(date, toComputerIndexString(rbInfo.computerIndex));
              if (ci != null) horseObj.computerIndex = ci;
            }
          }
          // 過去走データ: racebook由来(_pastRaces) > horseDataMap
          // racebook pastRaces は古い順([0]=最古) → 新しい順に反転
          if (h._pastRaces && h._pastRaces.length > 0) {
            horseObj.recentRaces = h._pastRaces.slice(-5).reverse().map(pr => ({
              date: null, venue: pr.venue || null,
              distance: pr.distance || null,
              distanceMeters: pr.distanceMeters || null,
              rank: pr.finish, finishStatus: pr.finishStatus || null, headCount: null,
              raceName: pr.raceClass || null, popularity: null,
              passingOrder: null, last3f: pr.final3F || null,
              time: pr.time || null, paceType: pr.paceType || null,
              bodyWeight: pr.bodyWeight || null, winner: pr.winner || null,
              jockey: pr.jockey || null, weight: pr.weight || null, courseNote: pr.courseNote || null,
          distanceGaiji: pr.distanceGaiji || null
            }));
            horseObj.recentFormSource = 'racebook';
          } else if (horseDataMap && horseDataMap.has(lookupName)) {
            const mapData = horseDataMap.get(lookupName);
            if (mapData && mapData.recentRaces) {
              horseObj.recentRaces = mapData.recentRaces;
              horseObj.recentFormSource = 'racebook';
            }
          }
          if (h._predictedOdds) horseObj.predictedOdds = h._predictedOdds;
          if (h._sire) horseObj.sire = h._sire;
          // 基礎指数の列（独自指数の表示値・評価対象外の馬も同じ配点で点を付けた独自指数）。独自指数のある開催だけ
          if (publishedBaseIndex(h) != null) horseObj.baseIndex = publishedBaseIndex(h);
          return horseObj;
        })
        .sort((a, b) => {
          // 役割の優先順位
          const roleOrder = { '本命': 1, '対抗': 2, '単穴': 3, '連下': 4, '補欠': 5, '抑え': 6, '無': 7 };
          const orderA = roleOrder[a.role] || 99;
          const orderB = roleOrder[b.role] || 99;

          if (orderA !== orderB) {
            return orderA - orderB; // 役割順
          }
          return b.pt - a.pt; // 同じ役割内ではpt降順
        }),
      bettingLines: {
        umatan: umatanLines
      },
      generatedAt: new Date().toISOString()
    };
  });

  return {
    eventInfo: {
      date: date,
      venue: data.venue,
      totalRaces: data.totalRaces
    },
    predictions: predictions
  };
}

/**
 * 予想データをkeiba-intelligence側に保存
 *
 * @param {string} date - 日付（YYYY-MM-DD）
 * @param {Object} normalizedAndAdjusted - 調整済みNormalizedPrediction
 * @returns {boolean} 保存したかどうか（true: 保存, false: no-op）
 */
async function savePrediction(date, normalizedAndAdjusted, horseDataMap = null, client) {
  console.log(`\n💾 保存処理開始...`);

  // 保存先パス構築（階層構造：jra/YYYY/MM/YYYY-MM-DD.json）
  const [year, month] = date.split('-');
  const dirPath = join(projectRoot, 'src', 'data', 'predictions', 'jra', year, month);
  const filePath = join(dirPath, `${date}.json`);

  // ディレクトリ作成（存在しない場合）
  if (!existsSync(dirPath)) {
    mkdirSync(dirPath, { recursive: true });
    console.log(`📁 ディレクトリ作成: ${dirPath}`);
  }

  // 複数会場対応
  let convertedData;
  if (normalizedAndAdjusted.venues && Array.isArray(normalizedAndAdjusted.venues)) {
    // 複数会場の場合：各会場を個別に変換
    console.log(`⚙️  複数会場フォーマット変換中...`);
    const venuesConverted = normalizedAndAdjusted.venues.map(venueData => {
      const converted = convertToLegacyFormat(venueData, date, horseDataMap);
      return {
        venue: venueData.venue,
        ...converted
      };
    });

    convertedData = {
      date: date,
      totalVenues: normalizedAndAdjusted.totalVenues,
      totalRaces: normalizedAndAdjusted.totalRaces,
      venues: venuesConverted
    };
    console.log(`   ✅ ${venuesConverted.length}会場の変換完了`);
  } else {
    // 単一会場の場合（従来フォーマット）
    convertedData = convertToLegacyFormat(normalizedAndAdjusted, date, horseDataMap);
  }

  // 過去走に jra/results から公式 distance を注入（2026年分のみ、推測ゼロ）
  await enrichRecentRacesDistance(convertedData, date, client);

  // 【再発防止】データ検証を実行（印1ロジック適用後は警告のみ）
  console.log(`🔍 データ検証中...`);
  try {
    validateJRAPrediction(convertedData);
    console.log(`   ✅ データ検証成功（本命・対抗・単穴の整合性確認済み）`);
  } catch (err) {
    // 印1ロジック適用後は本命<対抗が正常なケースがあるため警告のみ
    console.warn(`\n⚠️  データ検証警告:\n${err.message}`);
    console.warn(`\n⚠️  印1◎○▲ロジック適用により本命PT<対抗PTは正常です`);
  }

  // JSON文字列化（整形）
  const newContent = JSON.stringify(convertedData, null, 2);

  // 既存ファイルとの比較（ハッシュ比較）
  if (existsSync(filePath)) {
    const existingContent = readFileSync(filePath, 'utf-8');

    // ハッシュ計算
    const existingHash = crypto.createHash('sha256').update(existingContent).digest('hex');
    const newHash = crypto.createHash('sha256').update(newContent).digest('hex');

    if (existingHash === newHash) {
      console.log(`⏭️  スキップ: 既存データと同一です`);
      console.log(`   ファイル: ${filePath}`);
      return false; // no-op
    } else {
      console.log(`🔄 更新: 既存データと差分があります`);
    }
  } else {
    console.log(`🆕 新規作成`);
  }

  // ファイル書き込み
  writeFileSync(filePath, newContent, 'utf-8');
  console.log(`✅ 保存完了: ${filePath}`);

  return true; // 保存した
}

/**
 * メイン処理（DI対応・テスト可能）
 */
export async function importPredictionJraMain({
  argv = process.argv,
  env = process.env,
  client: _client,
  resolveToken = resolveSharedToken,
} = {}) {
  // コマンドライン引数をパース・検証（token fail-fast より先に実施）
  const args = argv.slice(2);
  let date = null;

  for (let i = 0; i < args.length; i++) {
    if (args[i] === '--date' && i + 1 < args.length) {
      date = args[i + 1];
      i++;
    }
  }

  // 日付が指定されていない場合は今日の日付を使用
  if (!date) {
    date = getTodayJST();
    console.log(`📅 日付未指定のため、今日の日付を使用: ${date}`);
  } else {
    console.log(`📅 指定された日付: ${date}`);
  }

  // 会場コード付き日付を自動除去（例: 2026-02-20-TKY → 2026-02-20）
  const dateMatch = date.match(/^(\d{4}-\d{2}-\d{2})/);
  if (dateMatch) {
    const cleanDate = dateMatch[1];
    if (cleanDate !== date) {
      console.log(`📅 会場コードを除去: ${date} → ${cleanDate}`);
      date = cleanDate;
    }
  }

  // 日付フォーマット検証
  if (!/^\d{4}-\d{2}-\d{2}$/.test(date)) {
    throw new Error('日付はYYYY-MM-DD形式で指定してください');
  }

  // トークン未設定は即時失敗（引数検証後）
  resolveToken({ env });
  const client = _client ?? createSharedClient({ env });

  // 取り込み実行
  const importResult = await importPrediction(date, 'jra', { client });

  // 予想データがない場合は正常終了
  if (!importResult) {
    console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
    console.log('⏭️  予想データがないため、処理を終了します');
    console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
    return;
  }

  const { normalizedResult, horseDataMap } = importResult;

  // 保存
  const saved = await savePrediction(date, normalizedResult, horseDataMap, client);

  console.log('\n━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━');
  if (saved) {
    console.log('✅ 取り込み完了！');
  } else {
    console.log('⏭️  変更なし（既存データと同一）');
  }
  console.log('━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━━\n');
}

const isDirectRun = process.argv[1] && import.meta.url === pathToFileURL(process.argv[1]).href;
if (isDirectRun) {
  importPredictionJraMain().catch((e) => {
    console.error('FATAL:', e?.message ?? String(e));
    process.exit(1);
  });
}
