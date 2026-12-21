# SEARCH_HUBS_2026_12 — 競馬場別 AI 予想の入口・有馬記念・CTR（検索からの訪問を増やす）

MK 2026-12-05「訪問者を増やして。検索からの訪問は KI が週 116 と小さい。検索に出るページづくりを進めて」の実装と効果測定。

## baseline（Search Console・2026-11-06〜12-03・28 日）

- ページ別: `/free-prediction` 2,043 表示 190 クリック・`/` 733 表示 70 クリック・`/free-prediction/jra/<日付>` 8 ページ計 265 表示・
  `/free-prediction/nankan/<日付>` 8 ページ計 208 表示・`/venues/*`・`/stats/*`・`/course/*` はほぼ 0〜19 表示。
- インデックス: 登録 349・未登録 2,370。うち「クロール済み - インデックス未登録」579（`/free-prediction/jra/<日付>` 121・`/free-prediction/nankan/<日付>-<場>` 約 290・
  `/results/<y>/<m>/<d>` 54・`/prediction/<日付>-<場>` 48）。→ 毎日入れ替わる日付 URL は index されにくい。
- 語: 川崎競馬ai予想無料（243 表示・8.8 位・CTR 0.8%）・中央競馬ai予想 無料（105 表示・22.5 位）・ai競馬予想 無料（26.9 位）・中央競馬無料予想（26.4 位）・
  競馬ai指数（7 位・0%）・南関東ai / 南関ai（6.5〜8.6 位・0〜2%）・南関競馬ai予想（14 位）。

## 何を作ったか

1. **競馬場別の AI 予想（恒久 URL）** `/free-prediction/<場>`（南関 4 場＋中央 10 場・SSR ＋ CDN キャッシュ）。`src/pages/free-prediction/[venue].astro`・選定と文面 `src/lib/seo/venueHubs.js`・読込 `src/lib/seo/hubData.js`。
   - 中身: 次の開催（無ければ直近）の全レース（レース条件・AI 展望。日付ページの該当レースへ直接開くリンク）・その場で的中したレース（的中だけ・分母や率なし）・
     コース別データ / 統計 / 予想結果へのリンク・FAQ・ほかの場への導線。JSON-LD は BreadcrumbList と FAQPage。
   - 公開範囲は未登録の無料予想と同じ（印・AI指数・買い目は出さない）。
   - 既存の `/venues/<場>` は実績ページで 2026-10-19 の固定対象のため変えない（入口からリンクする）。
2. **有馬記念** `/g1/arima-kinen`。2026-12-27（日）中山芝2500m。過去の結果は `scripts/buildArimaKinenHistory.mjs` が JRA 公式由来の horseHistories から
   `src/data/g1/arimaKinenHistory.json` を作る（2020〜2025 の 6 年）。JRA の予想 JSON に有馬記念が入った deploy から AI 予想（展望・出走馬・日付ページへのリンク）を自動で出す。
3. **CTR**: `/`・`/free-prediction`・`/free-prediction/{nankan,jra}`・開催日ページの title / description を「場名・AI予想・無料・全レース」の語に合わせた。
4. **内部リンク**: 開催日の無料予想（4 ページ）・`/free-prediction`・トップの対応競馬場・フッターの対象競馬場・`/course` から入口へ。sitemap に 15 URL を追加。
   結果ページ（`results/[year]/[month]/[day].astro`）は実績固定の対象のため、そこからのリンクは足していない。

## 配信と更新

- 入口と有馬記念は SSR（末尾スラッシュなしの URL をそのまま返す。netlify.toml は変えない）。応答は Netlify の durable キャッシュに 1 時間置き（全 edge で共有・deploy で破棄）、
  Functions の実行は 1 ページあたり 1 時間に 1 回程度＋deploy ごとに 1 回。キャッシュの鍵は `ki_session`（ナビの表示）と Deploy Preview の `view` / `key` だけ（`HUB_CACHE_HEADERS`）。
- 予想・結果のデータ commit ごとに本番 deploy が走り、キャッシュが破棄されて中身が入れ替わる（2026-12-05 の Netlify deploy 一覧で Auto-import / Auto-verify が production deploy になっていることを確認）。
- 「次の開催」の基準日は日本時間で、中央は 17 時・南関は 21 時以降を翌日とする（`HUB_CUTOVER_HOUR_JST`。その日の最終レース後は翌日の予想を出す）。

## 効果測定

