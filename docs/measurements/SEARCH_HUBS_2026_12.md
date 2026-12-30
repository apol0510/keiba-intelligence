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

## 7. トップの title と主見出し（2026-12-22・KAO f6287ca6）

- 事実（Search Console・トップ `/`・各 15 日 / 表示・クリック・順位）: 11-21〜12-05 は 532・36・10.6 位、§3 の title の反映後の 12-06〜12-20 は 975・71・16.4 位。
  「中央競馬ai予想 無料」は 94・14・11.9 位で、反映前は上位の語に無かった。
- 残っている取り逃し（12-06〜12-20）: 「南関」を含む語はトップが 301 表示・4 クリック・7.0 位（スマホ 266・4・6.5 位）。
  内訳は「南関東ai」46・0・5.2 位、「南関東競馬ai予想」45・0・7.7 位、「南関東 ai」34・0・5.5 位、「南関東競馬予想 ai」25・0・8.4 位、「南関競馬ai予想」24・0・7.9 位。
  title は「南関競馬」で「南関東」が無く、h1（「全レースの馬柱と短評を、まず無料で。」）には「競馬」も「AI予想」も無かった。
- 実装: title を「競馬AI予想【無料】中央競馬・南関東競馬の全レース」にし、h1 の先頭に「中央競馬・南関東競馬のAI予想」の行を足した。
  クリックが取れている「中央競馬」の位置と、既存の見出し文・説明文・実績表示・価格・会員権利は変えない。
- 評価: 反映 +28 日（2027-01-20 目安）に、トップの「南関」を含む語の表示・クリック・順位を上の値と比べる。「中央競馬ai予想 無料」のクリックが減っていないことも見る。

## 8. 東京大賞典（/g1/tokyo-daishoten・2026-12-23・AI SALES ENGINE ase-20261216-9c986c27）

- 仮説: 有馬記念（12/27）の特集はあるが、12/29 の東京大賞典（大井・ダート2000m）の受け皿が無い。恒久 URL で公開して「東京大賞典 AI予想」「東京大賞典 予想 無料」の検索と AI 検索を受け、年末の南関ファンを無料登録へつなぐ。
- 実装: `src/pages/g1/tokyo-daishoten.astro`（有馬記念と同じ SSR ＋ CDN キャッシュ・JSON-LD は BreadcrumbList と FAQPage）。事実と検出は `src/lib/seo/tokyoDaishoten.js`（季節の入口 `seasonalRaces.js` の定義もここが正本で、入口の行き先は特設ページ）。
  - 過去の結果: `scripts/buildTokyoDaishotenHistory.mjs` が JRA 公式由来の horseHistories（中央所属馬の地方交流重賞の成績）から `src/data/g1/tokyoDaishotenHistory.json` を作る。
    勝ち馬は勝ち馬自身の行か他の馬の行の winnerName（揃うときだけ）。人気・騎手・タイムは勝ち馬自身の行があるときだけ。2026-12-23 時点で 2020・2022〜2025 の 5 年（2021 は成績行が無く載せていない）。全年で分からない列（人気）は出さない。
  - 当日: 南関の予想 JSON（`2026-12-29-ooi.json`）にレース名「東京大賞典」のレースが入った deploy から、AI展望・出走馬・発走時刻と、日付ページの該当レースへのリンクを自動で出す（距離では推測しない）。
  - 登録: 「東京大賞典の印（◎○▲△）を無料で見る」。戻り先は予想の公開後は `/free-prediction/nankan/2026-12-29-ooi`、それまでは `/free-prediction/ooi`（どちらも returnTo の許可リスト内）。
  - 内部リンク: `/g1/arima-kinen`・`/free-prediction/ooi`（季節の枠と データ欄）・`/course`・南関の開催日ページ（`VenueHubLinks`）。sitemap に 1 URL。
  - 翌年は `TOKYO_DAISHOTEN` の year・date・entryExpiresAt を差し替え、build スクリプトを再実行する（URL は同じ）。
- 評価: 2026-12-30 に GSC の `/g1/tokyo-daishoten` の表示・クリック・語、GA4 の landing → `data-cta="tokyo_daishoten_*"` → 無料登録（free_signup）を見る。

## 9. 無料予想の入口の title・説明文と競馬場別ページへの導線（2026-12-23・KAO b2920cff）

- 事実（Search Console・表示・クリック・順位）:
  - 「川崎競馬ai予想無料」: `/free-prediction` が 11-05〜12-02 は 235・2・8.6 位、11-11〜12-08 は 293・2・8.4 位、11-19〜12-16 は 261・0・8.4 位。§3 の title の後もクリックは増えていない。
  - 11-19〜12-16 の `/free-prediction`: 「川崎競馬 ai予想 無料」31・0・10.5 位、「中央競馬 ai」30・0・8.4 位、「南関ai」18・0・8.6 位。
  - 川崎の入口 `/free-prediction/kawasaki` は「川崎競馬予想ai」79・22・17.1 位、「川崎競馬予想」73・16・24.2 位。川崎と分かるページは順位が低くてもクリックされている。
- 原因: 川崎の検索に出ているのが全体の入口で、title に「川崎」が無い。入口の上部の競馬場名はリンクではなく、競馬場別ページへのリンクの文字に「無料」も無い。
- 実装: title に南関 4 場の名前を入れた（クリックが取れている先頭の「競馬AI予想【無料】中央競馬」は同じ）。説明文は最新の開催の日付・競馬場・レース数から始める（日次 build で入れ替わる）。
  上部の競馬場名を競馬場別ページへのリンクにし（`data-cta="free_hub_venue_tag"`）、リンクの文字を「川崎競馬 AI予想（無料）」にそろえた。開催日ページの競馬場リンクも「川崎競馬 AI予想」にした。
  配信は静的のままで Functions の回数は増えない。実績表示・価格・会員権利は変えない。
