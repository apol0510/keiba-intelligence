# COURSE_PAGES_2026_11 — 南関 4 場のコース別データ（/course）

KAO gap 6403c87d（「AK のコース解説のような独自情報ページ（南関 4 場のコース別傾向等）を増やす」）の実装と効果測定。

## 何を作ったか

- `/course`（一覧）と `/course/<venue>-<distance>`（18 コース・40 レース以上ある距離だけ）。SSR（`prerender = false`。netlify.toml の rewrite が要らない）。
- データは keiba-data-shared `nankan/results` の確定結果（着順・枠番・単勝人気・4 コーナー通過順・払戻）だけを集計する。KI の予想・実績は使わない。
  - 集計: `src/lib/course/courseStats.js`（純関数・test `courseStats.test.mjs`）
  - 生成: `npm run build:course-stats -- --source <keiba-data-shared の checkout>` → `src/data/course/nankanCourseStats.json`
- 各ページ: 要点（数値から機械的に作る文）・主な数値・人気別・枠番別・勝ち馬の 4 コーナー位置・FAQ（FAQPage / BreadcrumbList の JSON-LD）・無料予想への導線。
- 内部リンク: フッター「対象競馬場」の下・sitemap.xml。実績固定（2026-10-19 MK 決定）の対象ファイルは変えていない。

## データの更新

初回は 2026-01-23〜2026-11-27 の 2,779 レース。2026-12-27 に 2026-12-25 までの 3,041 レースへ更新。日次の workflow には載せていない（KI の workflow 変更は人の merge）。
月 1 回程度 `build:course-stats` を流して JSON を更新すれば足りる（傾向の数値はゆっくり動く）。

## 効果測定

- 仮説: 「大井 1200m 傾向」「浦和 1400 枠順」などのコース名の検索と AI 検索の回答で、KI が引用・表示されるようになり、/free-prediction/nankan への流入が増える。
- 指標: GSC の `/course` 配下の表示回数・クリック・掲載順位、GA4（529387840）の `/course` landing セッションと `data-cta="course_free_prediction"` のクリック → /free-prediction/nankan。
- baseline: 0（新規 URL）。
- 評価日: 2026-12-26（反映 +28 日）。表示回数が出ていれば、表示回数の多いコースに近走の傾向（直近 3 か月）を足す。出ていなければ index 状況（URL 検査）を先に確かめる。

## 評価（2026-12-27・反映 +29 日）

- Google の登録: 19 URL（一覧＋18 コース）すべて「送信して登録されました」（URL 検査 API・2026-12-27）。
- GSC（2026-11-28〜12-24・`/course` を含むページ）: 表示 127・クリック 7・平均掲載順位 16.0・17 ページに表示。
  - 週ごと（11-28 起点）: 表示 17 / 84 / 12 / 14、クリック 3 / 3 / 1 / 0。2 週目の後は表示が減り、掲載順位は 10.7（11-28〜12-10）→ 30.6（12-11〜12-24）。
  - 表示の多いページ: 船橋1800（19・7.6 位）・船橋1000（16）・一覧（14）・大井1800（13）・船橋1200（11）・大井1400（10・クリック 3）・船橋1600（10）。
  - 主な検索語: 「船橋ダート1800m」（13・7.2 位）・「大井1800mダート」（6・3.7 位・クリック 1）。
- GA4（529387840・2026-11-28〜12-26）: `/course` の表示 22 回。`/course` が landing のセッション 16（Organic Search 6・Direct 8・Referral 1・AI Assistant 1）。
  `/course` からの /free-prediction/nankan への移動 1（ChatGPT からの訪問）。`/course` の登録・料金リンクのクリック 0。
  - 注: `data-cta="course_*"` の無料予想リンクは GA4 のイベントを送らない（送るのは登録・料金リンクだけ）。無料予想への移動は `/free-prediction/*` の page_view を pageReferrer（`/course`）で数える。
- 判定: 表示は出ている（仮説の前半は成立）が、2 週目の後に順位が下がり、流入・送客は小さい。事前の計画どおり「近走の傾向（直近 3 か月）」を足す。

## 施策 2（2026-12-27）: 直近 3 か月の傾向

- 各コースに「直近3か月の傾向」（データの最終日から 91 日・12 レース以上のコースだけ・2026-12-27 時点で 17 コース）: 要点（期間全体と比べ、差が 5 ポイント以上のときだけ「直近は〜」）と比較表（1番人気の勝率・3着以内率・内外枠の 3着以内率・勝ち馬の 4 角 2 番手以内・単勝 / 馬単の配当の中央値）。FAQ（FAQPage）に「最近の傾向は？」を追加。
- 集計: `courseStats.js` の `buildRecentSummary`・`course.recent`（test `courseStats.test.mjs`）。データは 2026-12-25 まで。
- 次の評価日: 2027-01-24（反映 +28 日）。指標は上と同じ（GSC `/course` の表示・クリック・掲載順位、GA4 の landing と `/free-prediction/*` への移動）。比較は 12-11〜12-24（表示 34・順位 30.6）。