- 仮説: 恒久 URL の入口が「<場>競馬 AI予想 無料」で index・上位表示され、日付 URL が拾えなかった検索を受ける。title の変更で `/free-prediction` と入口の CTR が上がる。
- 指標: GSC の `/free-prediction/<場>`・`/g1/arima-kinen` の表示回数・クリック・掲載順位・index 状況。上の語の CTR と順位。GA4（529387840）の landing セッション。
- 評価: 有馬記念は 2026-12-28（レース翌日）に GSC の表示回数とクリックを見る。入口は反映 +28 日（2027-01-02）に baseline と比べる。
  表示が出ていなければ URL 検査で index 状況を先に確かめる。

## 5. 競馬AI指数とは（/ai-index・2026-12-10）

- 事実（Search Console・2026-11-11〜12-08・28 日）: 「競馬ai指数」はトップ `/` が 5.9 位で 48 表示・クリック 0、「競馬 ai指数」は 14.9 位で 27 表示・0。
  語が求めているのは「AI 指数とは何か・どう決まるか」の説明で、トップにはその答えが無い。
- 実装: `src/pages/ai-index.astro`（恒久 URL `/ai-index`・`src/lib/seo/aiIndex.js`）。AI指数の決まり方（基礎の能力評価＋近5走・上がり・同じ競馬場の実績をレース内で比べて加点・減点・
  開催日より前に確定した情報だけ）は `src/utils/ownIndexKi.js`（OWN_INDEX_KI_V1）に合わせた。見られる範囲（登録なし・無料会員・月額プレミアム）は `faq.astro` と同じ。
  JSON-LD は BreadcrumbList と FAQPage。実績の数値・指数の値・印・買い目は出さない。配信は入口と同じ SSR ＋ CDN キャッシュ（netlify.toml は変えない）。
- 内部リンク: `/free-prediction`（競馬場別の見出しの下）・競馬場別入口 14 ページ（データ欄）・`/g1/arima-kinen`。sitemap に 1 URL 追加。
- 評価: 反映 +28 日（2027-01-07 目安）に「競馬ai指数」「競馬 ai指数」の表示・クリック・掲載ページ（`/ai-index` が選ばれたか）・GA4 の `/ai-index` landing と `data-cta="ai_index_*"` のクリック。

## 6. 無料予想の見出しと中身・AI指数ページへの入口（2026-12-22・KAO 06677de2）

- 事実（Search Console・2026-11-19〜12-16・28 日 / 表示・クリック・順位）:
  - 「中央競馬ai予想 無料」: `/` 85・14・9.5 位、`/free-prediction` 144・26・17.3 位（12-05 の時点では `/free-prediction` だけで 96・19・23.4 位）。
  - 「ai競馬予想 無料」: `/free-prediction` 76・11・27.2 位。「ai競馬予想 無料 全レース」: 59・12・32.6 位。
  - 「競馬コンピューター予想 無料」: `/free-prediction` 36・5・27.3 位。「競馬 コンピューター予想 無料」: 22・0・25.0 位。
  - 「競馬ai指数」: `/` 54・0・6.5 位。「競馬 ai指数」: `/` 28・0・15.3 位。`/ai-index` は「ai指数」で 6.5 位に出始めた。
- 原因（本番の HTML・2026-12-22）: `/free-prediction/{jra,nankan}` と開催日ページに h1 が無い。`/free-prediction` の h1 は「無料AI予想」で「競馬」が無く、
  本文に「コンピューター予想」が 1 回も無い。中身は入口の選択だけで、毎日変わる中身が無い。トップから `/ai-index` へのリンクが無い。
- 実装:
  - `/free-prediction`: h1「競馬AI予想（無料）中央競馬・南関競馬の全レース」、最新の開催の競馬場ごとのメインレースと AI展望（日次 build で入れ替わる）、
    FAQ 4 問（中央競馬・コンピューター予想・南関・無料会員）と JSON-LD（BreadcrumbList・FAQPage）、印を見る無料登録への導線。文面は `src/lib/seo/freePredictionHub.js`。
    実体の無い技術名（XGBoost・LSTM）の一文は、見られる中身の説明に置き換えた。
  - 開催日ページ（`RaceDayBoard`）: 日付の行を h1 にし「AI予想（無料）」を付けた。有料の見え方では「AI予想」だけ。
  - `/ai-index` への入口: トップ（対応競馬場）・開催日ページ（`VenueHubLinks`）・`/free-prediction`。リンクの文字を「競馬AI指数」にそろえた。
- 評価: 反映 +28 日（2027-01-20 目安）に上の語の順位・クリックと、「競馬ai指数」の掲載ページが `/ai-index` に替わったかを見る。
  §3・§5 の評価（2027-01-02・01-07）は、この変更の反映日で前後を分けて読む。