- 評価: 反映 +28 日（2027-01-20 目安）に、上の 4 語のクリックと、川崎の語の掲載ページが `/free-prediction/kawasaki` に替わったか、`/free-prediction` の「中央競馬ai予想 無料」のクリック（144・26）が減っていないかを見る。

## 10. 中央重賞（/free-prediction/jusho/<レース>・2026-12-28・KAO f376767a）

- 事実（GA4・日本・12-20〜27）: `/g1/arima-kinen` に着地した人は 227 人（google 145・yahoo 70）。KI の利用者は 12-23 の 39 人から 12-27 の 195 人へ増え、増えた分の中心がこのページ。次に検索を受ける中央の重賞ページが無かった。
- 実装: `src/pages/free-prediction/jusho/[slug].astro`（有馬記念と同じ SSR ＋ CDN キャッシュ・BreadcrumbList と FAQPage）。レースの一覧と検出は `src/lib/seo/jraGradedRaces.js`。
  - 対象: 2027 年 1 月の平地重賞 11 レース（1/4 中山金杯・京都金杯、1/10 フェアリーS、1/11 シンザン記念、1/17 京成杯・日経新春杯、1/23 小倉牝馬S、1/24 AJCC・プロキオンS、1/31 根岸S・シルクロードS）。
    開催日・場・コース・格は JRA 公式「2027 年 重賞レース一覧」（`/datafile/seiseki/replay/2027/jyusyo.html`・2026-12-28 確認）。
  - 過去の結果: `scripts/buildJraGradedHistory.mjs` が JRA 公式のレース成績データから `src/data/graded/jraGradedHistory.json` を作る（2017〜2026 年・小倉牝馬S は 2025 年から）。
    手元の horseHistories（別に取り込んだ JRA 公式の競走成績）1,663 件と照合し、勝ち馬・人気・騎手・タイム・2〜3 着・馬場・頭数の食い違いは 0 件。
    コースが年で違うレースはコースの列を出し、タイムの比較は今年と同じコースの年だけで行う。
  - 当日: JRA の予想 JSON にそのレースが入った deploy から、AI展望・出走馬・発走時刻と、日付ページの該当レースへのリンクを自動で出す。印・AI指数・買い目は出さない。
  - 入口: `GradedRaceEntry.astro` が次の開催日の重賞だけを出し、発走後は次の重賞へ替わる（トップ・`/free-prediction`・`/free-prediction/jra`・`/g1/arima-kinen`）。
    競馬場別の入口・中央の開催日ページ（`VenueHubLinks`）・ほかの重賞のページからもリンクする。sitemap に 11 URL。
- 増やし方: `JRA_GRADED_RACES` に 1 行足し、`node scripts/buildJraGradedHistory.mjs`（約 15 秒）を実行して JSON を commit する。翌年は date を差し替えて再実行する（URL は同じ）。
- 評価: 2027-01-05 に金杯 2 ページの検索からの着地（目標 50 人）と、このページからの無料登録（目標 3 件・`data-cta="graded_*"`）を見る。1/12・1/19 に続くレースを同じ指標で見る。

## 11. 重賞ページ → 無料登録: 的中例と「このレースの印がいつ見られるか」（2026-12-31・KAO 4386c3b7）

- 事実（GA4・日本・12-17〜30）: `/g1/` に着地した 298 人のうち登録リンクを押したのは 34 人、入力を始めた人・登録した人は 0 人。同じ期間、トップに着地して登録画面を開いた 27 人は 8 人が入力を始めた。
  重賞ページは予想の公開前から「印を無料で見る」と出し、登録画面はどのレースから来ても同じ文だった。
- 変更（価格・会員権利・的中率 / 回収率の表示は不変）:
  - 特設ページ（`/free-prediction/jusho/*`・`/g1/*`）の登録ボタンの直前に、直近 60 日の重賞の的中（足りなければ 11R の的中）を 3 レースまで出す。公開済みの archive の的中と馬単の払戻をそのまま使う。料金ページへのリンクを添える（PR #284 の内容を取り込み）。
  - 印の案内を予想の JSON の有無で切り替える: 公開前は「1月3日(日)の夜に公開・無料登録しておく」、公開後は「いま無料で見る」。開催日を過ぎても予想が無いときはレース名を出さず全レースの印の案内にする。
  - ログイン中の人（登録の確認から戻った人を含む）には、登録ボタンの代わりに印への入口を出す。
  - `/register?next=<重賞ページ>` は、見出しの下にレース名と、そのレースの印がいつ見られるかを出す。ほかから来た人の文は従来どおり。
- 実装: `src/components/GradedMarksRegister.astro`・`src/lib/seo/gradedMarks.js`・`src/lib/seo/gradedRaceData.js`。
- 評価: 2027-01-06 に、`/free-prediction/jusho/` に着地した人の `graded_register*` のクリック → `form_start` → `sign_up`（目標: 金杯のページから登録 3 人以上）。
  メールのリンクから戻った登録は landingPage が `/auth/verify` になるので `ki_signup_result` も見る。料金への寄与は `*_hits_pricing`。
- rollback: 本 PR の revert（データ・設定の変更なし）。
