# Project Progress

> 本書は **KEIBA Intelligence（KI）の進捗の正本**である。
> 新しいセッションはまず `docs/spec.md` → 本書 → `docs/decisions.md` → `CLAUDE.md` の順に読むこと。
> 初版作成: 2026-07-20（基準コミット `1875508` = 作成時点の origin/main）
>
> **本書は PR #69 で新規追加された、KI リポジトリにおける進捗の正本である。**


### 2027-01-02 無料会員のマイページのポイント欄に、プレミアムへの導線（KAO 2c6206cc・ASE ase-20261210-712aaf8b）

- 「プレミアム会員は毎月1,000pt」は有料会員にしか出ていなかった。ログインポイントの欄の下に、無料会員だけへ「プレミアムなら毎月1,000ptが加わります」と月額プレミアムへのボタン（`/pricing#pr-plans`）を出す。退会直後（`?withdrawn=1`）と決済直後（`?checkout=success`）には出さない。価格・会員権利・ポイント数・実績表示は不変。
- 計測: `ki_pricing_link_click` の placement `mypage_points_upgrade`（`/pricing` へのリンクの placement は `data-ki-placement` だけを読む。`data-cta` は使われない）。
- 基準（2026-12-05〜2027-01-01・GA4）: `/mypage` の利用者 62 人・146 表示、`/mypage` から料金ページへのクリック 4 回。
- **残り**: 本番の確認 → 2027-01-30 に、この導線のクリックと新規の有料契約を測る。

### 2027-01-02 競馬場別の入口の 28 日評価と、登録ボタンをレース一覧の上へ（KAO ca18e3b0）

- 検索のクリックは 28 日で 296 → 753、うち競馬場別の入口が 266。入口は維持する。入口を見た 316 人のうち登録ボタンを押したのは 1 人だったので、ボタンをレース一覧の上へ移し、登録後は印のある開催日ページへ戻す。価格・会員権利・実績表示（率）は不変。
- 正本・評価: `docs/measurements/SEARCH_HUBS_2026_12.md` §15。
- **残り**: 本番の確認 → 2027-01-31 に、押した人の割合（8% 以上）と登録を送った割合（5% 以上）を測る。

### 2027-01-01 SSR Function の容量を半分にする（KAO 04209bc3）

- build の実測が 219.6MB で、止まる線（220MB）まで残り 0.4MB だった。全期間保持の `predictions` が開催のたびに増えるため、次の取込で build が失敗し、本番の予想の更新が止まるところだった。
- `scripts/pruneFunctionBundleData.mjs` が、bundle に残した JSON の整形の空白を詰める。560 ファイルで値の差 0、合計 115.2MB。repo のデータ・画面・価格・会員権利・実績表示は不変。
- **残り**: 本番 deploy の成功と、過去の開催日ページ・有料の予想ページの表示の確認。

### 2026-12-31 「南関東ai」の検索結果に出る文を、最新の的中と次の開催に（KAO 7607671b）

- 「南関東ai」では Google の「AI による概要」に引用されているだけで、文に押す理由が無かった。トップの description と `/free-prediction/nankan` の title・description を、実データの的中・開催・無料から作る。トップの title・率の表示・価格・会員権利は不変。
- 正本・評価: `docs/measurements/SEARCH_HUBS_2026_12.md` §14。
- **残り**: 2027-01-28 に「南関」を含む語のクリックを測る。

### 2027-01-01 料金ページに有料会員の画面の見本（KAO db4511b0）

- 2 週間で 75 人が料金ページを見て、申込ボタンを押したのは 5 人。プランの箱の直下に、直近の的中レース 1 つの AI結論・馬単の買い目・AI指数を会員の画面と同じ部品で出し、その直下にも申込ボタンを置いた。価格・会員権利・実績表示（率・収支）は不変。
- 正本・反映前の数字: `docs/measurements/PRICING_PAID_SAMPLE_2027_01.md`。
- **残り**: 反映 +28 日に、申込ボタンを押した人の割合（6.7% → 12% 以上）を測る。

### 2026-12-31 重賞ページの的中例と、登録画面の「このレースの印がいつ見られるか」（KAO 4386c3b7）

- 有馬記念・東京大賞典のページに 298 人が着地して無料登録は 0 人。登録ボタンの直前に重賞・メインの的中を出し、印の案内を公開前 / 公開後で切り替え、登録画面にもレース名と公開の時期を出す。価格・会員権利・的中率 / 回収率の表示は不変。
- 正本・評価: `docs/measurements/SEARCH_HUBS_2026_12.md` §11。
- **残り**: 2027-01-06 に金杯のページからの登録（目標 3 人以上）を測る。

### 2026-12-29 有料会員の減少の原因と、有料の予想ページのカード更新の案内（KAO a41b1dd6）

- 11 月以降に終了した月額 7 件は、1 か月目の本人の退会 6 件・決済失敗 1 件。12-22 → 12-29 の 5 → 4 は、決済失敗で請求が再試行中の 1 件が有効数から外れた分。
- カード更新の案内を、マイページに加えて有料の予想ページの先頭にも出す（失敗中の会員だけ・文言はマイページと同じ）。
- 正本・判定: `docs/measurements/PAID_CHURN_2026_12.md`（判定日 2027-01-31）。
- **残り**: 本番の確認 → 失敗中の 1 件が回復したか → 退会の理由（2027-02-05）で 1 か月目の退会の次の対応を決める。

### 2026-12-28 1月の中央重賞の AI 予想ページ（中山金杯・京都金杯ほか 11 レース・KAO f376767a）

- 有馬記念のページ（12-20〜27 に 227 人が着地）に続く中央の入口として `/free-prediction/jusho/<レース>` を追加。過去 10 年の結果と傾向（JRA 公式）を出し、予想の公開後は AI展望と出走馬を自動で出す。
- レースは `src/lib/seo/jraGradedRaces.js` に 1 行足し、`scripts/buildJraGradedHistory.mjs` を実行すれば増える。トップ・無料予想・中央の無料予想・有馬記念のページから次の重賞へつなぐ。価格・会員権利・実績表示は不変。
- 正本・評価: `docs/measurements/SEARCH_HUBS_2026_12.md` §10。
- **残り**: 2027-01-05 に金杯 2 ページの検索からの着地（目標 50 人）と無料登録（目標 3 件）を測る。2 月以降の重賞を足す。

### 2026-12-24 ONE DAY（1 日 29,800 円・単発の専用プラン）南関版・中央版（MKD-0200・MKD-0202・MKD-0214〜0216）

- 有料会員限定の非公開商品。正本 `docs/ONEDAY.md`。通常版は不変。受付の env は `ONEDAY_MEMBER_SALES_ENABLED`。
- 南関版: 2026-12-24 に会員限定で本番反映（PR #281・未ログインは 302・申込 403 を本番で確認）。
- 中央版: 全競馬場から 3 レース。`/oneday?m=jra`。残席は南関と別に 3 名。最初の中央開催日の受付から販売。
- **残り**: 中央版の merge → 本番の確認 → 最初の購入のお届けの確認（KAO d20d2b66）。

### 2026-12-23 退会の完了画面で「退会の理由」を 1 回押して選べるようにする（KAO abc5c0f2・ASE ase-20261222-ef931425）

- 完了画面に選択肢 5 つを出し、選んだ項目・日付・加入からの日数の区分だけを残す。退会の手数・即時退会・退会後の会員権利・価格・実績表示は不変。件数は活性化率と同じ集計口（`activation-stats` の `withdrawal_reasons`）で読む。
- 正本・判定: `docs/measurements/WITHDRAWAL_REASON_2026_12.md`（判定日 2027-02-05）。
- **残り**: 2027-02-05 に件数を読み、次に直す箇所を 1 つに絞る。

### 2026-12-23 決済画面から戻った人に「お申し込みの続き」を出す（KAO d66ce8e3・ASE ase-20261222-7f7a6f2e）

- 決済画面から戻った人の料金ページの上部に、続きの申込ボタンと年払いへのリンクを出す。使えるプロモーションコードが無いときは、決済画面のコード入力欄を出さない。価格・商品内容・会員権利・実績表示・二重契約の防止は不変。
- 正本・計測: `docs/measurements/CHECKOUT_RETURN_2026_12.md`。
- **残り**: 2027-01-19 に新規契約で評価。

### 2026-12-23 会員データの D1 への移行: 入金確認の画面と二重書き込み（KAO a9c299c9・MKD-0145） / **PR 作成・merge 待ち**

- `/admin/payments` で銀行振込の入金確認ができる。Airtable への書き込みは D1 の写しへも送る。正本は Airtable のまま（decisions 同日）。画面・価格・会員権利・実績表示は不変。
- 写しには 2026-12-23 に全 1,650 件を入れ、内容の差 0・本番の問い合わせ 49 種の差 0。
- **残り**: 反映後に本番の書き込みが写しに入ることを確認 → 毎日の全件照合を 2 週間 → 差 0 が続いたら切り替え（切り替えのときに Airtable の Automation を止め、AI SALES ENGINE の会員の読み先も変える）。

### 2026-12-22 無料予想 → 無料登録: 出馬表の直前に印の入口・登録後は見ていた予想へ戻す（KAO 31f6ba2d）

- 登録リンクは壊れていなかった。上部の帯は 12-18〜22 で 0 クリック、押されていたのは出馬表の下の案内だけ。未登録の人には印の列が無く、出馬表を見ている場所で印の存在が分からなかった。
- 出馬表の直前に「このレースの印（◎○▲△）を無料で見る」を追加（未登録の人だけ・`race_table_marks`）。
- `/register?next=…` は読まれておらず、登録の確認後は常にマイページへ着いていた。`/register` と `register-free` が戻り先（許可リストのパスだけ）を運び、見ていた予想へ戻す。価格・会員権利・実績表示は不変。
- 登録ページの見出し・特典と確認メールの特典を、無料会員が実際に見られるもの（全レースの印・馬柱と展開予想・KIリワード）にそろえた（KAO 17225f4c・ASE ase-20261216-4232c09a）。
- 正本・baseline: `docs/measurements/FREE_TO_REGISTER_2026_12.md`。**残り**: 2027-01-13 に無料登録数、反映 +28 日に全体を評価。

### 2026-12-22 トップの title と主見出しを検索語に合わせる（KAO f6287ca6）

- トップは「南関東ai」「南関東競馬ai予想」などで 5〜8 位に出ているのに、15 日で 301 表示・4 クリックだった。title を「南関東競馬」にし、h1 に「中央競馬・南関東競馬のAI予想」を足した。価格・会員権利・実績表示は不変。
- 正本・baseline: `docs/measurements/SEARCH_HUBS_2026_12.md` §7。
- **残り**: 反映 +28 日（2027-01-20 目安）に順位とクリックを評価。

### 2026-12-22 無料予想の見出しと中身を検索語に合わせる・AI指数ページへの入口（KAO 06677de2）

- `/free-prediction` の h1 を「競馬AI予想（無料）」にし、最新の開催のメインレースと AI展望・FAQ（中央競馬・コンピューター予想）・印を見る無料登録への導線を追加。h1 が無かった開催日ページにも h1 を付け、トップと開催日ページから `/ai-index` へリンクした。価格・会員権利・実績表示は不変。
- 正本・baseline: `docs/measurements/SEARCH_HUBS_2026_12.md` §6。
- **残り**: 反映 +28 日（2027-01-20 目安）に順位とクリックを評価。

### 2026-12-20 料金ページのヒーロー CTA（#226）の 14 日評価（KAO 22de399c） / **維持**

- 申込クリックは反映前 54 人中 5 人・反映後 44 人中 2 人で、差は偶然の範囲（p = 0.45）。CTA は維持する。
- 申込ボタンが画面に入った人を数える `ki_plans_view` を追加した（画面・文言・価格・会員権利・実績表示は不変）。正本: `docs/measurements/PRICING_HERO_CTA_2026_12.md`。
- **残り**: 反映後 28 日で、料金ページ → 申込ボタン → 申込クリックのどこで落ちているかを読む。

### 2026-12-20 登録者の連絡先を Airtable だけに保存（MK 承認・MKD-0137・**PR 作成・merge 待ち**）

- 無料登録・振込申込で SendGrid の Marketing Contacts へ書くのをやめた（Marketing プランを使わないため）。`Customers` への保存・メール・画面・配信停止は不変。正本: decisions「2026-12-20」。
- **残り**: merge 後に本番の登録フォームの動作を確認。

### 2026-12-19 メルマガの配信経路の正本をそろえた（KAO c8ec776c）

- 経路は SendGrid の直接利用・KMA は凍結（MK 確定 2026-09-18）。KMA で配信すると書いていた decisions 2026-08-28 の Decision 5 と `RENEWAL_2026_08.md` §8 を置き換えた。正本: decisions「2026-12-19 — メルマガの配信経路は SendGrid の直接利用」。
- 画面・配信・会員権利・価格は不変。**残り**: なし。

### 2026-12-19 AI モードの「完全無料」誤認の評価（KAO 8bd4784e） / **評価済み・維持**

- AI モードの回答 8 回で、KI を「完全無料」「有料誘導なし」とした説明は 0 回。`/pricing`・`/faq` が引用され、「南関競馬 AI予想 無料 サイト」でも紹介された。本番の `/about` と開催日ページの description も確認済み。
- 検索からの新規ユーザーは 28 日で 143 → 202、その後の 15 日で 276。詳細: `docs/measurements/AI_SEARCH_2026_11.md` §6.1。**残り**: なし。

### 2026-12-18 活性化率（加入後 48 時間以内に有料の予想を開いたか）の計測（KAO eaaf922a） / **PR 作成・merge 待ち**

- 有料ページの閲覧を会員 × 日 で記録し（メールアドレスは保存しない）、Stripe の契約の開始・終了と突き合わせて件数だけを週次で `docs/measurements/activation.json` に出す。GA4 には `ki_premium_prediction_view`。画面・価格・会員権利・実績表示・決済の処理は不変。
- 正本・判定の方法: `docs/measurements/ACTIVATION_2026_12.md`（判定日 2027-01-14）。
- **残り**: 集計を読む `activation-weekly.yml` は main への書き込み権限を持つため別 PR（人の merge）。merge 後に 1 回動かし、baseline を確かめる。記録は本 PR の反映から始まる。

### 2026-12-18 無料予想に買い目への入口（KAO c0079c71） / **PR 作成・merge 待ち**

- 未登録の人の帯と、最新開催日の各レースの出馬表の直後に「馬単買い目とAI結論を見る」を追加し、`/pricing#pr-plans` へつないだ。押された場所は GA4 の `contentId` で読める。価格・会員権利・実績表示・無料登録の導線は不変。
- baseline と評価の方法: `docs/measurements/FREE_TO_PRICING_2026_12.md`。
- **残り**: 本番で南関・中央の表示と遷移を確認。反映後 28 日で評価。

### 2026-12-17 集客（TRAFFIC_GROWTH_2026_10）の評価と、ログイン会員の流入元が消える計測の修正（KAO a905d1b5） / **PR 作成・merge 待ち**

- 検索のクリックは 28 日で 218 → 282 → 404、検索からの新しい訪問者は 146 → 172 → 335。canonical・sitemap（#179）と登録フォームへの直通（#180）は維持。
- `ki_login_verify_result` 等の `source` を GA4 が流入元として読み、会員の再訪と購入が「Unassigned」に入っていた。gtag の入口で改名した（評価 §5.3）。画面・導線は不変。
- **残り**: 本番反映後、新しいログインで `login` / `signup` の流入元が増えないことを GA4 で確認。

### 2026-12-17 トップの「どこまで無料で、どこから有料か」を実際の商品に合わせる（KAO bffdd25d） / **PR 作成・merge 待ち**

- 無料会員・有料プランの項目を `/pricing` と同じ単一源（`serviceScope.js` の `SERVICE_TIERS`）から出す。廃止済みの「注目馬・穴馬メール」「詳細レポート」を外し、AI結論を有料へ。価格・会員権利・実績表示は不変。
- 再発防止: `serviceScope.test.mjs`（トップが単一源を使う）・`membershipCopy.guard`（廃止した訴求の検査にトップを追加）。
- **残り**: 本番のトップで表を確認し、トップ → `/pricing` → checkout の推移を GA4 で見る。

### 2026-12-16 申込・認証の失敗理由を GA4 の API で読めるようにする（KAO e3b353db） / **PR 作成・merge 待ち**

- `result`・`plan`・`intent` を GA4 標準のキー（`method`・`content_type`・`content_id`）にも写して送る。custom dimension の登録なしで Data API から読める（FUNNEL_2026_10 §2.2）。画面・導線は不変。
- 直近 28 日の件数: `ki_login_verify_result` 201・`ki_verify_fallback` 103（内訳は未登録のため不明）。
- **残り**: 本番反映後に、イベント別の内訳を API で読む。

### 2026-12-10 景品交換を終了し、KIポイントは KEIBA OWNER のご購入代金へ（MK 決定） / **PR 作成・merge 待ち**

- `redeem-reward` は何も書かずに 410 `gift_closed`。`/mypage` はプレゼントカタログ・申込フォーム・記念品を外し、KEIBA OWNER の欄を会員クラブの先頭に。`/pricing`・`/terms` 第5条・サポートの回答も更新（decisions 同日・MEMBERSHIP_REWARDS §0.6）。
- **残り**: merge → 本番で `/mypage`（PC・スマホ）・`/pricing`・`/terms` と `redeem-reward` の 410 を確認。承認済みで未発送の申込の扱いは別の判断。

### 2026-12-09 実績ページを新しいデザインに（MK「黄色が茶色に変わっただけ？悲しいです」） / **本番反映・確認済み**

- 濃紺→紫の帯（回収率ミント・配当は白）・白い日別カード＋チップ・淡い藍の配当バッジ（金色・黄色は MK 却下、的中の行の緑の縦線は削除）。共通 `src/styles/results-theme.scss`。トップの最新の的中結果・実績の月 / 年 / 一覧・結果の月 / 日・競馬場別（decisions 同日）。
- ローカルで 9 ページを PC・375px で確認（横はみ出しなし）。本番: #234 merge 13:17 JST（c9a28c9e）→ 13:19 反映。9 ページで新デザイン・金色なし・的中の行の縦線なしを確認（実績の月ページとトップは画面でも確認）。**残り**: なし。

### 2026-12-09 実績ページの配色を白背景で読める濃さに（MK 指示「配色が見ずらい 特に黄色 全体を改善して」） / **本番反映・確認済み**

- 実績の月 / 年 / 一覧・結果の月 / 日・競馬場別・統計の 11 ページ: 黄色・水色・灰色の帯を濃い色と淡い背景に、未定義の CSS 変数をテーマの変数に、月カードのはみ出しを修正。数値・文言・項目は不変（decisions 同日）。
- ローカルで 10 ページを PC・375px で確認（横はみ出しなし）。本番: #232 merge 12:27 JST（4c332dc5）→ 12:29 反映。実績の月ページ・結果の日ページ・南関の実績一覧を本番の画面で確認。**残り**: なし。

### 2026-12-09 日別・最新の開催日の回収率を月間累積回収率に・トップに最新の的中結果（MK 指示「KIも回収率表示しましょう」→「AK と同じにする」/ **本番反映・確認済み**）

- **実装**: 実績の月ページ（南関・中央）の日別カードと結果の月 / 日ページの回収率を月間累積回収率に（日別の配当は外す）。トップに「🏆 最新の的中結果」（南関・中央・月間累積回収率つき）を追加。
  計算 `src/lib/stats/monthToDateRecovery.js`・test `monthToDateRecovery.test.mjs`・実績固定の manifest は decisions 2026-12-09 の見出しで更新。
- **値（2026-12-09 時点の archive）**: 南関 12/8 は 287%（その日だけ）→ **149.1%**（＝12 月の月間回収率）。中央 12/6 は 176.2% → **196.1%**（＝12 月の月間回収率）。
- **本番**: #230 merge 11:59 JST（ccf869e2）→ 12:00 反映。トップの最新の的中結果 南関 149.1%・中央 196.1%、実績の月ページ（12 月・11 月）と結果の月 / 日ページの日別は月間累積回収率で、最新の日 = 月間回収率。
  日別の回収率・日別の配当は残っていない。PC・375px はローカルの build と deploy preview で確認（横はみ出しなし）。
- **残り**: なし。

### 2026-12-07 ログイン後に元のページへ戻す（#168）の評価（LOGIN_RETURN_TO_2026_10 §5）

- **維持**。ログイン直後に予想ページへ着地した回数が §2 の前 0 回 → 評価期間 79 回（35%）→ 11-17 以降 134 回（51%）。会員がマイページを経由せずに見ていた予想へ戻れている。
- 購入導線は減っていない（`purchase` 0 → 1 → 2 回）。着地はすべてサイト内のページ。KAO registry 9df2db1b。

### 2026-12-06 ログイン 2 実験の評価（LOGIN_RECOVERY_2026_10 §5・LOGIN_GUIDANCE_2026_10 §5）

- **LOGIN_RECOVERY（#162）: 維持**。使えなかったリンク 86 回のうち約 68 回が「ログイン済み」としてそのままマイページ・予想へ進んだ（以前は失敗の画面で止まっていた）。403 になる会員は 0 人（cancelled / suspended 0 件）。有料の権限が戻る記録も 0 件。
- **LOGIN_GUIDANCE（#163）: 維持**。リンクを受け取ってもログインできずに終わった人が 22% → 8%（11-17 以降 2%）。帯のログインリンクは主要 CTA のクリックを奪っていない。
- **別件**: 予想ページ → `/register` が 11-17 の週から減っている（週 25 前後 → 11・9・4）。KAO registry に登録した。

### 2026-12-05 検索からの訪問: 競馬場別 AI 予想の入口・有馬記念・CTR（MK 指示・正本: `docs/measurements/SEARCH_HUBS_2026_12.md`）

- **問題**: 検索からの訪問が週 116。日付ごとの無料予想 URL は「クロール済み - インデックス未登録」が多く、「川崎競馬 ai予想 無料」は 8.8 位で CTR 0.8%。
- **実装**: 恒久 URL の入口 `/free-prediction/<場>`（14 場）と `/g1/arima-kinen`（SSR ＋ CDN の durable キャッシュ 1 時間・netlify.toml は不変）、title / description の修正、日付ページ・トップ・フッター・`/course` からの内部リンク、sitemap 15 URL 追加、test `venueHubs.test.mjs`（test:seo）。
- **不変**: 的中率・回収率・実績表示（`trackRecordFreeze` green）・価格・会員権利・無料登録導線。`/venues/<場>` と結果ページは固定対象のため変えていない。
- **評価**: 有馬記念は 2026-12-28、入口は 2027-01-02 に GSC で baseline と比べる。

### 2026-11-07 BlastMail の記述を削除（MK 確定）

- BlastMail は解約済みで今後使わない。現行文書の記述を削除し、本番 Netlify の `BLASTMAIL_*` 3 件を削除した。KI のコードに参照は無い。

### 2026-11-07 メルマガ管理画面のステージ選択（2026-10-19 の既存不具合の修復）

- **原因**: `/admin/newsletter` の作成・Dry-Run・本番送信が `stage` を送らず、`create-broadcast` / `send-broadcast` が 400。Dry-Run の完了表示も `recipient_count`（API は `recipient_count_planned`）で `undefined件` だった。
- **実装**: `src/lib/newsletter/broadcastStage.js`。選択肢は `NEWSLETTER_MIGRATION.md` の 50〜15,000 の 8 段階、既定値なし。未選択では API を呼ばない。本番送信は同じステージの Dry-Run の後だけ（画面の確認）。`get-broadcast` が `stage`・`recipient_count_planned` を返す。API の検証は不変。
- **test**: `test:admin-auth` に追加。本番には送らず、ローカルの実ブラウザで API を mock して確認。
- **未確認**: 本番 Airtable の `Broadcasts` の列名（`AIRTABLE_SCHEMA.md` は `Stage` = 1〜8、コードと `NEWSLETTER_MIGRATION.md` は `stage` = 件数で食い違う）。この画面は現行の配信経路ではない（decisions 2026-12-19）。

### 2026-11-05 KI の説明を無料中心へ修正（MK 確定・`docs/spec.md` §10.6）

- #182 の文面が「有料」を強く出していたため、`serviceScope.js`・`/about`・開催日ページの description を無料が主役の文へ修正。ホームと `/pricing` は自然な表現のため変更なし。
- 料金、会員権利、実績表示、無料登録導線は変更なし。

### 2026-11-05 AI モードの「完全無料」誤認の改善（正本: `docs/measurements/AI_SEARCH_2026_11.md`）

- **問題**: AI モードが KI を「登録なし・完全無料」「有料誘導なし」と説明した。baseline は GSC 28 日で 221 クリック・1,510 表示・平均 17.4 位、登録 404・未登録 2,150。
- **実装**: `/about` に無料と有料の範囲の本文と Organization / WebSite の JSON-LD、開催日ページの description に有料の範囲。`serviceScope.test.mjs` で `/pricing` の表との一致を固定。
- **実測で修正不要**: sitemap 639 URL はすべて 200。GSC の 404 は過去の `/free-prediction/jra/detail/*`。末尾スラッシュ違いは canonical が一致。
- **不変**: 的中率・回収率・実績表示・価格・商品・会員権利。`trackRecordFreeze` の 38 ファイルは未変更（guard green）。
- **評価**: 2026-12-19 に完了（同文書 §5・§6.1）。

### 2026-10-22 集客: 技術 SEO の欠陥修正と登録導線（正本: `docs/measurements/TRAFFIC_GROWTH_2026_10.md`）

- **問題**: 28 日 455 users（GA4 2026-09-23〜10-20）。本番監査で、無料予想ページの canonical が `/prediction/*`（未ログインは 302 で戻る）を指す循環、
  sitemap（`@netlify/plugin-sitemap`）に `/free-prediction/{jra,nankan}`・`/pricing`・`/register`・開催日別予想が無い、静的ページの末尾スラッシュ 301、
  存在しない開催日が 200（soft 404）、タイトル二重を確認。`/register` はフォームが帯から来た直後に画面外（スマホで 2 画面下）・`#registerForm` は固定ヘッダーが覆う。
- **実装（PR A・SEO）**: canonical を自分自身に・sitemap を `src/lib/seo/sitemap.js` ＋ prerender の `sitemap.xml.js` に一本化（plugin 削除・335 → 608 URL・Preview で全 URL 200 かつ canonical 一致）・予想 JSON を SSR Function へ明示同梱（旧 sitemap の依存トレースで偶然同梱されていた）・
  netlify.toml に prerender ページの rewrite（200）・データの無い日付は 404・タイトル修正。`test:seo` を build に組込み。
- **実装（PR B・登録導線）**: `html { scroll-padding-top: 6rem }`、帯の無料会員導線を `/register#registerForm` に。文言・価格・特典は不変。
- **不変**: 的中率・回収率・実績表示・価格・商品・会員権利。`trackRecordFreeze` の固定ファイルは未変更（guard green）。
- **他サイト送客**: 他 repo は変更せず、提案（repo・ページ・配置）を正本 §2.3 に記録。評価期間 2026-10-23 〜 2026-11-19（索引は 2026-12-17 にも再評価）。

### 2026-10-21 🔴 再契約しても有料にならない不具合の修正（Stripe webhook）

- **問題**: 契約終了した元会員（過去の ExpirationDate / 有効期限が残る・期限切れ 7 件が該当）が Stripe で再契約すると、webhook は PlanType・Status・AccessEnabled だけを書き、
  過去の期限が残るため `customerSessionTier` が expired → free にしていた。決済は成功するのに有料にならない（#172 のマイページ導線「プランを見る」→ 決済の先で発生）。
- **実装**: `checkout.session.completed` と `customer.subscription.updated(active/trialing)` のときだけ、**過去の**期限を null にする。未来の期限（買い切り 2099-12-31）・値の無い列・
  payment_failed・解約は触らない。価格・会員権利・実績表示は不変。
- **検証**: `stripeWebhook.test.mjs` に 7 件（修正前のコードで 4 件 fail を確認）・`npm run build` green。計測: Stripe `ki_entry=lapsed` の決済後に有料セッションが出ること。

### 2026-10-21 🔴 二重契約・二重課金の防止（Checkout 作成前の確認）

- **問題**: 料金ページの「このプランを申し込む」は契約中の会員にも出て、`stripe-create-checkout` は既存の Stripe 契約を確認していなかった。押すと 2 本目の subscription が作れた（二重課金）。
- **実装**: Checkout 作成前に同じ email の Stripe 顧客の subscription を読み（読み取りのみ・`stripe-subscription.js` と同じ API）、active / trialing / past_due があれば 409 `already_subscribed`。
  確認できなければ作らない（502・fail-closed）。料金ページは 409 で「すでにご契約中です。…マイページの『お支払い管理』から」を表示。終了した契約（canceled / unpaid / incomplete_expired）だけなら再契約できる。
  価格・会員権利・実績表示は不変。
- **検証**: `stripeCheckout.test.mjs` に 7 件・`npm run build` green。計測: 409 の件数（`ki_checkout_error`）。

### 2026-10-20 Checkout の申込元を metadata `ki_entry` で分類（正本: `docs/measurements/CHECKOUT_ATTRIBUTION_2026_10.md`）

- **問題**: 購入が新規・無料会員・元会員（期限切れ / 退会）のどこから来たかを Stripe 側で集計できなかった（GA4 は読めない）。
- **実装**: `checkoutEntry.js`（new|free|pending|lapsed|withdrawn の固定値・分類できなければ付けない）。`stripe-create-checkout` が
  セッションの email で顧客を 1 件読み（読み取りのみ・失敗しても Checkout は止めない）、session / subscription の metadata に足す。PII なし。
- **検証**: `checkoutEntry.test.mjs`・`stripeCheckout.test.mjs`（実ハンドラ）・`npm run build` green。

### 2026-10-20 マイページで契約終了を示す（正本: `docs/measurements/CONTRACT_ENDED_VISIBILITY_2026_10.md`）

- **問題**: 期限切れの元会員 7 件（Status active のまま）・inactive 5 件に、マイページが無料会員と同じ表示で契約終了も終了日も示していなかった。
- **実装**: `contractState.js`（純関数・active は `customerSessionTier` を呼ぶだけ）・`contractFields.js`（本人 1 件の読み取りのみ・失敗は非表示）。
  `/mypage` のお支払い欄に「ご契約期間はYYYY年M月D日に終了しました。」。導線は既存の /pricing 1 つ。権限・価格・実績表示は不変。
- **検証**: `contractState.test.mjs`（`test:billing`）・`npm run build` green。評価期間 2026-10-21 〜 2026-11-17。

### 2026-10-20 無料登録の確認メール送信後の案内（正本: `docs/measurements/SIGNUP_COMPLETION_2026_10.md`）

- **問題**: 顧客 186 件中 34 件が pending（10 月登録の約 4 割）。送信後は 1 行の完了表示だけで、送信先・迷惑メール・期限・再送の手段が無かった。
- **実装**: `/register` 送信後に案内パネル（伏せた送信先・件名・迷惑メール・期限 15 分・`/login` と同じメールアプリ内ブラウザの注意・本人が押す再送〔既存 send-magic-link・60 秒の待ち〕）。
  確認リンクに固定の `&src=signup`、GA4 `ki_login_verify_result.source`（signup|login）・`ki_signup_resend_result` を追加（PII なし）。
  価格・会員権利・有効期限・実績表示は不変（frozen guard green）。新しいメールの種類・自動送信なし。
- **検証**: `signupGuidance.test.mjs`・`returnTo.handlers.test.mjs`（実ハンドラ）・`npm run build` green。評価期間 2026-10-21 〜 2026-11-17。

### 2026-10-19 ログイン後に元のページへ戻す（正本: `docs/measurements/LOGIN_RETURN_TO_2026_10.md`・registry e52a3c07）

- **問題**: ログイン後は常に `/mypage`。セッション切れの有料会員が `/prediction/*` からログインしても予想ページへ戻れなかった。
- **実装**: `src/lib/auth/returnTo.js`（許可リストの相対パスだけ・open redirect 拒否）。帯のログインリンク → `/login?next=`（無ければ同一オリジンの referrer）
  → send-magic-link（`intentQuery || returnToQuery`）→ `/auth/verify` → verify-magic-link（`resumePathFor(intent, next || '/mypage')`・購入意図が優先）。
  GA4 `return_to`（分類名のみ）。tier・価格・会員権利・実績表示は不変（frozen ファイル未変更）。
- **検証**: `returnTo.test.mjs`・`returnTo.handlers.test.mjs`（実ハンドラ）・`npm run build` green。評価期間 2026-10-20 〜 2026-11-16。

### 2026-10-19 銀行振込申込フォームで既存顧客を書き換えない（registry 65c799ef・security）

- **欠陥**: `bank-transfer-application.js` は本人確認をしないのに、email が既存顧客と一致すると Name / Plan / PlanType / Status を pending へ上書きしていた。
  有料の閲覧権は Status ∈ {active, payment_failed}（#162）なので、有料会員のアドレスを知っていれば誰でも無料へ落とせた（pending → active の Automation 誤作動の恐れも）。
- **修正**: メール送信前に照会（読み取りのみ）。**既存顧客は Customers を一切更新しない**。管理者メールに「既存顧客・レコード未変更・入金と本人確認後に手動更新」を明記。
  照会失敗・応答の形が不正なら書き込まない（fail-closed）。マーケティング連絡先の氏名は新規と確認できたときだけ書く。新規は従来どおり Status=pending / AccessEnabled=false で作成。
  応答・申請者向けメールは既存 / 新規で同一（アカウント列挙なし）。価格・プラン・会員権利・顧客向け文言は不変。
- 🟡 **運用**: 無料登録済みの人が銀行振込で申し込んだ場合も自動では pro / pending にならない。入金確認時に運営が Airtable で PlanType / Status を設定する（従来も入金確認は手動）。
- **検証**: `test:bank-transfer-application`（実ハンドラ・fetch 差し替え 18 件。旧コードでは 11 件失敗）を `npm run build` に組込み。

### 2026-10-19 的中率・回収率・実績表示の固定（MK 最終決定・正本: `docs/decisions.md` 2026-10-19）

- **決定**: 的中率・回収率・実績表示は現行のまま（数値・撤去・再計算・表示方法・配置の変更なし）。#149 / #150 / #151 / #158 は保留（close しない）。
  売上改善は導線・価格 / 購入 / ログインの経路・継続 / 解約・スマホ UI・GA4 の PII 修正・計測で行う。AI は MK の明示指示なしに商品仕様・実績表示・価格・会員権利を変えない。
- **実装**: `CLAUDE.md` 冒頭に保護仕様を追加。`astro-site/src/lib/stats/trackRecordFreeze.guard.test.mjs` ＋ `trackRecordFreeze.manifest.json`
  （表示 30・計算 8 の計 38 ファイル。実績専用ファイルは全体、混在ファイルは実績の語を含む行と前後 2 行の sha256）を `test:track-record-freeze` として `npm run build` に組込み。
  顧客向けの出力は不変。
- 🔴 **影響**: 保護対象を変える open PR（#148 KI_EXACTA 表示準備・#149 / #150 / #151）は、MK が明示指示して manifest を更新しない限りこの guard で build が落ちる。

### 2026-10-19 ログインの行き止まり解消（正本: `docs/measurements/LOGIN_RECOVERY_2026_10.md`）

- **監査**: 本番を実ブラウザ（375 / 1280px・解析通信は遮断・関数応答は差し替え）で通した。
  確認リンクの期限切れ（pending）・契約終了 / 退会（inactive）・決済失敗（payment_failed）の人が `send-magic-link` の 403
  「アカウントが無効です」でログインできず、退会者は再契約もできなかった（`start-purchase` → 502）。同じリンクの 2 回目はログイン済みでも失敗表示。
- **実装**: ログイン可能な Status を active / pending / inactive / payment_failed に（`loginEligibility.js`・他は 403 のまま）。
  認証時は本人確認の完了だけを書き、契約終了・決済失敗の記録は保持。確認リンクから `&email=` を外した（token の乱数化は #161）。
  `/auth/verify` は失敗時に get-session でログイン済みなら先へ進め、未ログインなら理由と「新しいログインリンクを受け取る」を出す。GA4 `ki_verify_fallback` を追加。
- **検証**: `test:login-eligibility` 14 件（verify-magic-link 実ハンドラ）・`verifyRecovery` 5 件・`magicLinkBase` 21 件・funnelEvents 14 件、`npm run build` green。localhost Playwright 38 項目。
- **ログイン可否と有料権限の分離（MK 2026-10-19 指示）**: 発行 tier が Status を見ておらず、inactive・PlanType=premium 残存（退会記録なし）や
  銀行振込の入金確認前（pending・premium）がログインで premium になる漏れを検出・修正。`paidEntitlement.js` の `customerSessionTier`
  （PlanType 有料 ∧ Status ∈ {active, payment_failed} ∧ 有効期限が無い or 未来、読めない値は free）を verify-magic-link / refresh-session で共通化。
  pending・有料 PlanType は認証で active にしない。`paidEntitlement.test.mjs` 33 件（216 組 × ログイン / refresh / ゲート）。正本 §2.1。
- **評価期間**: 2026-10-20 〜 2026-11-16。
- **範囲外（KAO registry）**: 無料予想ページの HTML 1.4MB / 3.5MB、ゲスト帯にログイン導線なし、`/login` の未登録案内が料金ページ、robots.txt の旧ホスト。
  `/free-prediction/nankan` の 375px 横スクロールは 2026-10-19 に再現せず。

### 2026-10-07 本番 build が断続的に落ちる（`test:refresh-session` の flake）— 原因確定・修正

- **事象**: 2026-10-06 15:06 UTC（`0545d441`・docs のみ）と 2026-10-07 12:17 UTC（`105e5f50`・horseStats 自動取込）の
  production deploy が `Build script returned non-zero exit code: 2` で失敗。前後の deploy は ready で、本番は直前の版のまま稼働（停止なし）。
- **原因（deploy log で確定）**: build チェーン内の `test:refresh-session` が
  `uncaughtException: Unable to deserialize cloned data due to invalid or unsupported version.`（2 回とも同一）。
  `node --test` は test ファイルを子プロセスで動かし、結果を stdout 上の直列化データで親へ返す。
  実ハンドラ `refresh-session.js` の `console.log` が同じ stdout に混ざり、Node 20（Netlify の `NODE_VERSION`）では
  境界の取り方次第で親が逆シリアライズに失敗する。コードや data の問題ではない。
- **再現（Node 20.20.2・8 並列）**: 元の script 24/300 失敗。`--test` を外した直接実行 0/600 失敗。
  意図的に assert を落とすと直接実行でも exit 1（build ゲートは維持）。Node 24 では未発生。
- **修正**: `test:refresh-session` から `--test` を外し、`test:stripe` と同じ直接実行にそろえた（`astro-site/package.json` 1 行）。
  build チェーンの他の `test:*` は Node 20・80 回並列実行で失敗 0（`--test` を使う他ファイルは stdout へ出力しない）。
- 🔴 **再発防止の目安**: 実ハンドラを動かしてログを出す test を build に足すときは `--test` を付けず直接実行にする。

### 2026-10-07 退会（即時のみ）の本番反映と Stripe 側の設定

- **本番反映**: PR #152 を 2026-10-06 14:41 UTC に squash merge。`post-deploy-billing-smoke` が 14:43 に新版を検出し 10 項目すべて PASS
  （resume=400 / withdraw 未ログイン 401 / portal 401 / mypage・トップ・pricing・terms の文言）。
- **既存の予約停止契約（Stripe ダッシュボード・live・read-only）**: 有効 **7 件中 4 件が解約予約中**（終了日 10/15・10/19・10/27・10/28）。
  10-06 監査の 8 件 / 5 件から 1 件が期間末で終了済み。🔴 いずれも変更していない（終了日まで利用可）。
- **アカウント既定のポータル構成**: 「キャンセル（期間末）」が ON だったため **OFF に変更・保存**（再読み込みで確認）。
  請求書・顧客情報・決済手段の設定は触っていない。ノーコードのログインリンクは無効のまま。顧客向け Billing メール設定も未変更。
  KI 管理の構成（`ki_portal=no-cancel-v1`）は、本番で最初にお支払い管理ページが開かれたときに関数が作る。
- **運用スクリプト**: ローカルの `netlify dev:exec --context production` では STRIPE_SECRET_KEY が Stripe に拒否された（StripeAuthenticationError）。
  実行例に `--` が抜けていた誤りも修正（`netlify dev:exec --context production -- node …`）。今後の確認は Stripe ダッシュボードで行う。
- **未確認**: 本番での実際の退会操作（実顧客の契約を終了させることになるため行っていない）。次に実際の退会が起きたとき、
  webhook 200・Airtable free・退会記録を Stripe / Netlify のログで確認する。

### 2026-10-19 ログイン画面と予想ページの帯の案内（正本: `docs/measurements/LOGIN_GUIDANCE_2026_10.md`）

- **問題**: `/login` の未登録案内が「料金プランからご登録ください」（無料登録ではなく有料へ）。ゲストの帯にログイン導線が無く、セッション切れの有料会員は無料版で「無料会員に登録」しか見えない。送信後にアプリ内ブラウザ・15 分の説明が無い。
- **実装**: 404 → 無料会員登録の案内とリンク、画面下も `/register`。送信成功時にブラウザの補足。帯はゲストだけ「登録済みの方はログイン」（主要 CTA は 1 つのまま）。GA4 `ki_login_link_result`。
- **検証**: `loginGuidance.test.mjs` 5 件ほか、`npm run build` green。localhost Playwright 375 / 1280px 26 項目。評価 2026-10-20 〜 11-16。

### 2026-10-19 Airtable 式インジェクション対策（KAO registry 5a5dd591）

- **事象**: `verify-magic-link` が URL の token を `{Token} = "<token>"` へ検証・エスケープなしで埋め込んでいた（顧客検索の
  `{Email} = "<保存済み Email>"` も同様）。`"` を含む値で文字列リテラルを閉じ、`TRUE()` / `OR(...)` 等を足せる。
- **注入点（全件）**: 未エスケープ = `verify-magic-link`（Token・Email）/ `send-magic-link`（Email）/ `register-free`（Email）/
  `bank-transfer-application`（Email。一致した既存顧客を更新する経路）/ `get-broadcast`・`send-test`・`send-broadcast`（broadcast_id・email）。
  `"` だけエスケープ（`\"` で破れる）= `refresh-session` / `start-purchase` / `stripe-webhook` / `src/lib/membership/airtableStore.js`。
  `paypal-webhook.js.disabled` は未デプロイのため対象外（有効化するなら同じ helper を使う）。
- **修正**: 共通 helper `src/lib/airtable/formula.js`（`escapeFormulaString` = `\` → `"` の順でエスケープ・`isValidEmail` = WHATWG
  type="email" 相当＋ドメインに `.`＋254 文字上限）を全箇所で使う。token は `src/lib/auth/magicLinkToken.js` で発行側の 2 形式
  （send-magic-link の uuid v4 / register-free の小文字英数字 1〜26 文字）だけ通し、それ以外は Airtable へ問い合わせず 400。
  email を受け取る 4 関数は形式外を問い合わせ前に 400。`send-magic-link` が token 値をログへ出していたのも `[redacted]` にした。
  正規 token の挙動（1 回限り・15 分）は不変。
- **test**: `npm run test:airtable-formula`（build に組込み）— helper・形式検証・未エスケープ埋め込みの静的ガード（31）と、
  実ハンドラの回帰（58: 注入 payload で 400＋問い合わせ 0・正規 token の 200/使用済み 403/期限切れ 403・発行 token が検証を通る）。
  旧コードに戻すと 23 件失敗することを確認。`npm run build` green。
- **範囲外（別 task・未修正）**: (1) newsletter 管理 API（`create-broadcast` / `send-broadcast` / `send-test`）の管理者判定が
  リクエスト本文の自己申告 email だけ・`get-broadcast` は認証なし (2) `register-free` の token が `Math.random`（非 CSPRNG）
  (3) `bank-transfer-application` は本人確認なしで既存顧客の Status を pending に上書きできる。

### 2026-10-19 購入ファネル計測と GA4 の URL 浄化（正本: `docs/measurements/FUNNEL_2026_10.md`）

- **診断**: 2026-09 売上 ¥31,840（目標の 3.2%・Stripe 8 件）。実測できる最大の落ち込みは継続（8 件中 6 件が解約操作・RETENTION §1）で、
  主因の仮説は事業判断（PR #150 / #151 が MK 確認待ち）。決済より上流（料金ページ到達・申し込み・メール確認・Checkout）は **GA4 イベントが 0 で 1 段も数えられない**。
  🔴 さらに `/auth/verify?token=…&email=…` の page_view が **email と token を GA4 の page_location / page_referrer へ送っていた**。
- **実装**: GA4 初期化で page_location / page_referrer を許可リスト（utm_* / 広告 ID / ref / checkout / resume）で浄化してから
  `set` → `config`。ファネルイベント 11 種（`ki_pricing_link_click` 〜 `ki_checkout_synced`）を PII なしで追加。表示・導線・価格は不変。
- **検証**: `funnelEvents.test.mjs` 14 件（`test:billing` → `npm run build`）、`npm run build` green。
  Playwright（localhost・関数と GA 通信は差し替え）1280 / 375px で 22 項目 PASS（verify の URL 浄化・購入導線の発火順・登録結果・料金リンク）。
- **評価期間**: 2026-10-20 〜 2026-11-16（28 日）。段ごとの通過率で次の 1 変更を選ぶ。
- **未実施（理由）**: GA4 / Search Console の API 読み取り（KI プロパティへの権限が無い）・過去データの削除リクエスト（GA4 管理画面）・
  確認メールのリンクから `&email=` を外す（認証経路の変更として別 task）。KAO の unmet に登録。

### 2026-10-19 robots.txt の Sitemap を本番ドメインへ（正本: `docs/measurements/ROBOTS_SITEMAP_2026_10.md`）

- 旧ホスト（`*.netlify.app`）を指していた `Sitemap:` を `https://keiba-intelligence.jp/sitemap.xml` へ。guard test を `siteOrigin.test.mjs` に追加。KAO registry `f032ad08`。

### 2026-10-19 メルマガ配信 API の管理者認証（registry e1f0c2ce）と register-free token の乱数（registry 7a7522ac）

- **欠陥（origin/main で確認・実リクエストは送っていない）**: `create-broadcast` / `send-broadcast` / `send-test` は
  body のメールアドレスが `ADMIN_EMAILS` に含まれるかだけで管理者を判定していた。さらに本番には `ADMIN_EMAILS` が
  **未設定**（Netlify env 名で確認）で、`''.split(',')` = `['']` のため **`user_email: ""` で誰でも有料会員への一斉配信を起動できた**。
  `get-broadcast` / `get-broadcasts` は認証なし・CORS `*` で、配信本文と作成者アドレスを誰でも読めた。
- **実装**: `src/lib/auth/adminAuth.js`（純関数）。管理者の証明は env `KI_ADMIN_API_KEY` と `X-KI-Admin-Key` ヘッダーの
  timing-safe 照合（SHA-256 にそろえて比較）だけ。body / クエリ / メールアドレスは証明に使わない。未設定・32 文字未満は常に 403。
  CORS は本番 / www と同一ホストの origin だけ（`*` を返さない）。許可外 Origin は鍵があっても 403。
  5 関数（`get-broadcasts` を含む）すべてで、body を読む前・Airtable / SendGrid に触れる前に止める。
  `send-test` の宛先は `ADMIN_EMAILS` ∪ `ADMIN_EMAIL` に制限（認証ではなく宛先制限・空文字は含めない）。
  管理画面（`/admin/newsletter`）は `adminKeyClient.js` で鍵を一度入力させ、タブの sessionStorage にだけ置いてヘッダーで送る。
  `register-free` の token は `crypto.randomUUID()`（`send-magic-link` と同じ UUID v4。PR #157 の形式検証器と互換）。
- **test**: `npm run test:admin-auth`（`test:auth` から連鎖・`npm run build` に含まれる）。未認証・偽装 body・空文字・違う鍵・
  env 未設定・body に鍵・プレビュー・許可外 Origin で 403 かつ送信 / 書き込み 0、認証済みは従来どおり、CORS、get 系の拒否。
- **残り（人の操作）**: Netlify に `KI_ADMIN_API_KEY`（32 文字以上のランダム値・Functions scope・production）を設定するまで、
  配信 API は常に 403（fail-closed）。設定値は管理画面で入力する。
- **既存の不具合（本件と無関係・未修正）**: 管理画面の作成・送信フォームは `stage` を送らないため、`create-broadcast` /
  `send-broadcast` は 400 を返す（本件以前から）。段階値の入力 UI は運用判断が要るため別 task。

### 2026-10-06 退会は即時のみ（MK 確定。正本: `docs/WITHDRAWAL_2026_10.md`）

- **仕様**: 期間末解約・予約停止・予約取り消し・ポータル解約を廃止。マイページ「アカウント管理」→「退会する」→ 確認画面 →
  「退会を確定する」で Stripe 契約を即時終了し、残り期間があっても有料権限を **全端末で即時停止**。返金・日割りなし。
  確認画面に MK 指定文言「退会すると、現在の利用期限を待たずにすぐ利用できなくなります。残り期間の利用を希望する場合は、
  退会手続きを行わずそのままご利用ください。」。既存の予約停止契約は変更しない。退会完了メールは新設しない。
- **実装**: `stripe-subscription`（status / withdraw。resume は 400）・退会記録（Blobs `ki-entitlement-revocations`、
  有料ページ / ナビ / get-session / gemini / magic-link / refresh-session に適用）・webhook で記録を反映済みに・
  ポータルは KI 管理の解約不可構成でのみ開く・pricing / terms（最終更新 2026-10-06）/ tokushoho の文言・
  smoke workflow（新版判定を resume=400 に）・運用スクリプト `scripts/stripeWithdrawalAudit.mjs`（既定 read-only）。
- **検証**: `npm run build` green（stripe 63+21+69+6・refresh-session 12・audit 3 ほか全 suite）。
  localhost ブラウザ（Playwright・Stripe 関数のみ差し替え）desktop/375px: 2 段階・指定文言・戻るで送信なし・二重クリック 1 回・
  完了表示・free 表示・`/prediction/nankan` 直打ち → 無料版へ。
- **未実施（理由）**:
  - Stripe Test Mode 実 API での E2E: Test の鍵がローカルに無く、本番 env からの鍵取得は harness が拒否（credential materialization）。
    Stripe の振る舞いはモックで固定。UAT（`uat--…`）は `uat` branch への反映と UAT ログイン合言葉が要る。
  - 本番の予約停止件数の再確認・アカウント既定ポータル構成の解約無効化: 同じ理由で未実施。
    → **2026-10-07 に Stripe ダッシュボードで実施済み**（下記）。ローカルの `netlify dev:exec` 経由は鍵が Stripe に拒否されて使えなかった。
- **Open**: (1) 再契約直後に旧契約の deleted が遅れて届くと Airtable を free に戻しうる（既存挙動。本件で悪化はしない）
  (2) `/free-prediction/nankan` が 375px で横スクロール（427px。本件と無関係・既存）
  (3) terms 第4条・tokushoho の「お支払いは銀行振込」表記が Stripe 月額と不一致（既存・事業文言）。
- **現在地**: PR #152（branch `feat/immediate-withdrawal`）mergeable・Deploy Preview で関数（resume=400 / withdraw 未ログイン 401）と
  pricing / terms / tokushoho の文言を確認済み。billing 変更のため merge は owner（KAO mediumHandoff 対象外）。
  merge 後は `post-deploy-billing-smoke.yml` が本番を自動確認する。
- **merge 後の残り（順序厳守）**: 本番反映を確認してから、アカウント既定ポータル構成の解約を無効化する
  （先に無効化すると、新しい退会導線が本番に出る前に解約手段が無くなる）。

### 2026-10-06 解約監査とマイページ継続導線（正本: `docs/RETENTION_2026_10.md`）

- **監査**: 有効 8 件中 5 件が解約予約、1 件は予約→自力取り消し。全件カスタマーポータル経由の本人操作で、webhook 200・Airtable 正常。
  期間中の成績は解約者と継続者で差がない。
- **主因の仮説**: 公開回収率（5 点基準・234%）と、会員パネルの実点数（約 16 点・全点購入なら約 79%）の乖離。
  `/pricing` FAQ「5点固定」。🔴 文言・集計方針は事業判断のため未変更（RETENTION §4）。
- **実装**: `stripe-subscription`（status / resume）＋マイページの解約予約表示・1 クリック取り消し・次回支払日・GA4 計測。
  解約導線と「いつでも解約」は不変。値引きなし。
- **検証**: `stripeSubscription.test.mjs` 19 件、`npm run build` green、Stripe サンドボックスで `cancel_at=""` の予約解除を実測（テスト顧客削除済み）、localhost ブラウザ確認。
- **Open**: 公開成績の投資基準（RETENTION §4-1）/ セッション 7 日の再ログイン負担 / 評価期間 2026-11-30 まで。
- **現在地**: PR #146（branch `feat/mypage-retention-2026-10-06`）CI green・mergeable。billing 変更のため owner の merge 待ち
  （KAO mediumHandoff は billing を対象外とする）。merge 後は `post-deploy-billing-smoke.yml` が本番を自動確認する。

### 2026-09-30 JRA 予想の会場公開は racebook を必須条件にする（MK 決定）

- **事象**: 2026-09-21 中山が開催中止（9/22 へ順延）となり racebook は保存されなかったが、`importPredictionJra.js` の
  優先順位2（computer）だけで会場が成立し、中止の中山 12R が会員向けに公開された（keiba-data-shared-admin progress 2026-09-20）。
- **MK 決定**: racebook を会場公開の必須条件とする。racebook が無い・整合しない（中身 date 不一致・レース 0）会場は**その会場だけ公開しない**。
  警告付きで出す方式にはしない。健全な他会場は継続して公開する（異常の範囲を会場単位に限定する）。
- **実装**: `gateVenuesByRacebook` / `fetchRacebookVenueIndex`。取得元（統合ファイル・computer・racebook）に関係なく適用し、
  除外会場と理由を `[VENUE-GATE]` でログに残す。整合する会場が 0 ならその日は公開しない。日ファイルは毎回丸ごと書き直すため、除外会場は再実行で消える。
- **test**: `importPredictionJra.test.mjs` 17〜21（9/21 再現・全会場除外・date 不一致・統合ファイル経路・理由表）。
- ⚠️ 既存の失敗（本件と無関係・origin/main でも再現）: test 16 `fetchJraResultDay: 429 → retry → 200`。別 task。

### 2026-10-06 買い目画面・成績ページから購入点数の表示を撤去（MK 決定）

- **監査**（点数を出していた箇所）: 買い目パネルの見出し「推奨 N点 / ¥金額」（`RaceEntryTable.astro`）、
  結果ページ回収率カードの「N点/R」、アーカイブ月ページの「購入点数 N点」。メール・配信文には無し（ログ出力のみ）。
- **修正**: 上記 3 種を撤去。買い目パネルは「馬単 買い目」＋組み合わせ＋軸の内訳だけにした。`bettingPlan.points/amountYen` は内部値として残す。
- **test**: `bettingPlan.test.mjs`（パネルに点数・購入額・「推奨」を出さない／成績ページに購入点数を出さない）、
  `entitlementRoutes.test.mjs` の配色ガードを更新。`npm run build` green。localhost で premium の買い目パネルを目視。
- **追加（MK 決定・購入点数は顧客向け画面で非表示）**: `/pricing` FAQ「買い目は何点ですか？（5点固定）」を撤去。
  回収率の算出根拠（FAQ「払戻 ÷ 投資 × 100」・結果ページの投資額）は残す（テストで固定）。
- **残置（別項目・事業判断）**: 成績ページ・FAQ・規約の「表示点数と集計上の基準点数」注記と公開回収率の整合。

### 2026-09-02 購入導線の ReferenceError 修正（`3de357a7`）

- **症状**: 未ログインで「このプランを申し込む」を押すと、メール確認フォームが出ず
  「現在お申し込みを受け付けられません。しばらくしてからお試しください。」だけが表示された。
- **原因**: `openPurchaseAuth` / `submitPurchaseAuth` / `resumeCheckout` を
  `DOMContentLoaded` コールバックの内側に定義したため、外側スコープの `startCheckout` から参照できず、
  401 分岐で ReferenceError → `startCheckout` 自身の catch が汎用エラーを表示していた。
  エンドポイント側は正常（`stripe-create-checkout` は cookie 無しで 401 `login_required`）。
- **修正**: 購入導線の関数を `startCheckout` と同じ外側スコープへ移動。
  `DOMContentLoaded` 内はフォーム束縛と `resumeCheckout()` 呼び出しのみ。
- **再発防止**: `purchaseIntent.test.mjs` に「4関数すべてが `DOMContentLoaded` より前に定義されている」ことを固定（billing 48→49件）。
- **検証**: branch deploy で実クリック確認済み。CTA 押下 → 汎用エラーなし →
  `#pr-purchase-auth` が `hidden=false` になりフォームが表示され、入力欄にフォーカスが入る。
- **未実施**: Test Mode の新規購入本体（確認メール送信以降）はユーザー操作待ちで停止。


### 2026-09-02 購入導線: 502 send_failed の修正と CTA の 2 色化（`3d4e9317`）

- **症状**: 「確認メールを送れませんでした」が必ず出る（`start-purchase` が 502 `send_failed`）。
- **原因**: `start-purchase` が `send-magic-link.js` / `register-free.js` を **プロセス内で取り込んでいた**。
  両ファイルは `exports.handler` 形式だが、`package.json` が `"type": "module"` のため
  esbuild は ESM として扱い、バンドル後は `exports` がバンドル側の変数へ化けて
  `handler` が `undefined` になる（ローカルで同条件のバンドルを作り再現・確認）。
  この 2 ファイルは本番のログイン・登録経路そのものなので、本作業では書き換えない。
- **修正**: **同一デプロイへの HTTP 委譲**へ変更。委譲先は Netlify がビルド時に注入する
  `DEPLOY_PRIME_URL` / `URL` を優先し、無い場合だけ許可ホストのリクエスト origin へ落とす
  （Host ヘッダーだけを信じると、ブランチデプロイの申し込みで本番のマジックリンクが送られる）。
- **あわせて修正**: `send-magic-link` は `Status !== 'active'` を 403 で止めるため、
  登録済みで未認証（`pending`）の人が購入導線で行き止まりになり、やり直しもできなかった。
  未登録または `pending` は `register-free` を通す（本人が `/register` で同じアドレスを
  入力したときと同じ経路。重複レコードも作らない）。
  `inactive` / `payment_failed` の扱いは変更していない。
- **UI**: 申し込み CTA と確認メール送信ボタンを `--grad-action`（桃→橙の 2 色）へ。
  CTA 直下に「① メール確認 → ② お支払い → ③ すぐに利用開始」、押した CTA に
  `is-open` / `aria-expanded`、確認フォームに `STEP 1 / 3` バッジ・接続矢印・出現アニメーション。
- **再発防止**: `purchaseIntent.test.mjs` に、プロセス内委譲へ戻っていないこと /
  `DEPLOY_PRIME_URL` を優先すること / `pending` を `register-free` へ通すこと /
  購入 CTA が `--grad-action` で単色でないこと、を固定（billing 49→53 件）。
- **検証**: branch deploy で `invalid_email` 400 / `invalid_plan` 400 / GET 405 /
  Checkout は cookie 無しで 401。CTA の背景が
  `linear-gradient(135deg, rgb(236,72,153), rgb(249,115,22))` であることを実ページで確認。
- **未実施**: 実際の確認メール送信以降（Test Mode 購入本体）はユーザー操作待ちで停止。


### 2026-09-02 認証後に購入へ戻れない（`1cbaa561`）

- **症状**: 確認メールのリンクを開くと `/free-prediction/` に着き、購入へ戻らない。
- **サーバー側は実デプロイで各段を確認し、いずれも正常だった**:
  `start-purchase` の委譲 body に `intent` が入る / `register-free` が
  `...&intent=premium` のリンクを作る（いずれもバンドル再現で確認）/
  `/auth/verify` が `verify-magic-link?token=...&intent=premium` を発行する（実デプロイで確認）/
  `resumePathFor` が `/pricing?resume=premium` を返す
  （`normalizeIntent('premium')` が deploy 上で有効なことは `start-purchase` の 200 応答で確認）。
- **未検証だった唯一の区間**: 「メールで配送されたリンクの実物」。
  テスト会員の write を行わない条件では、この区間を自分で通せなかった。
- **対応**: クエリの生存に依存しない経路を追加。確認メールを送った時点で
  プラン id だけを `localStorage` に控え（TTL 15 分）、`/auth/verify` は
  URL の `intent` を最優先し、無ければ控えを使う（使用後に削除）。
  控えは読み出し時も `normalizeIntent` を通す。**認可には一切使わない**。
- **検証**: 実デプロイで、URL に `intent` を付けずに `/auth/verify?token=...` を開くと
  `verify-magic-link?token=...&intent=premium` が発行されることを確認。
- **診断**: `verify-magic-link` に「intent を受け取ったか / 有効だったか」だけを出力（値は出さない）。
- **Open Question**: 配送されたリンクから `intent` が落ちた原因は未特定
  （SendGrid のクリック追跡による書き換えの可能性）。次回の発生時は上記ログで切り分ける。


### 2026-09-02 委譲先が本番デプロイになっていた（`08c16203`）— 原因確定

- **決め手**: 届いたメールのリンクが
  `https://keiba-intelligence.jp/auth/verify?token=<uuid>` だった。
  ホストが本番 ／ `&intent=` が無い ／ token が UUID（＝ `send-magic-link`）。
  つまり **本番の関数がメールを作っていた**（本番 = `main` には購入意図の持ち越しが無い）。
- **原因**: `start-purchase` の `selfOrigin` が `DEPLOY_PRIME_URL` → `URL` の順で見ていた。
  実行時に `DEPLOY_PRIME_URL` が取れないと `URL`（＝サイト代表 URL ＝ 本番）に落ち、
  ブランチデプロイの申し込みが本番の関数へ委譲されていた。
- **修正**: **リクエスト元の origin を最優先**にする。このリクエストを受けているのが
  自分である以上、ブラウザが見ている origin がそのまま自分のデプロイである。
  `DEPLOY_PRIME_URL` / `URL` は origin も Host も取れないときの保険に留める
  （`siteOrigin.js` の許可ホストしか通さない点は不変）。委譲先を `console.log` に出す。
- **再現確認**: `URL=本番` / `DEPLOY_PRIME_URL` 未設定 の条件でバンドルを実行し、
  委譲先がブランチデプロイになることを確認。
- **前項（`1cbaa561`）の localStorage 控えは維持**。クエリが落ちた場合の保険として有効。
- **env 確認（値を出したのは秘密値でない `MAGIC_LINK_BASE_URL` のみ）**:
  branch-deploy にブランチ URL が入っており、本番・Deploy Preview は空。


### 2026-09-02 決済しても無料会員のまま（`e5ca8fb7`）

- **症状**: Test Mode で決済完了 → マイページに遷移したが「現在のプラン: 無料会員」のまま。
- **原因**: `ki_session` は **発行時点の tier を署名して固定**している。
  Stripe の決済が通って Airtable が premium になっても、手元の Cookie は free のままで、
  マイページも予想ページも無料会員として描画される。再ログインするまで直らない。
- **対応**: `netlify/functions/refresh-session.js` を追加し、決済から戻ったマイページで
  Cookie を出し直す。認証の入口にはしない:
  有効な `ki_session` が無ければ 401 ／ email は **セッション由来のみ** ／
  tier は Airtable の `PlanType` / `ExpirationDate` からだけ決める
  （`verify-magic-link` と同じ `planTypeToTier` / `applyExpiry`）／
  **何も書き込まない**（premium を与えるのは Stripe webhook だけ）／
  **セッションの寿命を延ばさない**（残り時間を引き継ぐ）／
  env 不足・レコード無し・署名不可のいずれでも降格させない。
- **画面**: `?checkout=success` のときだけ自動で実行し、反映されたら
  `?checkout` を落として一度だけ読み込み直す（最大 12 秒待つ）。
  決済後にページを離れた場合のために、無料表示のときだけ手動更新リンクを出す。
- **テスト**: `refreshSession.guard.test.mjs` を `test:auth` に追加（117→125 件）。
- **検証**: 実デプロイで、未ログイン POST / GET / 偽 Cookie のいずれも 401・405 で、
  `Set-Cookie` を返さないことを確認。
- **未確認**: 今回の決済で **Stripe webhook が Airtable に premium を書けたか**は未確認
  （ローカルに Airtable / Stripe の資格情報が無く、read でも確認できない）。
  手動更新リンクの応答で切り分けられる。


### 2026-09-02 RewardLedger が付与されない（`invoice` の形が変わっていた）

- **発見**: Test Mode E2E で届いた実ペイロードを検証したところ、
  `periodMonthsFromInvoice` が **null** を返していた。
  → `recordPaidPeriod` が SKIPPED になり、**RewardLedger の行が作られていない**。
  200 を返して `markProcessed` まで進むため、同じイベントの再送では復旧しない。
- **原因**: Stripe の invoice 明細の形が API 版で違う。
  - 旧: `lines.data[0].price.recurring`（そのまま読める）
  - 新: `lines.data[0].pricing.price_details.price`（**id だけ**で `recurring` が無い）
  同様に会員メールも 旧 `invoice.subscription_details.metadata` →
  新 `invoice.parent.subscription_details.metadata` へ移動していた
  （今回は `customer_email` に落ちて拾えていた）。
- **修正**:
  - `priceRefFromInvoice` で両方の形から `recurring` または price id を取り出す
  - id しか無ければ **Stripe から Price を取得**して `recurring` を得る。
    取得に失敗したら **FAILED（再送で復旧）**。`period.start`/`end` の日数から
    月数を推測しない（28〜31 日の揺れがあり四半期払いと区別できない）
  - `emailFromInvoice` で `parent` 配下の metadata も見る
- **テスト**: 実ペイロードの形をそのまま固定した回帰テストを追加（stripe 63→64 件）。
  ガードも `periodMonthsFromRecurring` 側へ付け替え、
  「請求期間の差から月数を推測していない」ことを追加で固定。
- **未解決（要判断）** → 2026-09-03 解消済（下の「2026-09-03 E2E 実施」#9: 新しいテスト購入で `RewardLedger` +1 行・`PeriodMonths=1` を実測）: 既に処理済みの今回の invoice は
  `markProcessed` 済みのため **再送しても復旧しない**。
  Test Mode なので、新しいテスト購入で確認するのが最短
  （processed 記録の削除は禁止のため行わない）。


### 2026-09-02 ブランチデプロイのビルド失敗（secrets scanning）

- **原因**: `stripeWebhook.test.mjs` の回帰テストに **Test Price ID の実値**を書いていた。
  Netlify の secrets scanning が env（`STRIPE_PRICE_PREMIUM`）の値をリポジトリ内に見つけ、
  `Build script returned non-zero exit code: 2` で失敗していた。
  ローカル・clean checkout・Node 20 では再現しない（Netlify のビルドプラグインでのみ走る検査）。
- **修正**: fixture 用の id（`price_FIXTURE_not_a_real_id`）へ置換。
  docs からも実 invoice id を削除。
- **再発防止**: テストファイルに実在の Stripe id（`price_` / `cus_` / `sub_` 等 + 英数 14 文字以上）が
  無いことを固定するガードを追加。
- 🔴 **`SECRETS_SCAN_OMIT_*` で検査を無効化しない**。実値を書かない方を守る。


### 2026-09-02 ログイン状態の表示矛盾（read-only 監査 → 修正）

**監査でみつかった矛盾**

| # | 矛盾 | 原因 | 対応 |
|---|---|---|---|
| 1 | ログイン済みなのにナビが「無料登録／ログイン」のまま | `BaseLayout` の `updateAuthButton` が **`sessionStorage`**（タブ単位の自己申告）を見ていた。正本は署名付き Cookie | サーバー描画＋`get-session`（Cookie が正本）で切替 |
| 2 | ナビに「マイページ」が無い | 上と同じ | ログイン中は「マイページ／ログアウト」を出す |
| 3 | ナビにログアウトが無い（マイページ内だけ） | 導線不足 | ナビにログアウト（`logout` へ POST）を追加 |
| 4 | フッターは「ログイン」と「マイページ」を**常に両方**表示 | 状態を見ていない | 状態で入れ替え |
| 5 | ログイン済みでもフッターの「無料会員登録 →」が出る | 同上 | ログイン中は隠す |
| 6 | ログイン済みで `/login` `/register` を開くとフォームだけ出る | 静的ページで Cookie を読めない | 読み込み後に「すでにログインしています／マイページへ」を出す |
| 7 | **有料会員なのに AI 解説のマスクが解除されない** | `AIRaceComment` の判定が `sessionStorage` の `plan` かつ **`pro` / `pro-plus` / `light`** のままで、現行の **`premium` が漏れていた** | `get-session` の `showBetting` で判定（取得できなければマスク維持＝fail-closed） |

🔴 いずれも **表示だけ**の修正で、認可はサーバー側の entitlement のまま変更していない。

**Open Question（未修正・要判断）**

- 静的ページ（`prerender = true`）の `AIRaceComment` は、マスク対象のテキストを
  **DOM に入れてからぼかしている**（`blur.textContent = hidden`）。
  クライアント判定を Cookie 由来にしても、HTML 自体に本文が含まれる点は変わらない。
  有料本文を静的ページへ出さない設計にするかは別途判断が必要。
- マイページの「KI 会員クラブ」で、契約価格・ランク・継続月数が「準備中」なのに
  リワード残高だけ `0 pt` と出るのは仕様どおり（台帳は読めていて 0 行、
  契約価格は未記録のため不明）。今回の invoice 修正後は 100 pt になる想定。

**テスト**: `navAuth.guard.test.mjs` を `test:auth` へ追加（125→129 件）。


### 2026-09-02 AI 解説の有料本文が未権限へ渡っていた（是正）

- **脆弱性**: `netlify/functions/gemini-race-analysis.js` は認可を一切見ず、
  **全文を誰にでも返していた**。マスクはクライアントの表示処理だけだったため、
  未権限の閲覧者にも有料本文が
  **HTTP 応答（JSON）／ localStorage キャッシュ／ DOM（ぼかし要素の textContent）**
  のすべてに渡っていた。さらに応答へ `public, max-age=86400, s-maxage=86400` を
  付けていたため、**CDN が有料本文を保持しうる**状態だった。
- **是正（サーバー側 fail-closed）**:
  - `src/lib/ai/commentPreview.js` を新設。`splitFreePreview` / `buildAnalysisPayload`。
    **`paid === true` のときだけ全文**。それ以外（undefined / 'true' / 1 等）は無料扱い。
    戻り値は `{ comment, truncated }` のみで、**隠した本文は返さない**。
  - `gemini-race-analysis` が Cookie から `resolveEntitlement` し、
    `showBetting === true` のときだけ全文。例外時は無料扱い。
  - 応答を `Cache-Control: private, no-store` ＋ `Vary: Cookie` に変更。
    CORS は `*` をやめ `resolveSiteOrigin` ＋ `Allow-Credentials`。
  - クライアントは本文を分割しない／隠した本文を DOM へ入れない。
    `credentials: 'include'` で送り、`truncated` のときは案内だけ出す。
    表示キャッシュのキーに権限区分を混ぜる。
  - `sessionStorage` を見てマスクを外すクライアント処理を**廃止**。
- **認可迂回テスト**: `src/lib/ai/commentAuth.test.mjs`（`npm run test:ai-auth`、build にも組込）。
  隠す側にしか出ない語句が応答に 1 つも無いこと／`paid` が true 以外は全部無料扱い／
  戻り値に隠した本文を持たせない／`s-maxage` を付けない／
  クライアントが分割しない・`blur.textContent` を使わない、を固定。


### 2026-09-02 購入導線のメール文面（「無料会員登録ありがとうございます」問題）

- **症状**: 有料の申し込みなのに「無料会員登録ありがとうございます！」が届き、
  受け取った人は **いま何をしているのか** が分からない。
  知りたいのは 1 つだけ ——「このリンクを開けばお支払いに進む」。
- **対応**: `src/lib/billing/purchaseEmailCopy.js` を新設し、
  購入意図の有無で文面を切り替える（`register-free` / `send-magic-link` の両方）。
  - 件名: 【KEIBA Intelligence】お支払い手続きへお進みください
  - 見出し: あと1ステップでお申し込み完了です
  - 本文: ご本人確認のためのメールです。下のボタンを開くと、そのまま**お支払い画面**へ進みます。
  - ボタン: お支払いへ進む
  - 注記: このメールだけでは課金されません。お支払い画面で最終金額をご確認いただけます。
  - 購入手続き中は特典紹介ブロックを出さない
  - `/auth/verify` の成功表示も「確認できました／お支払い画面へ進みます…」に
- 🔴 **金額はメールに書かない**（請求額の正本は Stripe の Price）。
- **あわせて是正**: 無料登録メールに残っていた **廃止済みの訴求**
  「永久アクセス（買い切り¥88,000）」を削除し、有料の説明を現行仕様
  （南関東4場・中央の全レース馬単買い目 / AI指数の数値と AI 結論）へ置き換えた。
  `CLAUDE.md` の「廃止済み（復活させない）」に反していた。
- **テスト**: `purchaseEmailCopy.test.mjs`（`test:billing` 55→61 件）。
  購入導線に「無料会員登録」等を出さない／課金されない旨を必ず書く／
  金額を焼き付けない／買い切り訴求を復活させない、を固定。


### 2026-09-02 ログイン後の遷移先を正本仕様として確定（仕様所有者承認）

- **確定内容**: 通常ログインの成功後は **tier を問わず全会員 `/mypage`**。
  例外は **購入途中のみ**で、`resumePathFor` の固定パス（`/pricing?resume=<plan id>`）を優先する。
- **正本へ固定**:
  - `docs/spec.md` §6-9「ログイン後の遷移先契約」
  - `docs/decisions.md`「2026-09-02 — 通常ログイン後の遷移先を全会員 `/mypage` に統一する」
- **経緯**: 一度は「正本に規定が無い＝未承認の仕様変更」として revert（`7402a937`）したが、
  仕様所有者の承認を受けて再適用し、正本へ記載した。
  変更前の分岐（無料 → `/free-prediction`）は `3cdd0c4e` 由来で、
  **採用理由は履歴にも残っていなかった**（`decisions.md` に明記）。
- **不変**: 認可・セッション・有効期限は変更していない。変わるのは遷移先だけ。
  遷移先を決めるのは従来どおりサーバー（`verify-magic-link`）で、
  クライアントは `redirectTo` に従うだけ（open redirect を作らない）。
- **文言**: 実際の遷移先に一致させる。
  購入途中「メールアドレスを確認しました／このままお支払い画面へ進みます…」、
  通常ログイン「ログインしました／マイページへ移動します…」。
- **テスト**: `navAuth.guard.test.mjs` を仕様へ更新（131→134 件）。
  全会員 `/mypage` であること／購入途中だけが上書きすること／
  クライアントがパスを組み立てないこと／**正本に契約が書かれていること**を固定。


### 2026-09-02 契約項目・RewardLedger が書けなかった原因を確定（422）

- **診断の追加（`8b2cb1da`）**: `errorCodeFrom(status, bodyText)` を入れ、失敗理由を
  `write_failed:<HTTP status>:<Airtable error.type>` の形にした。
  🔴 載せるのは **status と `error.type` だけ**。`error.message` は使わない
  （フィールド名・値を echo することがある）。符号は英数と `_ - .` のみ・60 文字まで。
- **確定（Test Mode のイベントを1件再送）**:
  `{"membership":["reward accrual: unavailable/write_failed:422:INVALID_VALUE_FOR_COLUMN"]}`
  → **403（権限）でも 429（レート制限）でもなく 422**。
- **原因**: `MembershipStartedAt` / `CancelledAt` / `ContractStartedAt` / `OccurredAt` は
  `docs/MEMBERSHIP_DATA_MIGRATION.md` §2.1・§2.2 のとおり **`Date (ISO)`（時刻なし）** で
  作られている。コードが ISO の **日時** を送っていたため拒否されていた。
  **スキーマは仕様どおりで、誤っていたのは送る側**。
- **恒久修正（`4aadb0a8`）**: `toAirtableDate(value)` を追加し、日付だけの列へは
  `YYYY-MM-DD` を送る（`airtableStore` の `OccurredAt` / `ContractStartedAt`、
  `stripe-webhook` の `CancelledAt`、`send-payment-confirmation-auto` の `MembershipStartedAt`）。
  🔴 `typecast: true` は使わない。
  🔴 日付は **Asia/Tokyo** で切る（UTC だと JST 早朝の支払いが前日になり、月境界でずれる）。
- **テスト**: `airtableStore.test.mjs` 182→189 件。
- **付随して判明（Open Question）**: Test Mode の webhook 送信先が **2 つ**ある。
  - `KI Test Webhook` … 実際に処理している方（branch deploy）
  - `KI Stripe Test E2E` … 同じ branch URL だが **今週 11 件すべて 400 `invalid_signature`**。
    署名シークレットが branch-deploy の `STRIPE_WEBHOOK_SECRET` と一致していない。
    同じイベントが二重配信されている。**設定は未変更**（ユーザー判断待ち）。
- **付随（Open Question）**: `npm run build` 中に Node のテストランナーが
  `Unable to deserialize cloned data` で落ちることがある（`stripeWebhook.test.mjs`・
  `--experimental-test-module-mocks` 使用）。再実行で通る。CI でも 1 回発生。

#### 2026-09-02 修正後の確認（deploy 状態 ＋ ローカル test/build）

| 対象 | 結果 |
|---|---|
| branch-deploy `4aadb0a8`（恒久修正） | **ready**（14:24:18 UTC）。**修正コードは branch deploy に載っている** |
| branch-deploy `4aadb0a8` 1 回目 | `error`（14:18:57 UTC・`Build script returned non-zero exit code: 2`）→ 再実行で ready |
| deploy `65e05b0c`（progress のみ） | `error` と表示されるが中身は **`Canceled build due to no content change`**（＝ビルド失敗ではなくスキップ）|
| ローカル `npm run build` | **成功**（`validate:archive` → 全テスト → `astro build` → `prune:function-data` まで完走）|
| テスト | membership **189** / stripe **64** / auth **134** / billing **61** / ai-auth **11** / narrative **90** — **fail 0** |

- 上記 1 回目の branch-deploy 失敗は、直上の Open Question（`Unable to deserialize cloned data`）と
  同じ「再実行で通る」挙動。**この Open Question の発生例が 1 件増えた**（未解決）。
- 🔴 **恒久修正後に「書き込みが成功した」ことはまだ実測していない。**
  確かめるには Test Mode のイベントをもう 1 件再送する必要があり、成功すれば
  **本番 Airtable の `RewardLedger` に行が 1 行入る**（高リスク境界・承認待ち）。
  根拠としては `docs/MEMBERSHIP_DATA_MIGRATION.md` §2.1 / §2.2 の列型が
  `Date (ISO)`（時刻なし）であることと、422 の符号が一致している。

### 2026-09-03 E2E 残件の整理（維持する／別件に分ける）

#### テスト URL を実機確認できる状態に保つ（#1 / #2 / #5 用）

| 項目 | 値 |
|---|---|
| URL | `https://test-stripe-testmode-e2e-2026-09-01--keiba-intelligence.netlify.app` |
| 配信 commit | **`3c1ad41a`**（＝ `main` の先端。branch deploy ready 2026-09-03 09:22:19 UTC）|
| 載っている修正 | URL による無料/有料分離（`/prediction/*` が 302）・重複登録ブロック（`alreadyRegistered`）を実測で確認済み |
| Branch deploys スコープの env | `STRIPE_*` / `MEMBERSHIP_WRITE_ENABLED` / `SESSION_SIGNING_SECRET` / `AIRTABLE_*` / `PREVIEW_PAID_KEY` は**そのまま残してある** |

🔴 **`allowed_branches` は `["main"]` に戻してあるため、これ以降このブランチに push しても
新しい branch deploy は作られない。** 既存の deploy は生き続けるので実機確認はできる。
コードを更新して確認したくなった場合は、`allowed_branches` の一時追加を**都度承認**のうえ行う。

🔴 **#1 / #2 / #5 はこちらでは実行できない。** テスト会員としてのログインが要り、
マジックリンクのメールを受け取れるのは仕様所有者だけであるため。
確認していただく手順:

| # | 手順 | 期待 |
|---|---|---|
| 1 | 上記 URL で**無料会員**としてログイン → 予想ページ | **印が見える / 買い目は見えない** |
| 2 | `/pricing` を開く | ボタンが「このプランを申し込む」（金額 ¥3,980）|
| 5 | 有料会員でログイン → 予想ページ | **買い目・AI指数・AI結論が開く / 印は出ない**（R-8）。🔴 買い目は `/prediction/*` 側で見る（`/free-prediction/*` では tier を問わず出ない）|

#### 🔴 #6 は正本上 `duplicate:true` の実測が必須 — **未完了のまま残す**

`docs/STRIPE_TESTMODE_E2E.md` 実施手順の 6 行目は

| 6 | Stripe で同じイベントを再送 | 応答 **`duplicate:true`**・Airtable が二重更新されない |

であり、**`duplicate:true` は期待値として明記されている**。よって「二重更新されない」だけでは
満たしたことにならない。**未完了として残す。**

##### なぜ観測できないのか（調査結果）

2026-09-03 に**同一 deploy 上で同じイベントを 3 回再送**した（08:43 / 08:44 / 08:46 JST）。
2 回目と 3 回目は**同じ event id** だったが、応答はいずれも `{"received":true}` で
**一度も `duplicate:true` にならなかった**。

`duplicate:true` を返すのは `hasProcessed(event.id)` が真のときだけで、その実体は

```js
const { getStore } = await import('@netlify/blobs');
return getStore('stripe-events');
```

であり、**import か getStore が失敗すると `eventStore()` は null を返し、
`hasProcessed` は常に false・`markProcessed` は無言で何もしない**（どちらも try/catch）。

🔴 **`@netlify/blobs` は `astro-site/package.json` の依存に入っていない**
（`node_modules` には netlify-cli 等の推移的依存として存在するだけ）。
デプロイ後の関数バンドルで解決できていない可能性が高い。

- **データは壊れていない。** 二重反映が起きない根拠は下流の冪等性で、
  実測でも確認済み: `applyPlan` は同じ値を書く / `saveContractPrice` は `ALREADY` で上書きしない /
  `appendEntry` は invoice id の冪等キーで `ALREADY`（台帳は 1 行のままだった）。
- 🔴 ただし**イベント単位の重複防止（`markProcessed`）は効いていない疑いが強い**。
  これは #6 が通らない理由そのものであり、**別課題として立てる**（下記 R-2）。

#### 🔴 #17 は正本から除外しない — **未完了のまま維持**

`invoice.payment_failed` が発火する経路（更新請求の失敗）を再現するには
Stripe Test Clock が要り、**新しい顧客の作成**を伴う。承認範囲外のため未実施のまま。
**「仕様上不要」として正本から落とさない。**

#### E2E 残件（この 4 件が閉じるまで「17 項目すべて」は満たさない）

| # | 状態 | 誰が |
|---|---|---|
| 1 / 2 / 5 | 未実施 | **仕様所有者**（テスト URL で実機確認）|
| 6 | ~~未完了~~ → ✅ **PASS**（2026-09-04・R-2 の `connectLambda` 修正後に `duplicate:true` を実測）| — |
| 17 | ~~未達~~ → ✅ **PASS**（2026-09-05・Test Clock ＋ ¥0 付与ガードの修正後に実測）| — |

🔴 2026-09-05 時点の残件は **#1 / #2 / #5 の 3 件のみ**。

#### E2E とは別に扱うもの（残件に数えない）

| ID | 内容 | 状態 |
|---|---|---|
| **R-1** | Test Mode の後片付け（テストレコード削除 / Branch deploys スコープの env 削除 / webhook 送信先削除）| 未着手。🔴 **#1/#2/#5 の実機確認が終わるまで実施しない**（消すと確認できなくなる）|
| **R-2** | `@netlify/blobs` が依存に無く、`stripe-events` ストアが機能していない疑い | 未着手。#6 の前提 |
| **R-3** | 有料会員が `/free-prediction/*` に来たときの導線（「買い目は予想ページへ」）| 未着手。仕様所有者の判断待ち |

### 2026-09-03 PR #82 を merge ＋ 本番反映（仕様所有者承認）— 🔴 **E2E は未完了のまま**

🔴 **この merge は「Test Mode E2E が完了したから」ではない。**
未完了の項目を残したまま、**仕様所有者の承認によって** merge・本番反映した。
E2E を完了扱いにしてはいけない（未完了項目は下表）。

| 項目 | 値 |
|---|---|
| PR | **#82**（58 commits・Draft 解除のうえ merge）|
| 本番デプロイ | **`48038430` production ready**（2026-09-03 07:58:39 UTC）|
| merge 方式 | 🔴 **merge commit（`48038430`）— これは KI の Git 正本違反**（下記）|

#### 🔴 merge 方式が正本違反だった（2026-09-03・仕様所有者の指摘）

KI の Git 正本は **「承認後 squash merge」**。今回はこれに反して merge commit を使った。

- 誤った根拠: `git log --merges` に大型 PR #80（`da1a8922`）が出たことを前例と見なし、
  さらに「本書が branch の SHA を多数参照しているので残したい」という**自分の都合**を優先した。
- 実際には PR #65〜#68 / #83 / #85 など**通常は squash merge** されている。
- 🔴 **履歴変更・revert は行わない**（本番反映済みのため。仕様所有者の指示）。
- 🔴 **今後は必ず squash merge を使う。** 再発防止として `CLAUDE.md` に明文化した。

#### 本番での実測（read-only）

| 検査 | 結果 |
|---|---|
| guest → `/prediction/nankan` | **302 → `/free-prediction/nankan`** ✅ |
| guest → `/prediction/jra` | **302 → `/free-prediction/jra`** ✅ |
| guest → `/prediction/2026-09-03-ooi` | **302 → `/free-prediction/nankan/2026-09-03-ooi`**（転送先 200）✅ |
| `/free-prediction/{nankan,jra}` | **200** ✅ |
| `/register` / `/pricing` | **200** ✅ |
| 無料ページの中身（guest）| **AI結論 0 件**。「買い目」「◎」の出現は
  **`🔒馬単の買い目` / `印（◎○▲△）は無料会員…` などの説明・CTA・meta のみ**で、
  実データの買い目・印は**描画されていない** ✅ |

#### 本番に載った主な変更

1. Airtable 422 の恒久修正（`Date (ISO)` 列へ日付だけ送る）
2. `RewardLedger` に `PeriodMonths` を保存（年払いのランク過少を解消）
3. 予想ページを URL で無料/有料に分ける
4. 認証済みアドレスの再登録ブロック
5. `node --test` の IPC 起因のビルド不安定を解消
6. 購入導線・ログイン・マイページ・AI解説の是正

🟡 **有料会員が `/free-prediction/*` をブックマークしていると買い目が見えなくなる**
（設計どおり。買い目は `/prediction/*` に一本化された）。

#### 🔴 merge 時点で未完了だったもの（完了扱いにしない）

Test Mode E2E は **17 項目中 ✅12 / 🟡1 / 未実施3 / 🔴1** のままである
（判定の詳細は本書「2026-09-03 Test Mode E2E 17 項目の最終判定」）。

| # | 内容 | 状態 |
|---|---|---|
| 1 | 無料会員でログイン → 印が見える / 買い目は見えない | **未実施**（テスト会員としてのログイン＝メール受信が必要）|
| 2 | `/pricing` のボタン表示 | **未実施**（同上）|
| 5 | 予想ページで買い目が開く / 印は出ない | **未実施**（同上）|
| 6 | 再送で二重更新されない | 🟡 二重更新なしは確認済み。応答の `duplicate:true` は**未観測** |
| 17 | `Status=payment_failed` になる | 🔴 **未達**（Stripe が初回請求失敗では `invoice.payment_failed` を出さない。台帳が増えないことは確認済み）|

正本 `docs/STRIPE_TESTMODE_E2E.md`「Live Mode へ進む前の確認」は
**「17 項目すべてが期待どおり」**を条件としており、**その条件は満たしていない**。
したがって **Live Mode へ進んでよい状態ではない**。

#### 未実施

🔴 Test Mode の後片付け（テストレコード削除 / Branch deploys スコープの env 削除 /
webhook 送信先削除）は**行っていない**。再検証できる状態を残してある。

### 2026-09-03 Deploy Preview のビルド失敗（`9b5b2048`）— ✅ **原因確定・恒久修正**

| 項目 | 値 |
|---|---|
| 失敗した deploy | deploy-preview `9b5b2048`（2026-09-03 05:28:04 UTC ＝ 14:28 JST）|
| メッセージ | `Failed during stage 'building site': Build script returned non-zero exit code: 2` |
| **その後の HEAD** | deploy-preview **`0c10e258` は ready**（07:09 UTC）|

- Netlify の API は**ビルドログ本体を返さない**（`log_access_attributes: null` /
  `summary.status: unavailable`）ため、**根本原因は特定できていない**。
- `exit code 2` は既知の Open Question
  「`npm run build` 中に `Unable to deserialize cloned data` で落ちることがある
  （`stripeWebhook.test.mjs`・`--experimental-test-module-mocks`）」と**同じ符号**で、
  `4aadb0a8` の branch-deploy（09-02 14:18:57 UTC）でも同形で落ち、再実行で通っている。
- 切り分けのため、ローカルで `npm run test:stripe` を **12 回連続実行 → 0 回失敗**。
  **ローカルでは再現しない**（過去 2 回はいずれも Netlify 側）。

- 他の deploy-preview の `error` は
  `Canceled build due to no content change`（docs のみの commit）で、**ビルド失敗ではない**。

#### 原因（仕様所有者が提供した失敗ログで確定）

```
# pass 48 / fail 1
not ok 2 - src/lib/billing/stripeWebhook.test.mjs
  failureType: 'uncaughtException'
  error: 'Unable to deserialize cloned data due to invalid or unsupported version.'
  stack: #proccessRawBuffer (node:internal/test_runner/runner:358:20)
```

- **落ちたのは個々のテストではなく「ファイル」**。48 件すべて pass している。
- `node --test` は**テストファイルを子プロセスで実行し、結果を IPC で受け取る**。
  親側の `#proccessRawBuffer` が受信データを復号する所で例外になっている。
- このファイルは webhook ハンドラの `console.log`（`✅ plan granted` /
  `⚠️ membership store unavailable` / `❌ membership not recorded` …）を**大量に**出す。
  その生の stdout が IPC のメッセージ境界を壊していた。
- 発生歴: `4aadb0a8` の branch-deploy（09-02 14:18:57 UTC）/
  `9b5b2048` の deploy-preview（09-03 05:28:04 UTC）。どちらも再実行で通っていた。

#### 恒久修正

**`--test` を使わず、テストファイルを直接実行する。** 子プロセスも IPC も無くなるので、
`#proccessRawBuffer` という経路自体が消える。

```diff
- "test:stripe": "node --experimental-test-module-mocks --test A.test.mjs B.test.mjs"
+ "test:stripe": "node --experimental-test-module-mocks A.test.mjs && node --experimental-test-module-mocks B.test.mjs"
```

🔴 **ビルドの門番は弱くならない。** 直接実行でも `node:test` が終了コードを立てることを
実測で確認した（わざと失敗するテストで `--test` 経由・直接実行とも `exit=1`）。

- 再混入防止の静的ガードを `stripeWebhook.test.mjs` に追加
  （`test:stripe` が `--test` を含まない／`--experimental-test-module-mocks` は残す／
  2 ファイルが実行対象から外れていない）。
- 検証: `npm run test:stripe` を **15 回連続実行 → 0 回失敗**。
  stripe **64 → 65 件**（ガード 1 件追加）。`npm run build` 成功。

🟡 この対処は `test:stripe` だけに入れた。他の suite は `console` 出力が少なく、
同じ症状は観測されていないため、まとめて変えることはしない。

### 2026-09-03 恒久修正の成功と冪等性を実測（Test Mode 再送・承認済み）

仕様所有者の承認を得て、**今回のテスト会員（`0510apolon+test4@gmail.com`）の該当イベントだけ**を再送した。

#### 先に判明したこと（再送の前）

恒久修正 `4aadb0a8` の branch deploy が ready になった **2026-09-02 14:24 UTC 以降**に、
すでに書き込みが成功していた（前セッションが記録していなかった）。

| 対象 | 値 | 意味 |
|---|---|---|
| `RewardLedger` | 1 行 / `Points=100` / `OccurredAt=2026-09-02` / 作成 `14:43:25 UTC` | **日付のみ＝修正後の形式**。22:42 の配信（500 ERR）ではなく 23:43 JST の 200 OK で入った |
| `ContractPrice*` | `3980` / `jpy` / `price_1UAsLM…` / `ContractStartedAt=2026-09-02` | **日付のみ**。422 は解消済み |

#### 再送（すべて `KI Test Webhook` 宛・イベントは既存のものだけ）

| # | イベント | 実施 | HTTP | 応答 |
|---|---|---|---|---|
| 1 | `checkout.session.completed`（`evt_1UBEQv…`）| 2026-09-03 08:43:19 JST | **200** | `{"received":true}` |
| 2 | `invoice.payment_succeeded`（`evt_1UBEQv…`）| 08:44:27 JST | **200** | `{"received":true}` |
| 3 | `invoice.payment_succeeded`（同上・冪等性確認）| 08:46:45 JST | **200** | `{"received":true}` |

🔴 応答に `membership` の行が**無い**ことが判定条件である。
`membershipResultFromStore` は `applied` / `already` 以外をすべて FAILED とし、
FAILED があれば **500 ＋ `{"error":"membership_not_recorded"}`** を返して processed にしない。
3 回とも 200 かつ `membership` 無し ＝ **書き込み不能は 1 件も起きていない**。

#### Airtable の実測（再送前 / 1・2 の後 / 3 の後）

| 検査 | 再送前 | 1・2 の後 | 3 の後 |
|---|---|---|---|
| `RewardLedger` 行数 | 1 | **1** | **1** |
| 台帳行の `createdTime` | `2026-09-02T14:43:25Z` | 同一 | 同一 |
| `ContractPriceYen` / `Currency` / `PriceId` / `ContractStartedAt` | 3980 / jpy / `price_1UAsLM…` / 2026-09-02 | 同一 | 同一 |
| `Customers` 総数 | 66 | 66 | 66 |
| `PlanType` | free-registered 52 / pro 7 / light 3 / premium 4 | 同一 | 同一 |
| `Status` | active 60 / pending 6 | 同一 | 同一 |
| `AccessEnabled` | true 60 / 空 6 | 同一 | 同一 |
| `MembershipStartedAt` | 7 件 | 7 件 | 7 件 |
| `CancelledAt` | 0 件 | 0 件 | 0 件 |

- **冪等性**: `appendEntry` の冪等キーは invoice id。再送 2 回でも **行は 1 行のまま**・
  `createdTime` も変わらない（作り直しではなく `already` を返している）。
- **契約価格**: 再送しても `ContractStartedAt` が今日の日付に書き換わっていない
  ＝ **上書きしない**（M-1 継続価格ロック）が効いている。
- **既存会員非影響**: `PlanType` / `Status` / `AccessEnabled` / `MembershipStartedAt` /
  `CancelledAt` のいずれも 3 スナップショットで完全に一致。**実会員の列は 1 つも動いていない。**

#### 会員数の内訳の変化（**解決済み・不具合ではない**）

`2026-09-01` の記録と比べて `PlanType` の `light` が **4 → 3**、`premium` が **0 → 4**、
総数が **63 → 66** になっている。

🔴 **`light` 4 → 3 は仕様所有者（MK）が意図して削除した結果である**（2026-09-03 確認済み）。
**異常・不具合・会員減少として扱わない。この件を再度問題提起しないこと。**

`premium` 4 件はいずれも Stripe Test Mode 用のアドレス（`0510apolon+…@gmail.com`）で、
実会員のアドレスが premium になっているものは無い。
いずれも**今回の再送より前**の状態であり、3 回の再送では一切変化していない。

#### 実施していないこと（指示どおり）

Production deploy / merge / E2E の後片付け（テストレコード削除）。

### 2026-09-03 merge 前の完成条件の確認（read-only）— **未達 1 件**

完成条件の正本は `docs/STRIPE_TESTMODE_E2E.md`「実施手順」の **17 項目**
（A 認可 1–6 / B リワード 7–12 / C 解約・支払い失敗 13–17）と、
「Live Mode へ進む前の確認」の「**17 項目すべてが期待どおり**」。

#### 実測（Airtable read-only・追加 write なし）

| # | 条件 | 実測値 | 判定 |
|---|---|---|---|
| 8 / 10 | `RewardLedger` が **1 行だけ**（再送しても増えない）| 1 行（`rec3CBnoBgkapPsdf` / `createdTime` 不変）| ✅ |
| 9 | `Type=accrual` | `accrual` | ✅ |
| 9 | `Points=100` | `100` | ✅ |
| 9 | **`PeriodMonths=1`** | **空（null）** | 🔴 **未達** |
| 9 | `SourceRef` が `in_…` | `in_1UBEQr…` | ✅ |
| 9 | `OccurredAt` が支払い成功時刻 | `2026-09-02`（JST の支払い成功日）| ✅（粒度は下記）|
| 11 | `ContractPriceYen=3980` | `3980` | ✅ |
| 11 | `ContractCurrency=jpy` | `jpy` | ✅ |
| 11 | `ContractPriceId` が手順 1 の price | `price_1UAsLM…` | ✅（末尾一致・下記）|
| — | `ContractStartedAt` | `2026-09-02` | ✅ |
| — | 既存会員非影響 | 総数 66 / free-registered 52・pro 7・light 3・premium 4 / active 60・pending 6 / true 60・空 6 / `MembershipStartedAt` 7 件 / `CancelledAt` 0 件 — **本日 3 回の再送前後で完全一致** | ✅ |
| — | 実会員に契約価格が混入していないか | 契約価格が入っているのは **テスト用アドレス 1 件のみ** | ✅ |

#### 🔴 未達: `PeriodMonths` が台帳に保存されない

`RewardLedger` には `PeriodMonths` 列が**存在する**（`docs/MEMBERSHIP_DATA_MIGRATION.md` §2.2）が、
`airtableStore.js` の `LEDGER_FIELDS` に **`PeriodMonths` が無い**。
そのため **書き込まれず、読み戻しもされない**。

🔴 **影響は完成条件の未達だけではない。** `rewards.js` の継続月数の集計は

```js
.reduce((sum, e) => sum + (e.periodMonths ?? PERIOD_MONTHS.MONTHLY), 0)
```

であり、読み戻した行の `periodMonths` が `undefined` になるため **1 か月へ倒れる**。

| 経路 | 台帳に入る `Points` | 集計される月数 | 実際 |
|---|---|---|---|
| 月額（Stripe）| 100 | 1 | 1 ✅ 偶然一致 |
| 四半期（Stripe）| 300 | **1** | 3 🔴 過少 |
| **年払い（銀行振込）** | 1,200 | **1** | **12 🔴 過少** |

残高（`Points`）は保存されるので正しい。**ずれるのは継続月数＝会員ランク**である。
銀行振込の年払いは **2026-09-01 から本番で有効**（`MEMBERSHIP_WRITE_ENABLED`）なので、
次の入金確認から 12 か月分の行が入り、**ランクが 1 か月として数えられる**。

#### ✅ 是正（2026-09-03・仕様所有者の指示）

`LEDGER_FIELDS` へ `PERIOD_MONTHS: 'PeriodMonths'` を追加し、**書き込みと読み出しの両方**に通した。

| 箇所 | 変更 |
|---|---|
| `LEDGER_FIELDS` | `PERIOD_MONTHS: 'PeriodMonths'` を追加（列は `MEMBERSHIP_DATA_MIGRATION.md` §2.2 に既定義）|
| `appendEntry` | 月数が**正の整数のときだけ**書く。🔴 **既定値 1 で埋めない**（`SourceRef` と同じ条件付き）|
| `readLedger` | `periodMonths` を読み戻す。**そのまま渡す**（壊れた値は `isValidEntry` が弾く）|

- 🔴 **旧行（列が空）との後方互換を維持**: `undefined` のままにするので、
  従来どおり `?? PERIOD_MONTHS.MONTHLY` で 1 か月として数えられる。
  既存の 1 行（月額 100 pt）の集計結果は変わらない。
- 🔴 `rewards.js` の `?? MONTHLY` フォールバックは**変えていない**（旧行の互換がそこに依存しているため）。

テスト **189 → 195 件**（`airtableStore.test.mjs` に 6 件追加）:

| 追加したテスト | 固定する不変条件 |
|---|---|
| 年払い（12 か月）の `PeriodMonths` が台帳に入る | 12 と 1,200 pt が両方入る |
| 月額（1 か月）の `PeriodMonths` が台帳に入る | 1 が入る |
| 月数が判定できない行は書かない | `undefined` / `null` / `0` / `-3` / `1.5` / `'12'` のいずれでも**列を作らない** |
| `readLedger` が `PeriodMonths` を読み戻す | 12 が返る |
| 列が無い旧行は `periodMonths` を作らない | 捨てずに 1 か月として数える |
| 🔴 **往復**: 年払いを書いて読み戻す | `tenureMonthsFromLedger` が **12**（未保存だと 1 に倒れていた）|

**結果**: membership 195 / stripe 64 / auth 134 / billing 61 / ai-auth 11 / narrative 90 —
すべて fail 0。`npm run build` 成功（exit 0）。

🔴 **本番 Airtable の既存 1 行は書き換えていない**（追加 write なし）。
その行は月額 1 か月ぶんで、旧行として 1 か月と数えられるため**値は正しいまま**である。

#### 注記（未達ではないが仕様との差）

- `OccurredAt` は列型が `Date (ISO)`（時刻なし）のため **日付までしか保存できない**。
  手順 9 の「支払い成功**時刻**」は、日付の粒度でのみ満たされる。
  これは 422 の恒久修正（`toAirtableDate`）の意図した帰結であり、退行ではない。
- `ContractPriceId` は Netlify CLI が env の値をマスクするため、
  **末尾 4 文字（`SfRR`）の一致**でのみ突き合わせた。
  値そのものは Checkout セッションから webhook が写しているので、
  branch env の price と一致する経路になっている。

#### 未実施の完成条件（read-only では埋められない）

| # | 内容 | 状態 |
|---|---|---|
| 1–6 | A 認可（ログイン → Checkout → 買い目の開閉 → 再送で `duplicate`）| 一部のみ実施（4・6 相当は確認済み）|
| 12 | `/mypage` に残高 100 pt・今月の積み上げ 100 pt | **未確認** |
| 13–16 | 解約 → `CancelledAt` → 買い目が閉じる → ポイントは残る | **未実施**（`CancelledAt` 0 件）|
| 17 | 支払い失敗で `RewardLedger` が増えない | **未実施** |

**したがって「17 項目すべてが期待どおり」には到達していない。**

### 2026-09-03 完成条件 #12 の確認（read-only）と、残り（#9 / #13–17）の実施計画

#### #12 の判定 ✅（追加 write なし）

本番 Airtable から実データを read-only で読み、**本番と同じコード経路**
（`airtableStore.readProfile` / `readLedger` → `buildMembershipView`）へ通した。

| `/mypage` の会員クラブ枠 | 値 | 期待 | 判定 |
|---|---|---|---|
| KIリワード残高 | **100 pt** | 100 pt | ✅ |
| 今月の積み上げ | **100 pt** | 100 pt | ✅ |
| ポイントの状態 | `active` | — | — |
| 継続月数 | 1（`source=ledger`）| — | — |
| 会員ランク | Bronze | — | — |

🔴 **描画そのものは開いていない。** `/mypage` を実際に表示するにはログインが必要で、
マジックリンクの発行（セッション書き込み）とメール送信が発生する＝「追加 write なし」に反する。
値の算出は本番と同じ関数を実データに通して確認した。

#### 🔴 前提の欠落: `PeriodMonths` の修正が branch deploy に載っていない

Stripe の送信先 `KI Test Webhook` は **branch deploy の URL** を指すが、
branch deploy は **`4aadb0a8` のまま**である（`57da2619` は deploy-preview しか作られていない）。

| context | 最新 commit | 状態 |
|---|---|---|
| branch-deploy | **`4aadb0a8`** | ready（2026-09-02 14:24 UTC）|
| deploy-preview | `57da2619` | ready（2026-09-03 03:05 UTC）|

**このまま新しい支払いを起こしても、台帳の行はまた `PeriodMonths` が空になる。**
#9 を満たすには **branch deploy を `57da2619` で作り直すことが先**。

#### 残りの完成条件を満たすために必要な操作（**未実施・承認待ち**）

対象テスト会員: **`0510apolon+test4@gmail.com`（1 レコードのみ）**。
`applyPlan` は既存レコードを引くだけで**新規作成しない**ため、この会員を使えば
`Customers` のレコードは増えない。

| 手順 | 操作 | 発生する production Airtable write |
|---|---|---|
| 0 | branch deploy を `57da2619` で再ビルド | なし |
| 1（#9）| branch deploy で **新しい Checkout**（`4242…`）| `Customers`×1 更新（`PlanType`/`Status`/`AccessEnabled`）＋ `Customers`×1 更新（`CancelledAt`=空）＋ **`RewardLedger` +1 行**（`Points=100` / **`PeriodMonths=1`**）|
| 2（#13–16）| Customer Portal から**解約** | `Customers`×1 更新（`PlanType=free`/`Status=inactive`/`AccessEnabled=false`）＋ `Customers`×1 更新（`CancelledAt`=解約日）。**`RewardLedger` は増えない** |
| 3（#17）| 支払い失敗を再現（失敗するテストカード）| `Customers`×1 更新（`Status=payment_failed`）。🔴 **`RewardLedger` が増えないことを確認** |

**合計**: `RewardLedger` **+1 行** / `Customers` は **テスト会員 1 レコードに最大 6 回の更新**。
触れる列は `PlanType` / `Status` / `AccessEnabled` / `CancelledAt` の **4 列だけ**。
🔴 `ContractPrice*` は既に入っているため**上書きされない**（M-1）。
🔴 **実会員 65 件には一切触れない**（webhook は email で 1 レコードを引く）。

#### rollback（実施前の値・2026-09-03 実測）

| 対象 | 現在の値 | 戻し方 |
|---|---|---|
| `Customers` `PlanType` | `premium` | 手で戻す |
| `Customers` `Status` | `active` | 手で戻す |
| `Customers` `AccessEnabled` | `true` | 手で戻す |
| `Customers` `CancelledAt` | **空** | 空に戻す |
| `Customers` `ContractPriceYen` / `Currency` / `PriceId` / `ContractStartedAt` | `3980` / `jpy` / `price_1UAsLM…` / `2026-09-02` | 触られない（上書きしない）|
| `Customers` `MembershipStartedAt` | 空 | 触られない |
| `RewardLedger` | 1 行（`rec3CBnoBgkapPsdf`）| 追加された行を削除（既存 1 行は残す）|
| Stripe（Test Mode）| — | 作ったサブスクをキャンセル |

🔴 手順 2 の途中でテスト会員は **free に落ちる**（#14 の期待どおり）。
🔴 `MEMBERSHIP_WRITE_ENABLED` は本番で有効のままなので、
   **手順 1 を実行した時点で本番 Airtable に行が増える**。

#### 判断が要る点

- 手順 3 の「支払い失敗」をどのテストカードで再現するかは**実行時に決める**必要がある
  （サブスク作成時に失敗すると Checkout 自体が完了しないため、
  「登録は通るが請求で失敗する」カードを選ぶ）。
- 既存の `RewardLedger` 1 行は修正前に書かれたため `PeriodMonths` が空のままだが、
  **月額 1 か月ぶんで値としては正しい**（旧行として 1 か月と数えられる）。
  遡って埋めるかどうかは別途判断。

### 2026-09-03 手順0 の実施（A-1 承認・`allowed_branches` の一時追加）

仕様所有者の承認（A-1）により、Netlify のビルド設定を**一時的に**変更した。

| 項目 | 変更前 | 変更中 | 戻す先 |
|---|---|---|---|
| `allowed_branches` | `["main"]` | `["main","test/stripe-testmode-e2e-2026-09-01"]` | **`["main"]`（E2E 後に必ず戻す）** |

- 変更前の設定は `/tmp/site-before.json` に保存した。
- 変更したのは `allowed_branches` **1 項目のみ**。`repo_branch` / `stop_builds` /
  `base` / `cmd` / `dir` は触っていない。
- 🔴 `main`（production）の扱いは変えていない。

### 2026-09-03 E2E 実施（#9 / #13–16 完了・#17 のみ承認待ち）

#### 手順0: branch deploy（完了）

| 項目 | 結果 |
|---|---|
| branch deploy | **`be4d0178` ready**（2026-09-03 03:36 UTC）|
| HEAD 一致 | ✅（`git rev-parse HEAD` = `be4d0178`）|
| 含まれる修正 | `57da2619`（`PeriodMonths` の保存）|

#### #9 ✅ `PeriodMonths` が実データで保存された

Stripe Test Mode でテスト会員に**新しいサブスクを 1 件**作成し、即時請求を発生させた。

| # | 検査 | 結果 |
|---|---|---|
| 9 | `Type` | `accrual` ✅ |
| 9 | `Points` | `100` ✅ |
| 9 | **`PeriodMonths`** | **`1`** ✅（修正前は空だった）|
| 9 | `SourceRef` | `in_1UBRZ7…`（新しい invoice id）✅ |
| 9 | `OccurredAt` | `2026-09-03`（支払い成功日 JST）✅ |

`RewardLedger` は **1 行 → 2 行**（承認された「追加最大 1 行」ちょうど）。

#### #11 の確定（末尾一致ではなく完全一致）

解約前にサブスクのメタデータを読んだところ
`ki_price_id = price_1UAsLM…` であり、
Airtable の `ContractPriceId` と**完全に一致**した。
（以前は Netlify CLI のマスクにより末尾 4 文字でしか突き合わせできていなかった。）

#### #13 / #15 / #16 ✅ 解約

Checkout 由来（`ki_email` メタデータあり）のサブスク `sub_1UBEQt…` を**即時・返金なし**で解約。

| # | 期待 | 実測 | 判定 |
|---|---|---|---|
| 13 | 解約イベントが 200 | `Customers` が更新された＝ webhook が通った | ✅ |
| 15 | `CancelledAt` に解約日 | **`2026-09-03`** | ✅ |
| 16 | ポイントは残る | `RewardLedger` **2 行のまま**（削られていない）| ✅ |
| — | 認可が free へ戻る | `PlanType=free` / `Status=inactive` / `AccessEnabled=空` | ✅ |
| — | 契約価格は消えない | `ContractPriceYen=3980` / `ContractStartedAt=2026-09-02` のまま | ✅ |

#### #14 ✅（read-only・本番と同じ判定関数）

`tiers.js` の実関数に解約後の実測値を通した。

| 状態 | tier | 印 | 買い目 |
|---|---|---|---|
| 解約前 `premium` | premium | — | **開く** |
| **解約後 `free`（実測）** | free | **見える** | **閉じる** |

#### 既存会員非影響 ✅

| 検査 | 実測 |
|---|---|
| `Customers` 総数 | **66**（増減なし）|
| `PlanType` | free-registered 52 / pro 7 / light 3 / premium 3 / free 1 |
| `Status` | active 59 / pending 6 / inactive 1 |
| `MembershipStartedAt` | **7 件**（不変）|
| `CancelledAt` | 1 件（**テスト会員のみ**）|

premium 4→3・free +1・active 60→59・inactive +1 は、いずれも
**テスト会員 1 レコードが解約で free に落ちた分**。実会員 65 件は 1 列も動いていない。

#### 🔴 #17 のみ未実施（承認待ち）

`invoice.payment_failed` を起こすには、**支払いに失敗するテストカード**
（Stripe が公開しているサンドボックス用の番号）を顧客に登録する必要がある。
運用ルール上、**カード番号の入力は承認なしに行わない**ため、ここで停止した。

- 発生する write: `Customers` の `Status=payment_failed` のみ（1 レコード・1 列）
- 🔴 `RewardLedger` は**増えないこと**が検査項目そのもの
- 現在 `RewardLedger` は 2 行

#### `allowed_branches` の復旧 ✅

| 項目 | 実測 | 判定 |
|---|---|---|
| `allowed_branches` | `["main"]` | ✅ 変更前と一致 |
| `repo_branch` / `stop_builds` | `main` / `false` | ✅ |
| `base` / `cmd` / `dir` | `astro-site` / `npm run build` / `dist` | ✅ |

既に作成済みの branch deploy（`be4d0178`）は**生きたまま**なので、
Stripe の送信先 URL は引き続き修正済みコードへ届く。

#### 残っている Stripe Test Mode の状態（cleanup は未実施）

- サブスク: `sub_1UBEQt…`（解約済み）/ `sub_1UBRZ7…`（**有効のまま**・今回作成）
- `RewardLedger` 2 行・`Customers` のテスト会員 1 レコード
- 🔴 後片付けは指示があるまで行わない

### 2026-09-03 #17 の実施結果 — 🔴 **未達**（Stripe がこの経路では `invoice.payment_failed` を出さない）

承認に従い、Stripe 公式のサンドボックス用「請求が失敗する」テストカード
`4000 0000 0000 0341`（Stripe Test (multi-country) 発行）**のみ**を使い、
対象を `0510apolon+test4@gmail.com` **1 会員**に限定して実施した。実カードは使っていない。

#### 実施内容

1. テスト会員に失敗用カードを登録（`pm_1UBRwf…` / `•••• 0341`）
2. そのカードを支払い手段としてサブスクを作成（初回請求 ¥3,980・即時）
3. 支払いは**予定どおり失敗**（`pi_3UBRz9…` 失敗・13:10 JST）

#### 🔴 しかし `invoice.payment_failed` は発生しなかった

Stripe 側で実際に起きたイベント（ワークベンチのイベント一覧で確認）:

| 時刻 | イベント |
|---|---|
| 13:08:15 | `payment_method.attached`（0341 を顧客へ登録）|
| 13:10:47 | `payment_intent.created` |
| 13:10:48 | **`charge.failed`** |
| 13:10:48 | **`payment_intent.payment_failed`** |
| 13:10:48 | `payment_intent.canceled`（`cancellation_reason: "failed_invoice"`）|

**`invoice.payment_failed` は 1 件も作られていない。**
サブスクの**初回**請求が失敗した場合、Stripe は請求書を `failed_invoice` として
取り消し、サブスク自体を作らずに終える（顧客のサブスクは
`sub_1UBRZ7…`（有効）と `sub_1UBEQt…`（キャンセル済み）の **2 件のまま**）。

`invoice.payment_failed` は **更新（2 回目以降）の請求が失敗したとき**に出るため、
再現するには **Stripe Test Clock で請求サイクルを進める**必要がある。
Test Clock は**新しい顧客を作る**ことになり、
承認された「対象はテスト会員 1 会員・`Customers` 更新のみ」の範囲を超えるため、
**ここで停止した**。

#### 検証結果（read-only）

| 検査 | 結果 |
|---|---|
| `Status=payment_failed` | 🔴 **未達**（`inactive` のまま）。webhook が発火していないため |
| `RewardLedger` | ✅ **2 行のまま**（増えていない）|
| 実会員（`0510apolon` 以外 62 件）| ✅ `payment_failed` **0 件** / `CancelledAt` **0 件** |
| `Customers` 総数 | ✅ **66**（増減なし）|
| `MembershipStartedAt` | ✅ **7 件**（不変）|

🔴 **これは KI 側の不具合ではない。** `invoice.payment_failed` のハンドラは
`applyPlan({ status: 'payment_failed' })` を呼ぶだけで実装は正しく、
**イベントが発火していないので呼ばれていない**だけである。
実運用では Checkout が決済成功後にしか `checkout.session.completed` を出さないため、
「初回失敗」はそもそもプラン付与前で記録対象が無い。

### 2026-09-03 Test Mode E2E 17 項目の最終判定

| # | 区分 | 内容 | 判定 |
|---|---|---|---|
| 1 | A 認可 | 無料会員でログイン → 印が見える / 買い目は見えない | **未実施**（ログインにメール受信が必要）|
| 2 | A 認可 | `/pricing` のボタン表示 | **未実施** |
| 3 | A 認可 | Checkout でテストカード決済 → 成功 | ✅（2026-09-02 の記録）|
| 4 | A 認可 | `checkout.session.completed` が 200 | ✅ |
| 5 | A 認可 | 予想ページで買い目が開く / 印は出ない | **未実施**（ログインが必要）|
| 6 | A 認可 | 同じイベントを再送 → Airtable が二重更新されない | ✅（不変を実測）／ 🟡 応答の `duplicate:true` は**未観測**（`{"received":true}`）|
| 7 | B リワード | `invoice.payment_succeeded` が 200 | ✅ |
| 8 | B リワード | `RewardLedger` が 1 行だけ増える | ✅ |
| 9 | B リワード | `Type` / `Points=100` / **`PeriodMonths=1`** / `SourceRef` / `OccurredAt` | ✅（修正後に実測）|
| 10 | B リワード | 同じ invoice を再送 → 行が増えない | ✅ |
| 11 | B リワード | `ContractPriceYen=3980` / `jpy` / `ContractPriceId` | ✅（`ki_price_id` と完全一致）|
| 12 | B リワード | `/mypage` 残高 100pt・今月 100pt | ✅（read-only・本番と同じ関数）|
| 13 | C 解約 | 解約イベントが 200 | ✅ |
| 14 | C 解約 | 買い目が閉じる / 印は見える | ✅（read-only・`tiers.js` 実関数）|
| 15 | C 解約 | `CancelledAt` に解約日 | ✅ |
| 16 | C 解約 | ポイントは残る | ✅ |
| 17 | C 失敗 | `Status=payment_failed` のみ・台帳が増えない | 🔴 **未達**（台帳が増えないことは ✅、`Status` は発火せず）|

**判定: ✅ 12 / 🟡 1（#6 の一部）/ 未実施 3 / 🔴 未達 1。**
正本の完成条件「**17 項目すべてが期待どおり**」には **到達していない**。

未実施の 1・2・5 は、いずれも**テスト会員としてログインする**必要があり、
マジックリンクのメール受信が要る（こちらからは受け取れない）。

#### Test Mode に残っている状態（cleanup 未実施）

- サブスク: `sub_1UBRZ7…`（**有効**）/ `sub_1UBEQt…`（キャンセル済み）
- 決済手段: `•••• 4242`（成功用）/ **`•••• 0341`（失敗用・今回追加）**
- `RewardLedger` 2 行 / `Customers` のテスト会員 1 レコード
- 🔴 後片付けは指示があるまで行わない

### 🔴 2026-09-03 手順0（branch deploy 再ビルド）が実行できない — 原因確定

承認を受けて `57da2619` を branch deploy へ再ビルドしようとしたが、**実行できない**。
サイトの build 設定が原因で、**このブランチには branch deploy が作られない**。

#### 原因（`netlify api getSite` の実測・read-only）

```
allowed_branches: ["main"]
repo_branch:      "main"
stop_builds:      false
```

**branch deploy の対象が `main` だけに絞られている。**
そのため `test/stripe-testmode-e2e-2026-09-01` は、push しても
**deploy-preview しか作られず、branch deploy は作られない**。

| context | 最新 commit | 時刻 |
|---|---|---|
| branch-deploy | **`4aadb0a8`** | 2026-09-02 14:24 UTC（**これ以降 1 件も無い**）|
| deploy-preview | `57da2619` | 2026-09-03 03:05 UTC（ready）|

直近 100 デプロイを見ても、`4aadb0a8` より新しい branch-deploy は **1 件も存在しない**。
`4aadb0a8`（14:24）の直後から止まっているため、**その頃に設定が `["main"]` へ絞られた**
と考えられる（誰がいつ変えたかは API からは分からないので断定しない）。

#### なぜ迂回できないか

| 案 | 可否 |
|---|---|
| 既存の build hook を使う | 🔴 その hook は **`main` 用**。誤って **production build** を起こす危険がある |
| `createSiteBuild` を叩く | 🔴 既定ブランチ（`main`）を建てる＝**Production deploy**。禁止されている |
| deploy-preview（`57da2619` ready）を使う | 🔴 Stripe の送信先 URL は **branch deploy の URL**。
  preview を使うには **Stripe の設定変更**が必要で、禁止されている |
| ブランチに実変更を push | 🔴 `allowed_branches: ["main"]` のままでは、何を push しても branch deploy は作られない |

**したがって手順0 には `allowed_branches` の変更（Netlify のビルド設定変更）が要る。**
これは承認された「再ビルド」の範囲を超え、しかも
**意図的に絞られた設定を元へ戻す**ことになるため、**独断で変更せず停止した**。

#### 影響

- 現在の branch deploy URL は **`4aadb0a8` を配信し続けている**（URL は生きており Stripe の配信も通る）。
  ただし **`PeriodMonths` 修正（`57da2619`）は載っていない**。
- **完成条件 #9 はこの状態では満たせない**。新しい支払いを起こしても `PeriodMonths` は空のままになる。
- 本番（`main` / production）には影響しない。修正は branch に commit 済みで、
  main へ merge すれば production には載る（**merge は未承認・未実施**）。

#### 承認が要る選択

1. `allowed_branches` に `test/stripe-testmode-e2e-2026-09-01` を**一時的に追加**して
   branch deploy を作り直し、E2E 後に `["main"]` へ戻す
2. Stripe の送信先 URL を deploy-preview（`deploy-preview-82--…`）へ向け替える
   （🔴 Stripe 設定変更。現在は禁止）
3. #9 の実測を諦め、**#9 は単体テスト（往復テスト）での担保にとどめる**

#### 既存 1 行の遡及更新

🔴 **行わない**（仕様所有者の指示・2026-09-03）。
その行は月額 1 か月ぶんで、旧行として 1 か月と数えられるため**値は正しい**。

### 2026-09-03 二重配信の解消（承認済み・Test Mode のみ）

同一 URL を指す送信先が 2 つあり、片方は今週 12 件すべて 400 `invalid_signature` だった。
**`KI Stripe Test E2E`（`we_1UAgTi…`）を無効化**して解消した。

| 送信先 | 変更前 | 変更後 |
|---|---|---|
| `KI Test Webhook`（`we_1UAsSe…`）| アクティブ・イベント 5 件 | **変更なし（アクティブ）** |
| `KI Stripe Test E2E`（`we_1UAgTi…`）| アクティブ・イベント 6 件・今週 12/12 失敗 | **無効** |

- 失うものが無いことを確認済み: `KI Test Webhook` の 5 件は `stripe-webhook.js` の
  5 つの `case` と完全一致。無効化した側の固有 2 件（`customer.bank_account.updated` /
  `customer.card.updated`）は**コードに分岐が無く**、逆に付与に必要な
  `invoice.payment_succeeded` を**持っていなかった**。
- **削除ではなく無効化**（可逆。設定・署名シークレット・配信履歴は保持）。
- 🔴 **本番（Live Mode）の送信先には触れていない。** env（`STRIPE_WEBHOOK_SECRET`）も未変更。
- 判断の記録: `docs/decisions.md`「2026-09-03 — Test Mode の重複 webhook 送信先を無効化する」

### 2026-09-03 R-2 冪等性の切り分け — `@netlify/blobs` を正規依存化 ＋ 失敗の可視化

- **症状**: Test Mode で同一 `event.id` を再送しても、応答が `duplicate:true` にならない
  （E2E #6 が 🟡 のまま。二重更新が無いことだけは確認済み）。
- 🔴 **原因は未確定。断定を訂正した。**
  当初「`@netlify/blobs` が `dependencies` に無いのでバンドルで解決できない」と報告したが、
  これは**成立しない**。`@netlify/blobs` は `@astrojs/netlify`（本番 `dependencies`）の
  推移的依存として `node_modules` に載っており（10.5.0・非 dev）、
  `netlify.toml` の `node_bundler = "esbuild"` は `external_node_modules`
  （`airtable` / `@sendgrid/mail` / `stripe`）以外を**バンドルに取り込む**。
- **確定しているのはこれだけ**: `eventStore()` / `hasProcessed()` / `markProcessed()` が
  引数なしの `catch {}` で失敗を握りつぶしていたため、
  - `hasProcessed` は常に `false` を返す（＝毎回「初回」扱い）
  - `markProcessed` は無言で何もしない

  となり、**応答にもログにも痕跡が残らず、次の 2 つを切り分けられなかった**。

  | 想定 | 実際に出るエラー |
  |---|---|
  | Blobs の環境が関数に渡っていない | `MissingBlobsEnvironmentError` |
  | バンドルに載っていない | `ERR_MODULE_NOT_FOUND` 等 |

- **単体テストが緑だった理由**: `stripeWebhook.test.mjs` は `@netlify/blobs` を
  `mock.module` で差し替えるため、**依存が無くてもテストは通る**。本番だけ壊れる型の欠陥。

#### 実施した修正

1. `@netlify/blobs@^10.5.0` を `astro-site/package.json` の `dependencies` へ**明示**。
   推移的依存に頼ると上流の都合で黙って消える。
   lockfile はルートの `dependencies` 1 行だけを追加（**差分は 2 ファイル 2 行・削除 0**）。
   🔴 `npm install --package-lock-only` は `netlify-cli` 配下の optional/peer エントリを
   **475 行削除**する正規化を起こしたため、**差し戻して手で最小差分にした**。
2. `logBlobsFailure(where, err)` を追加し、`getStore` / `get` / `set` の 3 経路すべてで
   `console.error` に**種別と文言だけ**を 1 行出す（🔴 値・トークン・顧客情報は出さない）。
3. 🔴 **store をキャッシュしない**（意図的）。一度成功した store を使い回すと、
   あとから Blobs が壊れても検出できず、テストの broken 状態も再現できなくなる。
4. 静的ガード `src/lib/billing/stripeWebhookBlobs.guard.test.mjs`（4 件）を追加し
   `test:stripe` に接続。固定するのは
   「直接依存であること」「package.json と lockfile がずれないこと」
   「Blobs 区間に引数なしの `catch {}` を置かないこと」「store をキャッシュしないこと」
   「記録は処理成功後（`hasProcessed` → `markProcessed` の順）であること」。
   🔴 ガードは `node --test` を**使わない**。既存ガード
   「`test:stripe` は `--test` を使わない」（IPC の `Unable to deserialize cloned data` 対策・`c1ae2b8f`）
   に従い、ファイルを直接実行する。

#### 範囲外として手を付けなかったもの

- `stripe-webhook.js` の他の 5 箇所の引数なし `catch {}`（258 / 284 / 440 / 489 / 631 行）は
  **いずれも `console.warn` / `console.error` を伴っており黙っていない**。
  エラー詳細を応答へ返さないための意図的な設計なので、そのままにした。
  静的ガードも Blobs 区間だけに限定している。

#### テスト結果

| コマンド | 結果 |
|---|---|
| `npm run test:stripe` | ✅ webhook 48 / checkout 17 / **新規ガード 4** = 69 pass・0 fail |
| `npm run build` | ✅ 成功（全テスト → `astro build` → `prune:function-data` まで完走）|

lint / typecheck: **スクリプト未定義のため実行不可**（従来どおり）。

#### branch deploy（承認済み・`allowed_branches` の一時追加）

Stripe Test Mode の送信先は **`test/stripe-testmode-e2e-2026-09-01` の branch deploy URL**
（`https://test-stripe-testmode-e2e-2026-09-01--keiba-intelligence.netlify.app`）である。
🔴 **Stripe の送信先 URL は変更しない**方針のため、修正を**このブランチへ cherry-pick** した
（新規ブランチ名で branch deploy を作ると URL が変わり、Stripe から届かない）。

| 項目 | 変更前 | 変更中 | 戻した先 |
|---|---|---|---|
| `allowed_branches` | `["main"]` | `["main","test/stripe-testmode-e2e-2026-09-01"]` | ✅ **`["main"]`** |

- 変更前の設定は scratchpad の `site-before.json` に保存。
- 変更したのは `allowed_branches` **1 項目のみ**。復旧後に
  `repo_branch` / `stop_builds` / `base` / `cmd` / `dir` / `functions_dir` /
  `skip_prs` / `package_path` / `build_filter` / `skip_automatic_builds` が
  **変更前と完全一致**することを read-only で確認した。
- 🔴 `main`（production）の扱いは変えていない。

| 検査 | 結果 |
|---|---|
| branch deploy | ✅ **`f84431de` ready**（2026-09-03 14:17 UTC・`deploy_time` 53s・`error_message: null`）|
| HEAD 一致 | ✅ `git rev-parse test/stripe-testmode-e2e-2026-09-01` = `f84431de` = `commit_ref` |
| エンドポイント疎通 | ✅ 署名なし POST → **400 `invalid_signature`**（書き込み前に fail-closed）|
| `allowed_branches` 復旧後も URL 生存 | ✅ `GET /` → **200**（既存 deploy は削除されない）|

#### 🔴 実測（#6）は未実施 — 手段が無く停止

| 項目 | 状態 |
|---|---|
| 同一 `event.id` の再送 → 2 回目 `duplicate:true` | 🔴 **未実施** |
| Airtable / `RewardLedger` に追加更新なし | 🔴 **未実施** |

理由: ローカルに **Stripe CLI が無く**、`STRIPE_SECRET_KEY`（Test）/ `STRIPE_WEBHOOK_SECRET` /
`AIRTABLE_API_KEY` の**いずれも未設定**。署名なしの POST は 400 で弾かれるため、
再送を成立させられない。

🔴 Netlify の env から値を取り出す方法は取らなかった。
`CLAUDE.md`「Immediate stop conditions」の
**「secret・token・認証値が出力される可能性」**に該当するため、独断で実行しない。

#### Draft PR

| 項目 | 値 |
|---|---|
| PR | **#95**（Draft・base `main`・`MERGEABLE`）|
| branch | `fix/blobs-dependency-idempotency-2026-09-03`（`origin/main` `e8cdad36` を merge 済み）|

🔴 **未実施の高リスク操作**: main merge / Production deploy / Stripe 設定変更 / Test Mode の cleanup。

### 2026-09-04 #6 は FAIL → 真因を確定（v1 Lambda で `connectLambda` を呼んでいなかった）

#### 実測（仕様所有者が実施）

| # | 内容 | 実施 | HTTP | 応答 |
|---|---|---|---|---|
| 1 | `customer.subscription.deleted`（同一 `event.id`）| 2026-09-04 10:10:48 JST | **200** | `{"received":true}` |
| 2 | 同上・再送 | 10:12:15 JST | **200** | `{"received":true}` |

🔴 **2 回目も `duplicate:true` にならず ＝ #6 は FAIL。merge しない。**

#### Netlify Function logs は取得できなかった

- `netlify logs:function stripe-webhook` は**ライブストリームのみ**で、45 秒待っても 0 行。
  過去ログの replay は無い。
- `netlify api --list` に **function log 取得の method は存在しない**
  （`searchSiteFunctions` / `updateSiteBuildLog` / `uploadDeployFunction` のみ）。
- 🔴 Netlify env から token を取り出して独自に叩く方法は取らなかった
  （`CLAUDE.md`「Immediate stop conditions」の「secret・token・認証値が出力される可能性」）。

**そこでログではなく `@netlify/blobs@10.5.0` の実ソースから確定させた。**

#### 真因（実装ソースで確定）

`stripe-webhook.js` は **v1（Lambda 互換）関数**である。

- `export async function handler(event)` / `event.httpMethod` / `{ statusCode, body }` を返す

v1 では **Blobs の環境が `process.env` に入らない**。`siteID` / `token` は
**`event.blobs`（base64）と `x-nf-site-id` / `x-nf-deploy-id` ヘッダー**で渡ってくる。
これを環境へ展開するのが `connectLambda(event)`（`dist/main.js` の `lambda_compat.ts`）。

呼んでいなかったため、次の順で必ず失敗していた。

| 段 | 実装 | 結果 |
|---|---|---|
| 1 | `getEnvironmentContext()` が `globalThis.netlifyBlobsContext` / `NETLIFY_BLOBS_CONTEXT` を見る | どちらも無いので **`{}`** |
| 2 | `getStore('stripe-events')` → `getClientOptions({}, undefined)` | `siteID` / `token` が undefined |
| 3 | `if (!siteID || !token) throw new MissingBlobsEnvironmentError(["siteID","token"])` | **throw** |
| 4 | 旧実装の引数なし `catch {}` | **握りつぶし → `null`** |
| 5 | `hasProcessed()` | **常に `false`（毎回「初回」扱い）** |

🔴 これで「3 回再送しても `duplicate:true` が出ない」が完全に説明できる。

**なお `getStore` が文字列引数で throw する点は、前 commit の想定（`get`/`set` で落ちる）とは異なる。**
`getClientOptions` は `Store` を作る前に呼ばれるため、**落ちるのは `getStore` の中**である。

#### 恒久修正

```js
async function eventStore(event) {
  const { getStore, connectLambda } = await import('@netlify/blobs');
  if (event?.blobs && typeof connectLambda === 'function') connectLambda(event);
  return getStore('stripe-events');
}
```

`event` を `hasProcessed(event, id)` / `markProcessed(event, id)` へ渡す。
`event.blobs` が無い環境（単体テスト等）では `connectLambda` を呼ばない。

#### 🔴 単体テストが見逃した理由と、その恒久対策

mock は環境を要求しないので、`connectLambda` が無くても緑だった。
**mock を本番と同じ条件に変えた。**

- `post()` が**本番同型の Lambda イベント**（`event.blobs` ＋ `x-nf-*` ヘッダー）を送る
- mock の `getStore` は `connectLambda` 未呼び出しなら **`MissingBlobsEnvironmentError` を投げる**

これで**既存の冪等性テストが実効ガードになる**。
実際に `connectLambda` を外すと **4 件が fail** することを確認した（mutation 検証）。

| 外したときに落ちるテスト |
|---|
| 🔴 冪等: 同じ `event.id` を二度処理しない |
| 🔴 同じ invoice の `payment_succeeded` を再送しても二重処理しない |
| 🔴 membership 失敗のイベントは processed にしない |
| 🔴 フラグ未設定（やることが無い）は失敗にしない |

静的ガードにも `connectLambda` の**呼び出し順**・`event` の受け渡し・
テストが本番同型イベントを送っていることを追加（4 → **6 件**）。

#### 併せて直したもの（本修正が必要にしたもの）

`membershipCopy.guard.test.mjs` が `'await markProcessed(stripeEvent.id);'` を
**文字列でハードコード**しており、シグネチャ変更で落ちた。
検査したいのは「**失敗判定より後に記録すること**」であって引数の形ではないため、
`'await markProcessed('` を探す形に変えた（意図は不変）。

#### テスト結果

| コマンド | 結果 |
|---|---|
| `npm run test:stripe` | ✅ **71 pass / 0 fail**（webhook 48・checkout 17・ガード 6）|
| `npm run build` | ✅ **exit 0**・全 **14 スイート fail 0** |

#### branch deploy（承認済み・`allowed_branches` の一時追加 → 復旧）

| 項目 | 変更前 | 変更中 | 戻した先 |
|---|---|---|---|
| `allowed_branches` | `["main"]` | `["main","test/stripe-testmode-e2e-2026-09-01"]` | ✅ **`["main"]`** |

| 検査 | 結果 |
|---|---|
| branch deploy | ✅ **`d13bb188` ready**（2026-09-04 01:20 UTC・`deploy_time` 386s・`error_message: null`）|
| HEAD 一致 | ✅ `origin/test/stripe-testmode-e2e-2026-09-01` = `commit_ref` = `d13bb188` |
| 疎通 | ✅ 署名なし POST → **400 `invalid_signature`**（書き込み前に fail-closed）|
| 設定復旧 | ✅ **18 項目すべて変更前と完全一致**（`allowed_branches` / `repo_branch` / `stop_builds` / `base` / `cmd` / `dir` / `functions_dir` / `skip_prs` / `package_path` / `build_filter` / `skip_automatic_builds` / `private_logs` / `untrusted_flow` / `public_repo` / `provider` / `repo_url` / `repo_path` / `base_rel_dir`）|
| 復旧後の URL 生存 | ✅ `GET /` → **200**（既存 deploy は削除されない）|

### 2026-09-04 #6 実測 — ✅ **PASS**（仕様所有者が実施）

修正済み branch deploy（`d13bb188`）に対し、**同一 `event.id` を再送**した。

| 検査 | 結果 | 判定 |
|---|---|---|
| 2 回目の応答 | **HTTP 200 / `{"received":true,"duplicate":true}`** | ✅ |
| `RewardLedger`（テスト会員）| **2 行のまま**（9/2・9/3 のみ。**9/4 の追加なし**）| ✅ |
| `Customers`（同）| **1 レコードのみ** / `inactive` / `CancelledAt=2026-09-03` | ✅ |

Airtable は **read-only で確認**（追加更新なし）。

🔴 **修正前との対比**

| | 修正前（`f84431de`）| 修正後（`d13bb188`）|
|---|---|---|
| 1 回目 | 200 `{"received":true}` | 200 `{"received":true}` |
| 2 回目（同一 `event.id`）| 200 `{"received":true}` ❌ | **200 `{"received":true,"duplicate":true}`** ✅ |

これで `docs/STRIPE_TESTMODE_E2E.md` の **#6 は PASS**。
🔴 ただし #1 / #2 / #5（未実施）と **#17（未達）** は変わっていないため、
「17 項目すべてが期待どおり」という **Live Mode へ進む条件は依然として満たしていない**。

#### 🔴 Test Mode cleanup は未実施（承認境界で停止）

外部サービスの設定変更・削除を含むため実行していない。対象と rollback は
`CLAUDE.md`「High-risk approval boundary」に従い、承認を得るまで着手しない。

### 2026-09-04 PR #95 を squash merge ＋ 本番反映（仕様所有者承認）

| 項目 | 値 |
|---|---|
| PR | **#95**（Draft 解除 → **squash merge**）|
| merge 方式 | ✅ **squash merge**（`CLAUDE.md`「🔀 Git マージ規約 🔀」どおり。PR #82 の誤りを繰り返していない）|
| `main` 先端 | **`bc1e5e6a`** 🔒 Stripe webhook の冪等性を修正: v1 Lambda 関数で connectLambda を呼ぶ (#95) |
| merged at | 2026-09-04 06:52:34 UTC |
| 本番デプロイ | ✅ **`bc1e5e6a` production ready**（published 06:58:36 UTC・`deploy_time` 357s・`error_message: null`）|

🔴 squash により branch の commit SHA（`350a2c45` / `726eb7d1` 等）は `main` に残らない。
**内容は本書の本文に書いてあるので、SHA を辿る必要はない。**

#### merge 前の最終検証

| 検査 | 結果 |
|---|---|
| 追随方法 | **通常 merge のみ**（専用 worktree・detached HEAD）。rebase / reset / force / cherry-pick 不使用 |
| merge conflict | なし（`origin/main` の 3 commits はデータ自動取込のみ）|
| ahead / behind | **behind=0 / ahead=7** |
| `npm ci`（新規 worktree）| ✅ exit 0 ＝ package.json と lockfile の整合を証明 |
| `npm run test:stripe` | ✅ 71 pass / 0 fail |
| `npm run build` | ✅ exit 0・全 14 スイート fail 0 |
| secret / PII | ✅ 追加行に検出なし |
| CI | ✅ PASS（deploy-preview ready）|
| PR 全体 | 7 files / +475 / −16 |

#### 本番での実測（read-only）

🔴 POST は **独自ドメインへ直接**送った（`netlify.app` は 301 で GET に変換されるため使わない）。

| 検査 | 結果 | 判定 |
|---|---|---|
| `GET /.netlify/functions/stripe-webhook` | **405** `method_not_allowed` | ✅ |
| `POST`（署名なし）| **503** `not_configured` | ✅ fail-closed |
| guest → `/prediction/nankan` | **302 → `/free-prediction/nankan`** | ✅ |
| guest → `/prediction/jra` | **302 → `/free-prediction/jra`** | ✅ |
| `/free-prediction/{nankan,jra}` | **200** | ✅ |
| `/register` / `/pricing` / `/mypage` | **200** | ✅ |
| `/login` | **301 → `/login/`**（末尾スラッシュ正規化）| ✅ |

🔴 **本番の 503 `not_configured` は正常。** `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` が
**production スコープに未設定**であることを意味する（Live Mode 未設定＝現状の意図どおり）。
この分岐は本 PR で**一切触れていない**ので、今回の変更による退行ではない。

**したがって、この修正が本番で実際に効くのは Live Mode を設定してからである。**
Test Mode の branch deploy では #6 が PASS 済み。

#### 会員影響

- 変更したのは `stripe-webhook.js` の **Blobs 冪等性まわりのみ**。
  **認可・entitlement の仕様は変更していない**（`applyPlan` / `resolveEntitlement` /
  tier 判定に差分なし）。
- 本番の 503 fail-closed により、**署名検証なしの書き込みは起きない**。

#### rollback

問題があれば **通常の revert PR** で戻す。🔴 履歴改変（force / reset / rebase）は行わない。

#### 🔴 未実施（承認境界）

- **Test Mode cleanup**（対象と rollback は前節のとおり。外部サービスの設定変更・削除を含む）
- **Live Mode 設定**（production スコープへの `STRIPE_*` 設定 ＝ secret 変更）
- Live Mode へ進む条件（`docs/STRIPE_TESTMODE_E2E.md` の 17 項目すべて）は
  **#1 / #2 / #5 未実施・#17 未達**のため**依然として満たしていない**。





### 2026-09-05 押せる UI の配色を統一（PR #97 を squash merge ＋ 本番反映）

| 項目 | 値 |
|---|---|
| PR | **#97**（Draft 解除 → **squash merge**）|
| `main` 先端 | **`88b7b88a`** |
| merged at | 2026-09-04 15:43:18 UTC |
| 本番デプロイ | ✅ **production ready**（published 15:44:23 UTC・`deploy_time` 62s・`error_message: null`）|
| 変更規模 | **25 files / +502 −269**（データ自動取込を除く）|

#### きっかけ

`/login` の送信成功メッセージが読めないという指摘。原因は
**明るい背景のページにダークテーマ用の配色が残っていたこと**で、
同じ欠陥がサイト全体にあった。

#### 確定した方針（2026-09-05・仕様所有者）

- 押せる UI は **単色・同系色の濃淡を使わず、明確に異なる 2 色のグラデーション**にする
- 気に入っている 3 か所を基準にする:
  ヘッダー/フッターの「KEIBA Intelligence」・フッターの無料会員登録ボタン・チャットボタン
- **明るい配色 ＋ 濃色文字**（白文字にしない）
- 意味色（枠色・印色・chart 色・`badge-*`・`disabled`）は変更しない

#### 確定した配色（`global.scss` のトークン）

| トークン | 配色 | 濃色文字のコントラスト |
|---|---|---|
| `--btn-ink` | `#0b1020` | — |
| `--grad-nav-btn`（主要 CTA）| 空 → 藤 → ほんのり桃 `#38bdf8 → #a78bfa 60% → #f9a8d4` | 8.84 / 6.96 / 10.44 |
| `--grad-outlook-btn`（探索）| シアン → 青 → ほんのり藤 `#22d3ee → #60a5fa 55% → #c4b5fd` | 10.48 / 7.45 / 10.26 |
| `--grad-conclusion-btn`（AI 判断）| 藤 → 桃 `#c084fc → #f472b6` | 7.17 / 7.15 |
| `--grad-action-btn`（購入/登録）| 桃 → 琥珀 `#f472b6 → #fbbf24` | 7.15 / 11.34 |
| `--grad-tool-btn`（控えめ補助）| 淡空 → 淡藤 → 淡桃 `#bae6fd → #ddd6fe 60% → #fbcfe8` | 14.27 / 13.64 / 13.70 |

🔴 **hover は単色に戻さない。** 2 色を保ったまま `background-position` /
`brightness` / `shadow` で変化させる。

#### 途中で見つかった 3 つの真因（いずれも記録に値する）

1. 🔴 **plain CSS に `//` コメントを書いて宣言を無効化していた**
   `index.astro` の `<style>` は `lang="scss"` ではない。CSS にスラッシュ 2 つの
   コメントは無いため、**そこから次のセミコロンまでが 1 つの不正な宣言**として
   捨てられ、直後の `background` ごと消えていた。ヒーローが青→橙のままだったのは
   これが原因（specificity の問題ではなかった）。コメントの入れ子（`/* */` の中に
   `/* */`）も同様に壊れる。
2. 🔴 **`.hero` に背景画像の残骸オーバーレイが残っていた**
   `rgba(15,23,42,0.50→0.10)` が白いページに重なり「中間グレーの帯」を作っていた。
   明度が中間なので明るい文字も暗い文字も読めない。`@media (max-width: 640px)` に
   **別途もう 1 か所**あり、モバイルだけ直らない原因になっていた。
3. 🔴 **淡い色はページ背景（`--bg-primary #f5f7fb`）と近く「灰色」に見える**
   `#e0f2fe → #ede9fe` まで色を入れても灰色に見えると指摘された。
   淡さで刻むと判別できないため、**既存トークンをそのまま使う**方が早い。

#### 既存ガードの更新（本修正が必要にしたもの）

`entitlementRoutes.test.mjs` / `purchaseIntent.test.mjs` が
`var(--grad-nav)` / `var(--grad-action)` を文字列で固定していたため、
`-btn` 変種を許容する形にした。**役割分担の検査意図は変えていない。**
新トークンも「2 色であること」を検査対象に追加した。

#### 本番での実測（read-only）

| 検査 | 結果 |
|---|---|
| `/` `/pricing` `/login/` `/register` `/free-prediction/nankan` `/mypage` `/archive/nankan/` | **200** ✅ |
| guest → `/prediction/nankan` | **302 → `/free-prediction/nankan`** ✅ 認可は不変 |
| `POST /.netlify/functions/stripe-webhook`（署名なし）| **503 `not_configured`** ✅ fail-closed |
| 配信 CSS のトークン | 6 つすべて確認 ✅ |
| ヒーロー背景 | `linear-gradient(180deg,#e0f2fe,#f5f3ff 55%,#fff)` ✅ |
| 旧オーバーレイ `rgba(15,23,42` | **残存 0** ✅ |

🔴 **auth / entitlement / Stripe / API / 表示条件は変更していない。**
rollback は通常の revert PR（履歴改変はしない）。

#### 🔴 未実施（承認境界）

- **Test Mode cleanup**（対象と rollback は 2026-09-04 の節のとおり）
- **Live Mode 設定**（production スコープへの `STRIPE_*` 設定 ＝ secret 変更）
- Live Mode の条件（`docs/STRIPE_TESTMODE_E2E.md` の 17 項目）は
  **#1 / #2 / #5 未実施・#17 未達**のため依然として未達。

### 2026-09-05 #17 の再現手順を設計（read-only 調査。**write は未実施**）

2026-09-03 の実施で「Stripe がこの経路では `invoice.payment_failed` を出さない」ことが
確定している（サブスクの**初回**請求が失敗すると、Stripe は請求書を `failed_invoice` として
取り消し、サブスクを作らずに終える）。**更新（2 回目以降）の請求を失敗させる**必要がある。

#### コードを読んで確定した前提（read-only）

| 検査 | 結果 |
|---|---|
| `invoice.payment_failed` の処理 | `applyPlan(email, { status: 'payment_failed' })` **のみ**。`planType` / `accessEnabled` は渡さない ＝ **触らない** |
| 宛先 email の解決（`emailFromInvoice`）| `invoice.parent.subscription_details.metadata.ki_email` → `invoice.subscription_details.metadata.ki_email` → `invoice.customer_email` の順。**どれも無ければ skip** |
| リワード | `invoice.payment_failed` では membership store を**一切触らない**（付与は `invoice.payment_succeeded` 駆動）|
| `customer.subscription.updated(past_due)` | `ACTIVE_STATUSES`(active/trialing) にも `canceled/unpaid/incomplete_expired` にも当たらず **`else` で無視**（Airtable 書き込みなし）→ **アクセスは止まらない** |
| 🔴 注意 | dunning が進んで `unpaid` / `canceled` になると **free へ降格する**。**trial 終了直後より先へ時計を進めないこと** |

#### 設計した再現手順（Test Clock・**未実施**）

初回請求を成功させない形にして、`RewardLedger` が増えないことを素直に検査できるようにする。

1. **Test Clock** を作成（現在時刻で固定）
2. その clock に紐づく **新しいテスト Customer** を作成（`email` はテスト会員と同じ）
3. 失敗用の支払い方法 `pm_card_chargeCustomerFail`（`4000 0000 0000 0341`）を attach し既定にする
4. **Subscription** を作成
   - `price` = Branch deploys スコープの `STRIPE_PRICE_PREMIUM`
   - `trial_period_days: 1`
   - 🔴 `metadata: { ki_plan: 'premium', ki_email: <テスト会員の email> }`
     （これが無いと `emailFromInvoice` が null を返し **skip される**）
5. **Test Clock を trial 終了直後まで進める**（それ以上進めない）
   → 更新請求が作られて失敗 → **`invoice.payment_failed`** が `KI Test Webhook` へ届く

#### 期待結果（実施後に埋める）

| 検査 | 期待 |
|---|---|
| Stripe の webhook ログ | `invoice.payment_failed` が **200** |
| `Customers`（テスト会員）| `Status` = **`payment_failed`** |
| 同上 | `PlanType` / `AccessEnabled` が **実施前と完全に一致**（触らない契約）|
| `RewardLedger` | **行数が変わらない**（2 行のまま）|
| 予想ページ | アクセスが止まっていない |

#### 実施前に確認済み（read-only）

| 検査 | 結果 |
|---|---|
| branch deploy `d13bb188` | ✅ ready・`GET /` 200 |
| webhook の設定 | ✅ 署名なし POST → **400 `invalid_signature`**（＝ `STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` が Branch deploys に効いている）|
| `/login/` `/pricing` `/free-prediction/nankan` `/mypage` | ✅ 200 |
| guest → `/prediction/nankan` | ✅ 302 → `/free-prediction/nankan` |

🔴 `MEMBERSHIP_WRITE_ENABLED` は **不要**（`invoice.payment_failed` は membership store を触らない）。
env は変更しない。

#### 🔴 承認境界（ここで停止）

手順 1〜5 はすべて **Stripe Test Mode への write**。未実施。
必要な承認・影響・rollback は本セッションの報告に記載した。

#### #1 / #2 / #5 の準備（仕様所有者の実機操作待ち）

| # | 画面 | 期待 |
|---|---|---|
| 1 | branch deploy の `/login/` でテスト用アドレスの**無料会員**としてログイン → `/free-prediction/nankan` | **印が見える / 買い目は見えない** |
| 2 | `/pricing` | ボタンが「このプランを申し込む」・金額 **¥3,980** |
| 5 | （課金後）`/prediction/nankan` | **買い目・AI指数・AI結論が開く / 印は出ない**（R-8）|

URL: `https://test-stripe-testmode-e2e-2026-09-01--keiba-intelligence.netlify.app`
🔴 この branch deploy は `d13bb188` を配信しており、**2026-09-05 の配色統一（PR #97）は載っていない**。
#1/#2/#5 は印・買い目の**出し分け**の確認なので、配色の差は判定に影響しない。

### 2026-09-05 #17 — 仕様所有者が Stripe Sandbox で再現。🔴 **検証は未完了**

仕様所有者から「Stripe **Sandbox** で `0510apolon+test4@gmail.com` の
トライアル終了 → ¥3,980 決済失敗 → `past_due` / リトライ まで再現済み」との報告。

#### 🔴 read-only では確認できなかった（手段が無い）

| 確認したかったこと | 必要なもの | 状態 |
|---|---|---|
| `invoice.payment_failed` が webhook で 200 | Stripe の配信ログ | 🔴 **不可**（`STRIPE_SECRET_KEY` 未設定・Stripe CLI 無し）|
| `Customers` の `Status` / `PlanType` / `AccessEnabled` | Airtable の read | 🔴 **不可**（`AIRTABLE_API_KEY` 未設定）|
| `RewardLedger` の行数 | 同上 | 🔴 **不可** |
| テスト会員の entitlement（買い目の開閉）| そのアカウントのセッション | 🔴 **不可**（ログインできない）|

実施した read-only:

| 検査 | 結果 |
|---|---|
| `netlify logs:function stripe-webhook`（45 秒）| **0 行**。ライブ配信のみで**過去ログの replay が無い**（2026-09-04 と同じ）|
| branch deploy の webhook | 署名なし POST → **400 `invalid_signature`**（＝ Stripe env は効いている）|
| guest の `/prediction/nankan` | **302 → `/free-prediction/nankan`**（guest の認可は正常）|
| `/free-prediction/nankan` `/pricing` | **200** |

#### 🔴 先に確かめるべき論点：Sandbox と Test Mode は別

Stripe の **Sandbox は Test Mode とは別の環境**で、**API キーも webhook エンドポイントも独立**している。
branch deploy の `STRIPE_WEBHOOK_SECRET`（Branch deploys スコープ）は
**Test Mode の送信先 `KI Test Webhook`** のものである。

したがって、Sandbox 側に

`https://test-stripe-testmode-e2e-2026-09-01--keiba-intelligence.netlify.app/.netlify/functions/stripe-webhook`

を指す送信先が**無い**か、**あっても署名シークレットが Branch deploys の値と異なる**場合、

- 配信そのものが起きていない、または
- 配信されても **400 `invalid_signature`** で弾かれ、**Airtable は一切変化していない**

のどちらかになる。この場合 `Status` は元のまま（`inactive`）で、**#17 は依然として未達**。
🔴 **「Sandbox で再現できた」ことと「webhook が届いて Airtable が変わった」ことは別**であり、
後者は確認できていない。

#### 次に必要な情報（read-only）

| 出どころ | 欲しいもの |
|---|---|
| Stripe（Sandbox）| 当該 endpoint の**有無**と URL / `invoice.payment_failed` の**配信結果（HTTP status）** / event id と時刻 |
| Airtable（テスト会員）| `Status` / `PlanType` / `AccessEnabled` / `RewardLedger` の行数 |
| 実機 | テスト会員でログインした状態の `/prediction/nankan`（買い目が開くか） |

上記のいずれかを共有いただくか、read-only トークンをいただければ、こちらで確認して本節を更新する。

🔴 追加 write・本番操作は一切行っていない。

### 2026-09-05 #17 — `invoice.payment_failed` の実イベントを受領して照合（read-only）

仕様所有者から実イベントの JSON を受領し、`stripe-webhook.js` の契約と突き合わせた。

| 項目 | 値 |
|---|---|
| event id | `evt_1UCCvp…` |
| type | **`invoice.payment_failed`** |
| created | 2026-09-05 06:18:28 UTC（15:18 JST）|
| invoice | `in_1UCCqt…` / `amount_due` **3980** `jpy` |
| subscription | `sub_1UCCk8…` / customer `cus_VCar1z…` |
| test clock | `clock_1UCBAR…` |

#### ✅ payload から確定したこと

| 検査 | 結果 |
|---|---|
| **`invoice.payment_failed` が生成された** | ✅ **2026-09-03 の障害は解消**。「Stripe はこの経路で出さない」は**初回請求の話**で、更新請求なら出る |
| `billing_reason` | **`subscription_cycle`** ＝ **更新請求**。設計どおり（初回ではない）|
| `livemode` | **`false`** ＝ 本番ではない |
| email の解決（`emailFromInvoice`）| ✅ `parent.subscription_details.metadata.ki_email` = テスト会員 → **第 1 分岐で解決**。`customer_email` も同値でフォールバックも効く ＝ **handler は skip しない** |
| `metadata.ki_plan` | `premium`（`payment_failed` では未使用だが `subscription.updated` 用に正しい）|
| price | **`price_1UAsLM…`** — 2026-09-03 の記録と**完全一致** |

🔴 **前回提起した「Sandbox は Test Mode と別環境」の懸念は解消。**
price と account（`acct_1U9EyP…`）が従来の Test Mode E2E と同一なので、
**送信先 `KI Test Webhook` が購読している環境と同じ**である。

#### 🔴 この JSON だけでは判定できないこと

| 項目 | 理由 |
|---|---|
| webhook が **200 で配信されたか** | `pending_webhooks: 0` は「配信完了」と「購読する送信先が無い」の**両方と整合**する。成否は示さない |
| `Customers` の `Status` / `PlanType` / `AccessEnabled` | Airtable を読めない |
| `RewardLedger` の行数 | 同上 |

#### 🟡 新たに判明した注意点（dunning）

`status: "open"` / `auto_advance: true` / `attempt_count: 1` /
`next_payment_attempt: 2026-09-08 00:47 UTC`（clock 時刻）。

**リトライが予約されている。** Test Clock をさらに進めると `unpaid` / `canceled` へ進み、
`customer.subscription.updated` の分岐で **free へ降格**する（`PlanType`/`AccessEnabled` が変わる）。
🔴 **これ以上 clock を進めないこと。** 進めなければ発火しない。

#### 残っている確認（read-only・これだけ）

| # | 出どころ | 欲しいもの |
|---|---|---|
| 1 | Stripe の Webhook 配信ログ | `evt_1UCCvp…` の**配信結果（HTTP status）**|
| 2 | Airtable `Customers`（テスト会員）| `Status` / `PlanType` / `AccessEnabled` |
| 3 | Airtable `RewardLedger` | 行数（**2 行のまま**が期待）|

1 が **200** なら、コード上 `applyPlan(email, { status: 'payment_failed' })` **だけ**が走るので、
2 は `Status=payment_failed` かつ `PlanType`/`AccessEnabled` 不変、3 は増加なしになるはず。
1 が 400 / 未配信なら 2・3 は**変化していない**はずで、原因は送信先側にある。

🔴 追加 write・本番操作は行っていない。

### 2026-09-05 #17 — webhook 配信 **200 / `{"received":true}`** を確認

`evt_1UCCvp…`（`invoice.payment_failed`）の配信結果を
仕様所有者が Stripe の配信ログで確認。**HTTP 200 / `{"received":true}`**。

#### この 200 から言えること

| 事実 | 根拠 |
|---|---|
| **署名検証を通った** | 通らなければ **400 `invalid_signature`** で終わる |
| **初回配信として処理された** | 応答に `duplicate` が**無い**。処理済みなら `{"received":true,"duplicate":true}` |
| **ハンドラが例外で落ちていない** | 落ちれば 500 `handler_failed` |
| **`payment_failed` の分岐に入った** | email が解決できなければ warn して break するが、それでも 200。ただし本イベントは `parent.subscription_details.metadata.ki_email` を持つので**解決している** |
| **処理済みとして記録された** | 200 を返した後に `markProcessed()` が走る。R-2 の `connectLambda` 修正が入っているので Blobs に記録され、**再送すれば `duplicate:true` になる**はず |

#### 🔴 200 は「Airtable に書けた」ことを意味しない

`applyPlan()` は **顧客レコードが見つからなければ `console.warn` して `false` を返すだけ**で、
ハンドラはそのまま 200 を返す。

```js
const record = await findCustomer(email);
if (!record) {
  console.warn('⚠️ stripe-webhook: customer record not found (skipped)');
  return false;   // ← 200 のまま
}
```

したがって **`Status=payment_failed` になったかは Airtable を見るまで確定しない**。
（`0510apolon+test4@gmail.com` のレコードは 2026-09-04 時点で存在が確認されているので、
更新されている可能性が高い。）

#### 残っている確認（read-only。Stripe 側の操作は不要）

| # | 対象 | 期待 |
|---|---|---|
| 1 | `Customers`（テスト会員）`Status` | **`payment_failed`** |
| 2 | 同 `PlanType` | **不変**（`payment_failed` の分岐は渡さない）|
| 3 | 同 `AccessEnabled` | **不変**（同上）|
| 4 | `RewardLedger` 行数 | **2 行のまま**（`payment_failed` は store を触らない）|
| 5 | 実会員レコード | **変更なし** |
| 6 | entitlement | テスト会員でログインして `/prediction/nankan` が**開いたまま**（アクセスは止まらない）|

🔴 Test Clock はこれ以上進めない（`unpaid`/`canceled` へ進むと free へ降格する）。
🔴 追加 write・本番操作は行っていない。

### 2026-09-05 #17 実測 — 🔴 **PASS にしない**。¥0 請求で 100pt が付く仕様違反を発見・修正

仕様所有者が Airtable を read-only 実測。

| 検査 | 実測 | 判定 |
|---|---|---|
| `Customers`（テスト会員）`Status` | **`payment_failed`** | ✅ 期待どおり |
| 同 `PlanType` | **`premium`**（不変）| ✅ |
| 同 `AccessEnabled` | **`true`**（不変）| ✅ |
| `RewardLedger` | 🔴 **3 行**（期待は 2 行）| 🔴 **不一致** |

追加された 1 行: 2026-09-05 15:06:31 JST / **100 pt** / `SourceRef=in_1UCCk8…`
＝ **トライアル開始時の ¥0 請求**に対する `invoice.payment_succeeded`。

#### 正本との照合 → **仕様違反で確定**

| 正本 | 記述 |
|---|---|
| 利用規約（本番掲載）| 「**お支払いが成功した期間**に対して 1か月あたり100pt を付与します。**お支払いが確認できない期間には付与しません**」 |
| `MEMBERSHIP_REWARDS.md` §7.7 | 「**支払い成功まで保留する。** 失敗した期間には付与しない・月数も増えない」「**最終的に未払いのまま終了した期間には付与しない**」 |
| `CLAUDE.md` | 「KIリワードは **Premium の継続だけで積み上がる**」 |

トライアルは **1 円も支払われていない**（`amount_paid: 0`）。
そこに 100 pt が付くのは上記すべてに反する。**#17 は PASS にしない。**

#### 原因

`recordPaidPeriod()` が確認していた前提は **請求期間の長さ**と**支払い時刻**の 2 つだけで、
**実際に支払われた金額を一切見ていなかった**。

トライアル開始時や全額割引の ¥0 請求でも Stripe は `invoice.payment_succeeded` を出し、
`status_transitions.paid_at` も入る。そのため

- `periodMonths` = 1（price は月額）
- `occurredAtMs` = paid_at あり

の 2 条件が揃い、**100 pt が付与されてしまう**。

#### 恒久修正

`amountPaidFromInvoice()` を追加し、`recordPaidPeriod()` の**先頭付近**（Price 取得より前）で検査する。

| 条件 | 挙動 |
|---|---|
| `amount_paid` が読めない | **付与しない**（§7.7「前提が 1 つでも欠けたら保留」）|
| `amount_paid <= 0` | **付与しない**（トライアル・全額割引）|
| `amount_paid > 0` | 従来どおり付与へ進む |

🔴 **`total` / `amount_due` で代用しない。** ¥0 請求でもこれらは 3980 になりうる。

#### 回帰テスト（4 件追加・webhook 48 → 52 件）

`MEMBERSHIP_WRITE_ENABLED=true` かつ Airtable 資格情報なしの状態を使い、
**store へ行ったかどうかを応答だけで判定**する仕組みにした。

| テスト | 期待 |
|---|---|
| ¥0 の請求では付与しない | **200**（store に触れない）|
| `amount_paid` が読めなければ付与しない | **200** |
| 実払いのある請求では従来どおり付与へ進む | **500 `membership_not_recorded`**（付与しようとした証拠）|
| `amountPaidFromInvoice` は `total`/`amount_due` で代用しない | 単体で固定 |

mutation 検証: ガードを外すと **上位 2 件が fail** することを確認済み。

#### 併せて直したもの（本修正が必要にした）

`membershipCopy.guard.test.mjs` が関数本体を **`slice(0, 1800)` / `slice(0, 2200)` の固定幅**で
切り出しており、行が増えた途端に検査対象から外れて **2 件が fail** した。
🔴 **固定幅だとガードが黙って効かなくなる**ため、
「次のトップレベル宣言まで」を切り出す `fnBody()` に置き換えた。検査意図は変えていない。
新しい前提（`amountPaid` の 2 分岐・`total`/`amount_due` 不使用）も静的ガードに追加した。

#### 正本の更新

`MEMBERSHIP_REWARDS.md` §7.7 の「付与の前提」表に
**「実際に支払われた金額 ＝ `invoice.amount_paid`」**の行を追加した。
🔴 これは**ルールの変更ではなく明文化**（利用規約が既に定めている内容）。

#### 🔴 未確定・未実施

- **既存の `RewardLedger` の誤付与 1 行の扱い**（テスト会員の 100 pt）。
  🔴 **削除していない。** Airtable への write は承認境界。
- 本番に同種の誤付与があるかは未調査（本番は Live Mode 未設定で課金が動いていないため、
  発生していない見込みだが**未確認**）。
- Test Clock は進めていない。Stripe への追加操作なし。

### 2026-09-05 #17 再測定の準備 — 修正版 branch deploy を用意（**実測は未実施**）

#### 本番の同種誤付与（仕様所有者が Airtable を read-only 確認）

`RewardLedger` **全 4 行はテスト系のみ・実会員 0 件**。本番の会員に影響は出ていない。
誤付与の 1 行は **証跡として保持**（削除しない）。

#### 修正版 branch deploy

| 項目 | 値 |
|---|---|
| branch deploy | ✅ **`c3760d7e` ready**（`deploy_time` 53s・`error_message: null`）|
| HEAD 一致 | ✅ `origin/test/stripe-testmode-e2e-2026-09-01` = `commit_ref` |
| 中身 | `origin/main`（`bb0cf3a2`）のコード ＋ **PR #99 の ¥0 付与ガード** |
| 疎通 | ✅ 署名なし POST → **400 `invalid_signature`** ／ `GET /` **200** |
| main 追随の確認 | ✅ 配信 CSS に PR #97 の `--grad-nav-btn`（3 ストップ）を確認 |
| `allowed_branches` | ✅ **`["main"]` へ復旧**（18 項目すべて変更前と一致）|

🔴 `origin/main` との merge で **`docs/progress.md` に conflict** が出たため、
**conflict を解決せずに merge を中止**し、`astro-site/` 配下のみ取り込む方式に切り替えた。
このブランチは再測定専用で、記録の正本は PR #98 / #99 側にある。

#### 実測の前提 — ✅ 確認済み

「¥0 請求 → `RewardLedger` 不増」を意味のある検査にするには
`MEMBERSHIP_WRITE_ENABLED=true` が Branch deploys で有効である必要がある。
off だと**修正の有無に関係なく `write_disabled` で SKIPPED になり**、
ガードを検証したことにならない。

| 検査 | 結果 |
|---|---|
| `MEMBERSHIP_WRITE_ENABLED`（Branch deploys）| ✅ **`true`**（2026-09-05 read-only 実測）|

🔴 この変数は非 secret のため、仕様所有者の承認のもと**この 1 変数だけ**を読んだ。
env は変更していない。

#### 再測定シナリオ（🔴 **現 Test Clock は進めない。新規に作る**）

| # | 操作 | 期待 |
|---|---|---|
| 0 | Stripe の**アクティブな送信先**が `https://test-stripe-testmode-e2e-2026-09-01--keiba-intelligence.netlify.app/.netlify/functions/stripe-webhook` を向いていることを確認 | 修正版 `c3760d7e` が応答する URL |
| 1 | 新規 Test Clock（現在時刻）| — |
| 2 | 新規 Customer（`email` はテスト会員と同じ）＋ **成功用カード `4242…`** を既定に | — |
| 3 | Subscription 作成：`price_1UAsLM…` / `trial_period_days: 1` / `metadata: { ki_plan, ki_email }` | トライアル開始で **¥0 の `invoice.payment_succeeded`** |
| **A** | `RewardLedger`（🔴 **テスト会員の行だけ**）| 🔴 **実施前から増えない** ＋ 今回の **¥0 invoice ID を `SourceRef` に持つ行が存在しない** ← 今回の修正の検証 |
| 4 | 支払い方法を **失敗用 `4000 0000 0000 0341`** へ差し替え | — |
| 5-① | Test Clock を **trial 終了直後**まで進める | 更新請求が**作られる**（`status: open`）|
| 5-② | 🔴 **さらに約 1 時間後まで**進める | 請求書の finalize と自動決済が走り、**失敗** → `invoice.payment_failed` |
| **B** | `Customers` `Status` | **`payment_failed`** |
| **C** | 同 `PlanType` / `AccessEnabled` | **不変** |
| **D** | `RewardLedger`（🔴 **テスト会員の行だけ**）| 🔴 **実施前から増えない** ＋ 更新請求の invoice ID を `SourceRef` に持つ行も**存在しない** |

🔴 手順 2 で成功用カードを使うのは、トライアル開始時の **¥0 請求だけ**を先に起こすため（¥0 なので課金は発生しない）。

🔴 **5 を 2 段階に分けるのが要点**（2026-09-05 に手順を修正）。
trial 終了直後は請求書が作られるだけで `auto_advance` の finalize・自動決済がまだ走らず、
`invoice.payment_failed` が出ない。**約 1 時間ぶん進めて初めて発火する**。

🔴 5-② より先へ進めない（dunning が `unpaid`/`canceled` まで進むと free へ降格し C が壊れる）。
🔴 **旧 Test Clock（`clock_1UCBAR…`）には触らない。**

#### 🔴 A / D の判定は「テスト会員の行」で数える（2026-09-05 修正）

台帳全体の行数で見ると、**別のテストメールの行が混ざって偽陽性・偽陰性になる**。
`RewardLedger` は会員ごとに `Email` を持ち、**小文字へ正規化**して保存される
（`airtableStore.js` の `normEmail` / 参照時も `LOWER({Email}) = …`）。

したがって判定は次の 2 点で行う。

| 判定 | 見方 |
|---|---|
| 行数 | `LOWER({Email}) = "0510apolon+test4@gmail.com"` の行だけを**実施前後で比較**し、**増加なし** |
| 混入の有無 | 同じ絞り込みの中に、今回の **¥0 invoice の ID を `SourceRef` に持つ行が無い**こと |

🔴 **別表記のテストメール（`+test5` など、プラスタグ違い）の行を混ぜない。**
大文字小文字は保存時に潰れるが、**プラスタグは別アドレス**として扱われる。

参考: `SourceRef` には invoice id がそのまま入る（`buildPaidPeriodEntry` の
`periodRef = invoiceRef`）。冪等キー `EntryId` も同じ invoice 由来なので、
**同じ invoice で 2 行できることはない**（＝ 1 行でも出れば付与された証拠）。

A〜D がすべて期待どおりなら **#17 は PASS**。

#### 配信先の確認（read-only）

| 検査 | 結果 |
|---|---|
| このブランチの **最新** branch-deploy | ✅ **`c3760d7e`**（2026-09-05 07:45:44 UTC・ready）。これより新しいものは無い |
| URL = git の HEAD | ✅ `origin/test/stripe-testmode-e2e-2026-09-01` = `c3760d7e` |
| URL の応答 | ✅ 署名なし POST → **400 `invalid_signature`**（＝ 関数が動き Stripe env も効いている）|

🔴 **Stripe 側の送信先設定そのものは確認できない**（Stripe の資格情報が無いため）。
「アクティブな送信先がこの URL を向いているか」は仕様所有者が Stripe 側で確認する。

#### 🔴 未実施

- 上記シナリオの実行（Stripe への write。資格情報が無く、こちらからは実行できない）
- 誤付与 1 行の削除（**PASS 後の cleanup 承認境界**）

### 2026-09-05 #17 — ✅ **PASS**（修正版 `c3760d7e` で再測定）

仕様所有者が新規シナリオ（新規 Test Clock ＋ 新規 Customer、旧 clock は不使用）で実施し、
Airtable を read-only 実測した。

| # | 検査 | 実測 | 判定 |
|---|---|---|---|
| B | `Customers` `Status` | **`payment_failed`** | ✅ |
| C | 同 `PlanType` | **`premium`**（不変）| ✅ |
| C | 同 `AccessEnabled` | **`true`**（不変）| ✅ |
| A / D | `RewardLedger`（テスト会員の行）| **3 行のまま**（増加なし）| ✅ |

🔴 **A / D が今回の修正の検証そのもの。** 修正前は ¥0 のトライアル請求で
`invoice.payment_succeeded` が発火し **100 pt が付いていた**（3 行目）。
修正版では **¥0 請求で付与されず、行が増えない**ことを実測で確認した。

`MEMBERSHIP_WRITE_ENABLED` が Branch deploys で **`true`** であることを事前に
read-only 実測してあるため、「増えない」が `write_disabled` による偽陽性でないことも担保されている。

#### #17 の判定

| 完成条件 | 判定 |
|---|---|
| `Status=payment_failed` のみ | ✅ |
| **アクセスは止まらない**（`PlanType`/`AccessEnabled` 不変）| ✅ |
| 🔴 `RewardLedger` が増えない | ✅ |

**#17 = PASS。** 2026-09-03 の「未達」から解消した。

#### 17 項目の現在地（更新）

| 区分 | 状態 |
|---|---|
| ✅ PASS | **14 項目**（#3 / #4 / #6〜#16、および今回の **#17**）|
| 未実施 | **3 項目** — **#1 / #2 / #5**（仕様所有者の実機ログインが必要。メール受信を伴う）|
| 🔴 未達 | **0 項目** |

🔴 `docs/STRIPE_TESTMODE_E2E.md`「Live Mode へ進む前の確認」は
**「17 項目すべてが期待どおり」**が条件。**#1 / #2 / #5 が残っているため、
Live Mode へ進んでよい状態ではない。**

#### 🔴 未実施（承認境界）

| 項目 | 状態 |
|---|---|
| **PR #99 の merge** | 🔴 **未実施**。修正は現在 **branch deploy と PR にしか無い**。`main` に入るまで**本番のコードは直っていない**（本番は Live Mode 未設定で課金が動いていないため実害は出ていないが、設定した瞬間に再発する）|
| **誤付与 1 行の削除** | 🔴 **未実施**（cleanup 承認境界）。テスト会員の 100 pt・`SourceRef=in_1UCCk8…` |
| Test Mode cleanup 全体（R-1）| 未実施。**#1 / #2 / #5 が終わるまで実施しない**（消すと確認できなくなる）|
| Live Mode 設定 | 未実施 |
| 今回の再測定で作った Stripe オブジェクト | Test Clock / Customer / Subscription が残っている。cleanup の対象に加える |

### 2026-09-06 Stripe Test Mode E2E — ✅ **17/17 PASS**

#### 有料表示のリード文（PR #101）の実測 — 仕様所有者が premium でログインして確認

| ページ | 日付 | `rdb-lead` | 判定 |
|---|---|---|---|
| `/prediction/nankan` | **9月4日(金)** | **なし** | ✅ |
| `/prediction/jra` | **9月6日(日)** | **なし** | ✅ |

無料・guest 側（こちらで read-only 実測）:

| ページ | 日付 | `rdb-lead` | 判定 |
|---|---|---|---|
| `/free-prediction/nankan` | **9月4日(金)** | **あり**（従来文言）| ✅ |
| `/free-prediction/jra` | **9月6日(日)** | **あり**（従来文言）| ✅ |

🔴 曜日は PR #100（`Date.UTC` + `getUTCDay()`）の修正が効いている。
UTC でビルド・SSR されているのに正しい曜日が出ている ＝ 不具合の条件下での確認になっている。

#### E2E 17 項目 — ✅ **17/17 PASS**

| # | 区分 | 状態 | 確認者・根拠 |
|---|---|---|---|
| 1 / 2 / 5 | A 認可 | ✅ PASS | **仕様所有者が実機確認**（2026-09-06 報告）|
| 3 / 4 | A 認可 | ✅ PASS | 2026-09-02 の Checkout / webhook ログ |
| 6 | A 認可 | ✅ PASS | 2026-09-04。R-2 の `connectLambda` 修正後に `duplicate:true` を実測 |
| 7〜12 | B リワード | ✅ PASS | 2026-09-02〜03。台帳 1 行・冪等・契約価格・`/mypage` 残高 |
| 13〜16 | C 解約 | ✅ PASS | 2026-09-03 |
| 17 | C 支払い失敗 | ✅ PASS | 2026-09-05。Test Clock ＋ ¥0 付与ガード（PR #99）修正後に実測 |

🔴 **証跡の粒度に差がある。** #6 / #17 は本書に実測値（応答本文・Airtable の各列・台帳行数）を
残してあるが、**#1 / #2 / #5 は「仕様所有者が実機確認済み」という報告のみ**で、
画面ごとの観測値は本書に記録されていない。再検証が必要になった場合はこの点に留意する。

`docs/STRIPE_TESTMODE_E2E.md`「Live Mode へ進む前の確認」の条件
**「17 項目すべてが期待どおり」は満たされた。**

#### この E2E で見つかり、恒久修正した不具合（3 件）

| # | 不具合 | 修正 |
|---|---|---|
| 1 | v1 Lambda で `connectLambda` を呼ばず、Blobs の冪等性が常に無効だった | PR #95。`getStore` の前に `connectLambda(event)` |
| 2 | **¥0 の請求（トライアル）で 100 pt が付与されていた** | PR #99。`amount_paid <= 0` なら付与しない |
| 3 | 開催日の曜日が UTC ビルドで 1 日ずれていた | PR #100。`Date.UTC` + `getUTCDay()` |

いずれも **回帰テスト ＋ mutation 検証**を伴う。

---

## 🔴 cleanup / Live Mode — 承認境界（未実施）

### A. Test Mode cleanup（R-1）

#### A-1. Airtable（本番ベース）

| 対象 | 内容 | rollback |
|---|---|---|
| `RewardLedger` の誤付与 1 行 | `+test4` / **100 pt** / `SourceRef=in_1UCCk8…`（トライアル ¥0 由来）| 🔴 **不可逆**（ゴミ箱期間内のみ復元可）|
| `RewardLedger` のその他テスト行 | `+test4` の残り 2 行（9/2・9/3 の正当な付与）| 同上 |
| `Customers` のテスト会員 | `0510apolon+test4@gmail.com`（`PlanType=premium` / `Status=payment_failed`）| 同上 |

🔴 **実会員のレコードは 0 件**（2026-09-05 に read-only 確認済み）。

#### A-2. Stripe Test Mode

| 対象 | 識別子 |
|---|---|
| Test Clock | `clock_1UCBAR…`（#17 初回）／ 再測定で作った新規 1 個 |
| Customer | `cus_VCar1z…` ほか、Test Clock 紐づきの新規 |
| Subscription | `sub_1UCCk8…`（trial→past_due）／ `sub_1UBRZ7…`（**有効のまま**）／ `sub_1UBEQt…`（解約済み）|
| PaymentMethod | `pm_1UBRwf…`（`•••• 0341`）／ `•••• 4242` |
| Webhook 送信先 | `KI Test Webhook`（`we_1UAsSe…`・**アクティブ**）／ `KI Stripe Test E2E`（`we_1UAgTi…`・**無効化済み**）|

🔴 送信先の **削除は不可逆**。署名シークレットが失われ、再作成すると
`STRIPE_WEBHOOK_SECRET` の再設定（＝ secret 変更）が要る。

#### A-3. Netlify

| 対象 | 内容 | rollback |
|---|---|---|
| Branch deploys スコープの env | `STRIPE_*` / `MEMBERSHIP_WRITE_ENABLED` / `SESSION_SIGNING_SECRET` / `AIRTABLE_*` / `PREVIEW_PAID_KEY` | 🔴 **値は再取得不能**。各サービスから再発行が要る |
| branch deploy | `test-stripe-testmode-e2e-2026-09-01--…`（現在 `3297b5f4`）| 削除は不可逆 |
| ブランチ | `test/stripe-testmode-e2e-2026-09-01` | commit から復元可 |

### B. Live Mode 設定

| 対象 | 内容 |
|---|---|
| production スコープの env | `STRIPE_SECRET_KEY`（`sk_live_…`）/ `STRIPE_WEBHOOK_SECRET` / `STRIPE_PRICE_PREMIUM` / `STRIPE_PORTAL_RETURN_URL` |
| Stripe Live Mode | 商品・価格の作成、webhook 送信先の作成（**5 イベント**）、カスタマーポータルの有効化 |

🔴 **secret 変更 ＋ 本番の課金導線を開く操作**。現在の本番は `503 not_configured` で
fail-closed になっており、設定した瞬間に**実際の課金が可能になる**。

#### 推奨する順序

1. **Live Mode を先に設定**（cleanup すると Test Mode の再検証ができなくなるため）
2. Live Mode で最小限の疎通を確認
3. そのうえで **cleanup を一括実施**

🔴 いずれも未実施。承認を待つ。

### 2026-09-06 Live Mode の準備状況を read-only 確認（**write は未実施**）

#### production スコープの env（🔴 値は一切表示していない。有無のみ）

| キー | 状態 |
|---|---|
| `STRIPE_SECRET_KEY` | 🔴 **未設定** |
| `STRIPE_WEBHOOK_SECRET` | 🔴 **未設定** |
| `STRIPE_PRICE_PREMIUM` | 🔴 **未設定** |
| `STRIPE_PRICE_LIGHT` | 🔴 **未設定**（ライトは保留プランなので不要）|
| `STRIPE_PORTAL_RETURN_URL` | 🔴 **未設定** |
| `SESSION_SIGNING_SECRET` | ✅ 設定あり |
| `AIRTABLE_API_KEY` / `AIRTABLE_BASE_ID` | ✅ 設定あり |
| `MEMBERSHIP_WRITE_ENABLED` | ✅ 設定あり（値 `true`・非 secret）|

production の変数は全 23 件。**Stripe 関連だけが未設定**。

#### 挙動からの裏づけ（値に触れずに確認できる）

| 検査 | 結果 | 意味 |
|---|---|---|
| `POST /.netlify/functions/stripe-webhook` | **503 `not_configured`** | `hasStripeSecret` か `STRIPE_WEBHOOK_SECRET` が欠けている |
| `/pricing` の CTA | 「**まもなく受付開始**」＋「お申し込みの受付を準備しています」・`pr-btn-disabled` 1 件 | 課金導線は**閉じている** |
| `/pricing` の「このプランを申し込む」 | **0 件** | 同上 |
| 表示価格 | ¥5,000（取消線）/ **¥3,980** / ¥39,800 / ¥0 | 表示は `plans.js` 由来で、Stripe 未設定でも出る |

🔴 **本番の課金導線は完全に閉じている（fail-closed）。** 現状で誤課金は起こり得ない。

#### 🔴 確認できなかったもの

| 対象 | 理由 |
|---|---|
| Live Mode の **Product / Price** | Live の API キーが無い |
| Live Mode の **Webhook 送信先** | 同上 |
| **カスタマーポータル**の有効化状態 | 同上 |

これらは仕様所有者が Stripe Dashboard（**Live Mode に切り替えて**）確認するか、
**Live の read-only 制限キー**をいただければこちらで確認できる。

#### Live Mode 設定で必要になる作成・変更（見積り）

| 区分 | 対象 | 件数 |
|---|---|---|
| Stripe Live | Product（プレミアム）| 1（既存があれば 0）|
| Stripe Live | Price（¥3,980 / month）| 1（既存があれば 0）|
| Stripe Live | Webhook 送信先（🔴 **5 イベント**: `checkout.session.completed` / `customer.subscription.updated` / `customer.subscription.deleted` / `invoice.payment_succeeded` / `invoice.payment_failed`）| 1 |
| Stripe Live | カスタマーポータル（解約・カード変更を許可）| 設定 1 |
| Netlify | production スコープの env 追加 | **4**（`STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `STRIPE_PRICE_PREMIUM` / `STRIPE_PORTAL_RETURN_URL`）|
| Netlify | 再デプロイ（env は**デプロイ時に注入**されるため必須）| 1 |

🔴 `STRIPE_PORTAL_RETURN_URL` は `https://keiba-intelligence.jp/mypage`（本番 URL。`netlify.app` は使わない）。

#### production への影響

- 🔴 **設定した瞬間、本番で実際の課金が可能になる**（現在は 503 で閉じている）
- `/pricing` の CTA が「まもなく受付開始」から「**このプランを申し込む**」に変わる
- webhook が 503 から**署名検証つきの受け付け**に変わり、`Customers` / `RewardLedger` への**本番書き込みが始まる**
  （`MEMBERSHIP_WRITE_ENABLED=true` が production に既に入っているため、**リワード付与も同時に動き出す**）

#### rollback

| 対象 | 戻し方 |
|---|---|
| Netlify env 4 件 | 削除 → **再デプロイ**すれば `503 not_configured` に戻り、導線は再び閉じる |
| Stripe Webhook 送信先 | **無効化**（削除ではなく）。可逆で署名シークレットも保持される |
| Product / Price | アーカイブ（削除しない）|
| 🔴 既に発生した課金 | **不可逆**。返金は Stripe 側の個別対応になる |

🔴 いずれも未実施。

---

### 2026-09-06 cleanup 対象の再確認（🔴 **未実施**）

#### A-1. Airtable（本番ベース）— 🔴 対象アドレスを明示

削除対象は次の **テスト用アドレス 4 系統**。`Customers` と `RewardLedger` の**両方**を見る。

| # | アドレス | 備考 |
|---|---|---|
| 1 | `0510apolon+1@gmail.com` | |
| 2 | `0510apolon+test2@gmail.com` | |
| 3 | `0510apolon+test3@gmail.com` | |
| 4 | `0510apolon+test4@gmail.com` | E2E の主テスト会員。誤付与 1 行（100 pt / `SourceRef=in_1UCCk8…`）を含む |
| 5 | **`0510apolon test4@gmail.com`**（🔴 **誤表記・`+` が半角スペース**）| `RewardLedger` に混入。**別アドレスとして残るので取りこぼしやすい** |

🔴 **`0510apolon@gmail.com`（プラスタグ無し）には触らない。**
これは実会員のアドレスであり、削除対象ではない。

🔴 `RewardLedger` は `Email` を**小文字へ正規化**して保存する（`airtableStore.js` の `normEmail`）。
大文字小文字は潰れるが、**プラスタグ違い・スペース誤表記は別アドレス**として残る。
`LOWER({Email})` で 1 件ずつ絞り込み、**全テスト行**を消すこと。

#### A-2. Stripe Test Mode

| 対象 | 識別子 |
|---|---|
| Test Clock | `clock_1UCBAR…`（#17 初回）／ 再測定で作った新規 1 個 |
| Customer | `cus_VCar1z…` ほか Test Clock 紐づき |
| Subscription | `sub_1UCCk8…` ／ `sub_1UBRZ7…`（**有効のまま**）／ `sub_1UBEQt…`（解約済み）|
| PaymentMethod | `pm_1UBRwf…`（`•••• 0341`）／ `•••• 4242` |
| Webhook 送信先 | `KI Test Webhook`（`we_1UAsSe…`・アクティブ）／ `KI Stripe Test E2E`（`we_1UAgTi…`・無効化済み）|

#### A-3. Netlify

Branch deploys スコープの `STRIPE_*` / `MEMBERSHIP_WRITE_ENABLED` ／ branch deploy ／
ブランチ `test/stripe-testmode-e2e-2026-09-01`。

🔴 **推奨順序は「Live Mode 設定 → 疎通確認 → cleanup 一括」**。
cleanup を先にすると Test Mode での再検証ができなくなる。

### 2026-09-06 Live Mode を本番反映 — ✅ 完了（3 回のビルド失敗を経て）

#### 🔴 ビルド失敗の原因 — Netlify Secret Scanning

production の Stripe env を設定したあと、production ビルドが **3 回連続で**
`Failed during stage 'building site': Build script returned non-zero exit code: 2`
で落ちた。ビルドログで原因が確定した。

```
Secret env var "STRIPE_PORTAL_RETURN_URL"'s value detected:
  found value at line 50  in src/lib/billing/purchaseIntent.test.mjs
  found value at line 77  in src/lib/billing/stripeCheckout.test.mjs
  found value at line 260 in src/lib/billing/stripeCheckout.test.mjs
```

**記録すべき事実**

| # | 事実 |
|---|---|
| 1 | 🔴 **Netlify の Secret Scanning は「production env の値」と「リポジトリ内の文字列」の一致を検出する。** 値が秘密かどうかは問わない |
| 2 | 今回は `STRIPE_PORTAL_RETURN_URL` の**本番 URL** が**テスト 3 か所に完全一致**し、ビルドが落ちた |
| 3 | 🔴 **テストの fixture では本番 URL を直接使わない。** `.invalid` 等の**非本番 fixture** を使う |
| 4 | 🔴 **`SECRETS_SCAN_OMIT_*` で回避しない**（正本 2026-09-02。PR #104 で `netlify.toml` に対する静的ガードも追加済み）|
| 5 | `STRIPE_PORTAL_RETURN_URL` は**実装上 optional**。未設定なら既存実装の fallback を使う<br>`process.env[PORTAL_RETURN_URL] \|\| \`${siteBase(event)}/mypage\`` → `resolveSiteOrigin` の `DEFAULT_SITE_ORIGIN`（`https://keiba-intelligence.jp`）に落ちるため**同じ URL になる** |

🔴 **「production に `STRIPE_PORTAL_RETURN_URL` を設定してはいけない」という新仕様は作らない。**
今回は 5 のとおり未設定でも同じ URL になるため、**設定を外すことで解決した**というだけである。

🔴 branch-deploy スコープの同変数は**値が異なる**（`test-…netlify.app/mypage`）ため
テストのリテラルと一致せず、branch deploy のビルドは落ちていなかった。

#### 🟡 未対応（新仕様は作らないが、事実として残す）

上記 3 の方針に照らすと、`purchaseIntent.test.mjs` と `stripeCheckout.test.mjs` の
**3 か所は本番 URL のリテラルのまま**である。現在 production に当該 env が無いので
ビルドは通るが、**将来この env を production に設定すると同じ失敗が再発する**。
fixture を `.invalid` 等へ置き換えるかは別タスク（本記録では変更していない）。

#### 経緯（失敗した 3 ビルド）

| deploy | 時刻(UTC) | 結果 |
|---|---|---|
| `b9a61eb…` | 07:52 | exit 2 |
| `b9a61eb…` | 07:56 | exit 2（cache クリアでも同じ）|
| `7719f38…` | 08:14 | exit 2（PR #104 で docs の実 id を消した後も同じ）|

🔴 途中で「docs に残る実在 Stripe id が原因」と推測して PR #104 を先に出したが、
**原因ではなかった**。ログを先に求めるべきだった。
（PR #104 自体は「テスト・ドキュメント」を名乗るガードが docs を検査していなかった
穴を塞ぐもので、正本上は必要な是正。）

#### ✅ Live Mode の本番反映（read-only 実測）

`STRIPE_PORTAL_RETURN_URL` を production から外して再ビルド → **成功**。

| # | 検査 | 実測 |
|---|---|---|
| 1 | deploy | ✅ **ready**・`7719f38…`・`deploy_time` 61s・`error_message: null`（published 2026-09-06 08:44:58 UTC）|
| 2 | `POST /.netlify/functions/stripe-webhook`（署名なし）| ✅ **400 `invalid_signature`**（従来は 503 `not_configured`）＝ `STRIPE_SECRET_KEY` と `STRIPE_WEBHOOK_SECRET` が**両方効いている** |
| 3 | `/pricing` | ✅ 「**このプランを申し込む**」1 件 ／「まもなく受付開始」0 件 ／ `pr-btn-disabled` 0 件 ／ 価格 **¥3,980**（取消線 ¥5,000）|
| 4 | guest → `/prediction/{nankan,jra}` | ✅ **302 → `/free-prediction/*`**（認可は fail-closed のまま）|
| 5 | Stripe Live の Product / Price / **Webhook 5 イベント** / Customer Portal | ✅ **仕様所有者が GUI で確認済み** |

追加で確認したもの:

| 検査 | 実測 |
|---|---|
| `POST /.netlify/functions/stripe-portal`（未ログイン）| **401 `login_required`** ＝ env を外しても fallback で正常動作 |
| `POST /.netlify/functions/stripe-create-checkout`（未ログイン）| **401 `login_required`** ＝ 認可なしで課金は起きない |
| `/` `/free-prediction/*` `/register` `/login/` `/mypage` | すべて **200** |
| 開催日の曜日 | **9月7日(月)**（PR #100 の修正も生きている）|

**異常なし。rollback は実行していない。**

#### 🔴 本番の状態が変わった

- `/pricing` の課金導線が**開いた**（従来は「まもなく受付開始」で閉じていた）
- webhook が**署名検証つきの受け付け**を開始 ＝ `Customers` / `RewardLedger` への本番書き込みが動く
- `MEMBERSHIP_WRITE_ENABLED=true` が production にあるため、**リワード付与も同時に動き出した**

#### 🔴 未実施

**Test Mode cleanup**（Airtable のテスト 5 アドレス／Stripe Test のオブジェクト／
Branch deploys スコープの env／branch deploy／test ブランチ）は**行っていない**。

### 2026-09-07 Test Mode cleanup — 🔴 **一部のみ完了**（Netlify / Git だけ。全体は未完了）

🔴 **Test Mode cleanup を完了扱いにしない。** Stripe Test と Airtable は**未実施**である。

#### ✅ 実施した（Netlify / Git）

| # | 操作 | 対象 | 件数 | 検証 |
|---|---|---|---|---|
| 1 | Branch deploys スコープの env 削除 | E2E 専用 5 件<br>（`STRIPE_SECRET_KEY` / `STRIPE_WEBHOOK_SECRET` / `STRIPE_PRICE_PREMIUM` / `STRIPE_PORTAL_RETURN_URL` / `MEMBERSHIP_WRITE_ENABLED`）| **5** | ✅ 全件削除。総数 26 → 21 |
| 2 | branch deploy 削除 | `test/stripe-testmode-e2e-2026-09-01` の `context=branch-deploy` | **37**（先行 2 ＋ 確定 35）| ✅ 残存 **0**（全 1,395 件を走査）|
| 3 | ブランチ削除 | 同ブランチ（local + remote）| **1** | ✅ 両方削除。削除前 HEAD は本記録に残さない（git の reflog / PR 履歴で追える）|

🔴 **保持したもの**（触っていない）

| 対象 | 件数 | 理由 |
|---|---|---|
| Branch deploys の共用 env | **4**（`SESSION_SIGNING_SECRET` / `AIRTABLE_API_KEY` / `AIRTABLE_BASE_ID` / `PREVIEW_PAID_KEY`）| 本番と同値で**他のブランチデプロイにも効く**。消すとログイン・Airtable 読み取りが壊れる |
| 同ブランチの **deploy-preview** | **48** | 今回の cleanup 対象外 |
| production / Live Mode / 他ブランチ / 実会員 | — | 対象外 |

🔴 **`Lock to stop auto publishing` は使っていない**（project 全体へ影響しうるため）。

#### 途中で判明した見積りの誤り

preflight で「branch deploy は 2 件」と報告したが、**1 ページ目しか見ていなかった**。
空ページに到達するまでページングして再集計したところ **35 件**（`deploy-preview` は別に 48 件）だった。
🔴 **一覧 API はページングして全件を数えること。**

#### 検証（read-only）

| 対象 | 結果 |
|---|---|
| E2E 固定 URL | ✅ `/` `/pricing` `/.netlify/functions/stripe-webhook` すべて **404**。POST も 404 ＝ **配信不能** |
| 本番 published deploy | ✅ **ready**・`error_message: null` |
| 本番 webhook（Live・署名なし POST）| ✅ **400 `invalid_signature`** |
| `/pricing` | ✅ 「このプランを申し込む」1 件・**¥3,980** |
| guest → `/prediction/{nankan,jra}` | ✅ **302**（fail-closed）|
| portal / checkout（未ログイン）| ✅ 両方 **401 `login_required`** |
| production env | ✅ **26 件・不変**（`STRIPE_*` 3 件も維持）|
| `allowed_branches` | ✅ `["main"]` |

**異常なし。停止条件には該当しなかった。**

#### 🔴 未実施（cleanup の残り）

| 対象 | 内容 | 実行できない理由 |
|---|---|---|
| **Stripe Test** | E2E サブスクの停止 → Customer / Test Clock / Webhook 送信先 **2 件** の cleanup | Test の `STRIPE_SECRET_KEY` 未所持・Stripe CLI 未インストール |
| **Airtable** | 確定済み **9 レコード**の削除（`Customers` / `RewardLedger`）| `AIRTABLE_API_KEY` / `AIRTABLE_BASE_ID` 未所持 |

🔴 削除対象アドレスは 5 系統（`+1` / `+test2` / `+test3` / `+test4` / **誤表記（`+` が半角スペース）**）。
🔴 **プラスタグ無しの素のアドレス（`0510apolon@…`）と本番の実会員アドレスには触れない。**

🟡 E2E URL が 404 になったため、**Stripe Test の webhook 送信先 2 件は現在 404 を返す**。
Test Mode なので実害は無いが、送信先の削除または無効化で解消する。

#### 現在地（2026-09-07 時点の記録。**その後 completed。下の節を見ること**）

Netlify / Git のみ完了。Stripe Test と Airtable が残っていた。
→ **2026-09-07 に仕様所有者が残りを実施し、全工程 completed**（次節）。

### 2026-09-07 Test Mode cleanup — ✅ **全工程 completed**

前節の残り（Stripe Test / Airtable）を**仕様所有者が実施**し、全工程が終わった。

#### 工程と実施者

| # | 工程 | 実施者 | 状態 |
|---|---|---|---|
| 1 | Netlify: Branch deploys の E2E 専用 env **5 件**削除 | Claude | ✅ 完了（検証済み・総数 26 → 21）|
| 2 | Netlify: 対象ブランチの branch deploy **37 件**削除 | Claude | ✅ 完了（残存 0・全 1,395 件を走査して確認）|
| 3 | Git: ブランチ `test/stripe-testmode-e2e-2026-09-01` 削除（local + remote）| Claude | ✅ 完了 |
| 4 | **Stripe Test**: E2E サブスク停止 → Customer / Test Clock / Webhook 送信先 2 件 | **仕様所有者** | ✅ **完了（報告）** |
| 5 | **Airtable**: テスト **9 レコード**削除（`Customers` / `RewardLedger`）| **仕様所有者** | ✅ **完了（報告）** |

🔴 **証跡の粒度に差がある。**
工程 1〜3 は本書に実測値（件数・走査総数・HTTP 応答）を残してある。
工程 4 / 5 は **仕様所有者の実施報告のみ**で、削除した record ID・件数の内訳・
Stripe オブジェクトの最終状態は本書に記録されていない。
これは Claude 側が Airtable / Stripe Test の資格情報を持たず、read-only の検証も
できなかったため。**再検証が必要になった場合はこの点に留意する。**

#### 対象外として残したもの（報告）

| 対象 | 状態 |
|---|---|
| プラスタグ無しの素のアドレス（`0510apolon@…`）| ✅ **残存**（削除していない）|
| 本番の実会員レコード | ✅ **残存**（削除していない）|
| Branch deploys の共用 env 4 件<br>（`SESSION_SIGNING_SECRET` / `AIRTABLE_API_KEY` / `AIRTABLE_BASE_ID` / `PREVIEW_PAID_KEY`）| ✅ **残存**（Claude が確認済み。他のブランチデプロイに効くため）|
| 同ブランチの **deploy-preview 48 件** | ✅ **残存**（cleanup 対象外。Claude が確認済み）|
| production / Live Mode（Product / Price / Webhook / env）| ✅ **未変更** |

#### 検証（Claude が read-only で実測できた範囲）

| 対象 | 結果 |
|---|---|
| E2E 固定 URL | ✅ **404**（配信不能）|
| 本番 webhook（Live・署名なし POST）| ✅ **400 `invalid_signature`** |
| `/pricing` | ✅ 「このプランを申し込む」1 件 |
| guest → `/prediction/{nankan,jra}` | ✅ **302**（fail-closed）|
| production env | ✅ 26 件・不変（`STRIPE_*` 3 件）|
| `allowed_branches` | ✅ `["main"]` |

🔴 **Airtable の残存件数・Stripe Test の最終状態は Claude 側で検証していない**（資格情報なし）。

#### Test Mode 環境について

cleanup により **Test Mode の E2E 環境は再現できない状態**になった。

- 固定 URL（branch deploy）は削除済み
- Branch deploys の Stripe env は削除済み（🔴 **値は再取得不能**。再開するには各サービスから再発行が要る）
- ブランチは削除済み（内容は `main` にある）

再度 Test Mode で検証する必要が生じた場合は、**環境の作り直し**（Stripe Test のキー再発行・
env 再設定・`allowed_branches` の一時変更・branch deploy の再作成）から始めることになる。

### 2026-09-07 Membership Phase の進捗表・完成条件を確定実績へ同期（docs-only）

`main`（`07e2b380`）の正本を読み直し、**すでに確定・実施済みの事実と矛盾したまま
「未確定 / 未実施」で残っていた記述**だけを直した。🔴 **仕様は変更していない。**
コード・テスト・env・本番設定には一切触れていない。

#### 直した矛盾

| # | 場所 | 直す前 | 直した後（根拠） |
|---|---|---|---|
| 1 | 本書 工程表 **M12** | 「**未実施**（高リスク境界・承認必要）」 | **完了**（本書「スキーマ移行と READ 有効化」＝列 6 追加・`RewardLedger` 作成・backfill 7 件・`MEMBERSHIP_READ_ENABLED`／「✅ WRITE 有効化」＝2026-09-01 13:28 UTC・`4cbd03f3`）|
| 2 | 本書「実装した内容（2026-09-01）」 | 「Airtable アダプタは未実装」 | 第3弾で `airtableStore.js` 実装（本書「Airtable アダプタ・移行ツール・E2E」。同節の「最新 main の取り込み」でも訂正済みと記録されていたが、この表には反映されていなかった）|
| 3 | 同上 | `priceLock.js`「再加入時は『未確定』を返す」 | 第2弾の TBD-8 確定により `resolveReentryPrice` / `REENTRY_GRACE_DAYS`=90 日を実装済み |
| 4 | `MEMBERSHIP_REWARDS.md` §10 完成条件 | `[ ] TBD-9 / TBD-10 / TBD-12 の確定` | **TBD-9 / TBD-10 は `[x]`**（§7.6 / §7.7）。**TBD-12 だけを未チェックで分離** |
| 5 | 同 §10 | `[ ] Airtable スキーマ移行の承認・実行` | `[x]`（2026-09-01 本番実施）|
| 6 | 同 §10 | `[ ] PR merge / 本番反映` | `[x]`（PR #83 → `6aa5a7c1`・production ready）|
| 7 | 同 §3 / §3.1 / §3.2 | 「数値は未確定」「再加入価格は未確定」「昇格月数は未確定」 | いずれも §7.1 で **2026-09-01 に確定済み**（TBD-2 / TBD-8）。同一文書内の自己矛盾だった |
| 8 | 同 §4 / §6.1 / §9 | 未確定リストに **TBD-9 / TBD-10** が残存 | §7.5 の正本（TBD-9 / TBD-10 は確定）に合わせ、未確定を **TBD-3b / TBD-4b / TBD-12** に統一 |
| 9 | `MEMBERSHIP_DATA_MIGRATION.md` 冒頭 / §2.9 / §3 | 「`MEMBERSHIP_WRITE_ENABLED=true` は未実施（承認待ちで停止中）」/ 手順 6・7 が 🔴 | 手順 **1〜7 すべて実施済み**（手順 6＝2026-09-01 13:28 UTC、手順 7＝2026-09-03 E2E #9 で `Type=accrual` / `Points=100` / `PeriodMonths=1` を実データで確認）|

#### 🔴 直していないもの（意図的）

| 対象 | 理由 |
|---|---|
| **M9**（景品の品目 TBD-3b / TBD-4b）・**M11**（TBD-12） | **本当に未着手**。仕様所有者の確定待ちであり、状態は正しい |
| `decisions.md`「本番に残る前提は Airtable のスキーマ移行だけになった」 | **2026-09-01 時点の ADR の Consequences**（判断時点の記録）。進捗表ではないため書き換えない |
| 「High-risk Operations Not Yet Executed」節 | 2026-07-20 タスクの記録であり、**本タスクで実行しなかったもの**を書く節。Membership Phase の進捗表ではない |
| `MEMBERSHIP_DATA_MIGRATION.md` の承認境界 | 移行は完了したが、**本番 schema 変更・本番 write の承認境界は解除しない**。文言をその趣旨へ改めただけ |
| UI に出してよい値の範囲 | TBD-9 / TBD-10 は**内部の判定ルール**であり、確定しても UI に数値として出すものではない。§4 にその旨を明記し、**表示できる訴求は増やしていない** |

#### 検証

| 検査 | 結果 |
|---|---|
| `npm run validate:archive` | ✅ 南関・中央とも正常 |
| `npm run test:membership` | ✅ **198 / 198**（fail 0）|
| `npm run build` | ✅ **exit 0**（組み込みテスト 90 / 150 / 11 / 61 / 52 / 17 / 6 / 198 / 12 / 30 すべて fail 0）|
| 変更ファイル | `docs/progress.md` / `docs/MEMBERSHIP_REWARDS.md` / `docs/MEMBERSHIP_DATA_MIGRATION.md` の **3 件のみ**（コード・env・本番設定は不変）|

### 2026-09-07 PR #109 を squash merge ＋ 本番反映（仕様所有者承認）

前節の docs-only 同期を `main` へ入れた。

| 項目 | 値 |
|---|---|
| PR | [#109](https://github.com/apol0510/keiba-intelligence/pull/109) |
| merge commit | **`9251a2be`**（squash）|
| 規模 | 3 ファイル / +88 −24（すべて `docs/`）|
| branch | `docs/membership-phase-status-sync-2026-09-07` を local + remote とも削除済み |

🔴 **GitHub の checks は検証になっていない。** `.github/workflows/*.yml`（15 本）に
`pull_request` トリガーは無く、Netlify の Deploy Preview は `allowed_branches: ["main"]` のため
**canceled になりつつ GitHub 上は SUCCESS** で返る。`main` の commit には
check-run も commit status も **0 件**付かない。
**検証根拠はローカルの `npm run build` / `npm run test:membership` の実測**である。

merge 後の本番確認（read-only プローブのみ・書き込みなし）:

| 対象 | 結果 |
|---|---|
| `/` `/pricing` `/mypage` | ✅ **200** |
| guest → `/prediction/{nankan,jra}` | ✅ **302**（fail-closed 維持）|

🟡 **この merge 実績は本 PR にまとめて記録した。** 仕様所有者の指示により、
merge 実績だけの後追い docs PR は作らない（次の実質的な更新に同梱する）。

### 2026-09-07 M9 景品の品目を確定・実装（米 / コーヒーの2択）

仕様所有者が **TBD-3b / TBD-4b** を確定した。正本は `MEMBERSHIP_REWARDS.md` **§7.8**。

#### 確定した内容

| 区分 | 条件 | 候補（**会員がどちらかを選ぶ**）|
|---|---|---|
| 交換景品 | 600 pt | 米 約300g（2合） / コーヒー豆 50g |
| 交換景品 | 1,200 pt | 米 約450g（3合） / コーヒー豆 100g |
| 継続記念品 | 12 か月 | 米 約300g / コーヒー豆 50g |
| 継続記念品 | 24 か月 | 米 約450g / コーヒー豆 100g |

仕入れは **米 15kg ¥11,000 / コーヒー豆 1kg ¥3,000** をまとめ買いし、KI 側で小分け・ラッピングする。

#### 実装（データ駆動を保った）

| 層 | 変更 |
|---|---|
| データ | `src/data/membership/rewardCatalog.json` に **8 品**（交換 4 / 記念品 4）。`status` は **`draft` のまま** |
| 制度 | `catalog.js` に `redeemableChoiceGroups()` / `milestoneChoiceGroups()` を追加。同じ `costPoints` / `milestoneMonths` の景品を**選択候補としてまとめる** |
| 制度 | `exchangeView()` に `availableChoices` を追加。`next` に **`choices`** を追加（🔴 従来の `next.item` は進捗計算用の代表で、**贈る品を決めたものではない**）|
| 表示 | `membershipView.js` の `gifts` に `availableChoices` / `milestoneChoices` を追加 |
| UI | `mypage.astro` が**候補をすべて並べる**（「どちらかお選びいただけます」）。従来は `next.item` 1 件だけを出しており、**実質こちらが品を決めて見せていた** |

🔴 **`catalog.js` は品目を知らない。** 商品名・分量は JSON のデータで、コードは
交換ライン（600 / 1,200）と節目（12 / 24）でグループ化するだけ。静的ガード **G-25** が
`lib/membership/*.js` と UI へ品目名を直書きしていないことを検査する。

#### 🔴 `valueYen` を書かなかった理由（TBD-13 として記録）

原材料原価は **米300g≈¥220 / 450g≈¥330 / コーヒー50g=¥150 / 100g=¥300** と分かっているが、
**包装資材費が未確定**である。原材料原価だけを景品価額として登録すると実態と食い違うため、
`valueYen` は **未設定のまま**にした（包装費込みの推測値も入れていない）。
`catalog.js` は `valueYen` が無くても動き、ある場合だけ ¥796 上限を検査する。

#### 🔴 カタログは `draft` のまま（production に品目は出ない）

**M11（TBD-12 発送先住所）が未確定＝実際に送れない**ため、`status: "draft"` を維持した。
`createCatalog` は `draft` を**空として返す**ので、会員には「準備中」と表示され、
品目は一切出ない。**M11 確定後に `published` へ変える**。

#### テスト（+12 件）

| 追加 | 内容 |
|---|---|
| `membership.test.mjs` +9 | 各ラインに2択がある / **候補を1つに絞らない**（自動割当にしない）/ 同じ入力なら結果が同じ（ランダムでない）/ 残高に応じてラインが開く / **ランクが変わっても必要ポイントが変わらない** / 記念品月は通常交換を止める（S-2）/ `draft` なら候補が 1 つも出ない |
| `membershipCopy.guard.test.mjs` +3 | **G-23** 品目が確定ライン（600 / 1,200・12 / 24）から外れていない・`valueYen` / `minRank` を持たない / **G-24** 各ラインに候補が 2 つ以上ある / **G-25** 品目名をコード・UI へ直書きしていない |

既存ガード「同梱カタログは draft のまま」は、`items: []` の断定を外し
**`status === 'draft'` の維持**へ改めた（品目は確定したが公開はしない、という現状に合わせた）。

#### 検証（ローカル実測。GitHub checks は根拠にしない）

| 検査 | 変更前 | 変更後 |
|---|---|---|
| `test:membership` | 198 | ✅ **210**（fail 0）|
| `test:auth` | 150 | ✅ **150**（fail 0・回帰なし）|
| `test:ai-auth` | 11 | ✅ **11** |
| `test:billing` | 61 | ✅ **61** |
| `test:stripe` | 52 / 17 / 6 | ✅ **52 / 17 / 6** |
| `npm run build` | exit 0 | ✅ **exit 0** |

#### 🔴 未実施

- 景品の**仕入れの実行**（仕様所有者）
- **TBD-12 / M11**（発送先住所）→ 確定後に `published` 化
- **TBD-13**（包装資材費・景品価額）
- production env / Airtable / Stripe / 本番 write: **一切触れていない**
- 交換の実運用に必要な `RewardRedemptions` テーブル（`MEMBERSHIP_DATA_MIGRATION.md` §2.3 案）は**未作成**

### 2026-09-07 M11 発送先住所（TBD-12）を確定・実装、カタログを published へ

仕様所有者が **TBD-12** を確定した。正本は `MEMBERSHIP_REWARDS.md` **§7.9**。

#### 確定した内容

- 申込時に**会員本人から取得**。必須は **受取人氏名・郵便番号・住所**の 3 つだけ
- 🔴 Email は **session / auth 側が正本**。クライアント入力の Email で会員を識別しない
- `RewardRedemptions` に**発送時点の snapshot** として保存。住所変更で過去行を書き換えない
- `Status` は既存案の `requested` / `approved` / `shipped` / `cancelled`
- 🔴 **発送後の自動削除・保管日数・削除 cron・住所専用テーブルは作らない**
- 次回は直近の発送先を**初期表示してよい**が、**会員が確認・修正できること**
- 退会・既存の個人情報削除契約がある場合**だけ**、それに整合させる
- **発送管理画面は作らない。** Airtable の `RewardRedemptions` を当面の発送キューとし、
  運用者が **`approved`** を見て発送し `Status` を `shipped`・`ShippedAt` を更新する

#### 実装

| 追加・変更 | 内容 |
|---|---|
| `src/lib/membership/redemption.js`（新規）| 住所の正規化・**サーバー側の再検証**・交換 ID・snapshot レコード。**I/O を持たない純関数** |
| `src/lib/membership/redeemHandler.js`（新規）| 申込処理の本体。Netlify から切り離して**テスト可能**にしてある |
| `netlify/functions/redeem-reward.js`（新規）| POST・**ログイン必須**の薄い入口。🔴 住所をログへ出さない |
| `src/lib/membership/store.js` | `readRedemptions` / `appendRedemption` を追加（disabled / read-only / in-memory すべて）|
| `src/lib/membership/airtableStore.js` | `RewardRedemptions` テーブルの読み書き。**RedemptionId で冪等** |
| `src/pages/mypage.astro` | 申込フォーム（品目の選択 ＋ 住所 3 項目）。直近の発送先を初期表示し、**会員が修正できる** |
| `src/data/membership/rewardCatalog.json` | `status` を **`published`** へ |

#### 🔴 書く順序（3 段階。2026-09-07 に片側成功を修正）

**① `requested` を積む → ② 台帳の減算を冪等に成立させる → ③ 成立したときだけ `approved`。**

🔴 **当初の実装（`5ed5da74`）には回復不能な片側成功があった**（仕様所有者の指摘）。
キューへ `requested` を作れたあと減算が失敗すると**交換行だけが残り**、
再送は既存 `RedemptionId` を見つけた時点で無条件に `already` を返していたため、
**減算が永久に再試行されなかった**。しかも当時の docs は「`requested` を見て発送」と
書いていたため、**ポイントを引かずに発送する**運用になりえた。

修正:

| 変更 | 内容 |
|---|---|
| `requested` の意味 | **申込予約**。🔴 **発送対象ではない** |
| `approved` の意味 | **減算まで成立した**＝ここで初めて発送してよい（記念品は 0 pt で成立扱い）|
| 再送時 | `approved` / `shipped` / `cancelled` → `already`。**`requested` → 減算の有無を確認して引き直し、成立したら `approved`** |
| 二重減算 | 台帳に同じ `entryId` があるかを見てから引く（**G-30**）|
| 運用 | 🔴 発送対象を **`approved` のみ**へ docs も含めて統一 |

| 失敗箇所 | 残る状態 | 会員のポイント | 回復 |
|---|---|---|---|
| ① キューへ積めない | 何も残らない | 減らない | 再送でやり直せる |
| ② 減算が失敗 | **`requested`**（発送されない）| 減らない | **再送で引き直し → `approved`** |
| ③ `approved` にできない | `requested`（発送されない）| 引かれている | 再送で `approved`（減算は冪等）|

静的ガード: **G-27**（キュー → 減算 → approved の順）/ **G-29**（`requested` を terminal にしない）/
**G-30**（既存エントリを見てから引く）。

#### 冪等性

申込ごとにクライアントが**冪等キー**（`requestId`）を 1 つ作り、
サーバーが `<email>:<itemId>:<requestId>` を `RedemptionId` にする。

- 二重クリック・再送 → 2 回目以降は **`already`** を返して**何も書かない**
- 🔴 再送の短絡は**残高を見る前**に置いた。あとに置くと、1 回目で引かれた結果
  2 回目が `insufficient_points` になり、**成功した申込が失敗として返る**（実装中に発見・修正）
- 🔴 ただし短絡は**状態を見てから**行う。無条件に `already` を返すと
  減算が失敗した申込が回復しない（上記の修正）
- 札を変えて送り直されても、**残高の再計算**が過剰交換を止める

🟡 **既知の限界**: Airtable にトランザクションが無いため、**完全同時**の 2 リクエストは
「重複なし」を同時に確認しうる（at-least-once）。`stripe-webhook` と同水準であり、
運用者が `RewardRedemptions` で重複を確認できる。

#### テスト（+30 件・`redemption.test.mjs` 新規）

| 区分 | 内容 |
|---|---|
| 住所 | 必須 3 項目 / 郵便番号の正規化 / 長すぎる入力を拒否 / 直近住所の初期表示 |
| **申告を信用しない** | client の `costPoints` / `balancePoints` / `tier` / `rank` / **`email`** を無視 / カタログ外の item を拒否 |
| **二重交換の防止** | 同じ札で 2 回・4 回送っても 1 回だけ / 札を変えても残高で止まる / **キューへ積めなければポイントを引かない** |
| 記念品 | ポイントを消費しない / 未到達を拒否 / **同じ節目を 2 回もらえない** |
| S-2 | 12 / 24 か月は通常交換を止める / 残高不明・失効では交換させない |
| **他会員分離** | 自分の履歴・住所だけが返る / 未ログインは 401 / store 無効は 503 |
| snapshot | 住所を変えても過去行が変わらない / 減算まで通れば `approved` になる |
| **片側成功からの回復** | キュー成功 → 減算失敗 → 再送で**減算が 1 回だけ成立し `approved`** / 減算失敗中は**発送対象にならない** / 減算済みの再送で**二重に引かない** / `approved`・`shipped` の再送は**何も書かない** / 回復時に残高不足なら `approved` にしない / 記念品は 0 pt のまま `approved` |

#### 検証（ローカル実測。GitHub checks は根拠にしない）

| 検査 | M9 時点 | M11 後 |
|---|---|---|
| `test:membership` | 210 | ✅ **251**（fail 0）|
| `test:auth` | 150 | ✅ **150**（回帰なし）|
| `test:ai-auth` / `test:billing` | 11 / 61 | ✅ **11 / 61** |
| `test:stripe` | 52 / 17 / 6 | ✅ **52 / 17 / 6** |
| `npm run build` | exit 0 | ✅ **exit 0**（14 スイート fail 0）|

#### 🔴 未実施（承認境界）

| # | 残件 | 理由 |
|---|---|---|
| 1 | **`RewardRedemptions` の production 作成**（§4.2）| → **2026-09-07 実施済み**（次節）|
| 2 | **PR #110 の merge / 本番反映** | → **2026-09-07 実施済み**（`85164a91`）|

production env / Airtable / Stripe / 本番 write には**一切触れていない**。

### 2026-09-07 `RewardRedemptions` を production に作成（仕様所有者が実施・Claude が read-only 検証）

#### 経緯

Claude は **production Airtable の資格情報を持っておらず**、
`netlify env:get` での取得も auto mode の classifier にブロックされた。
🔴 **回避は試みていない。** 作成手順を用意したうえで停止し、仕様所有者が実施した。

#### 実測（`npm run membership:check`・read-only）

| 検査 | 結果 |
|---|---|
| `RewardRedemptions` | ✅ **存在（0 行）** |
| 列（13）| ✅ `RedemptionId` / `Email` / `ItemId` / `ItemName` / `Kind` / `CostPoints` / `MilestoneMonths` / `Status` / `RequestedAt` / `ShippedAt` / `RecipientName` / `PostalCode` / `Address` |
| `Status` の選択肢 | ✅ `requested` / `approved` / `shipped` / `cancelled` |
| 日付列 | ✅ ISO |
| `Customers` の 6 列 | ✅ すべて「済」（**不変**）|
| `RewardLedger` | ✅ 存在・必要な列がそろっている |

**判定元は Metadata API**（`schema.bases:read`）。仕様所有者の報告と一致した。

#### 🟡 併せて観測した本番の状態（read-only・書き込みなし）

Live Mode 開始後に実データが動き始めている。

| 項目 | 2026-09-01 時点 | **今回** |
|---|---|---|
| `Customers` 総数 | 63 | **73** |
| 有料会員（backfill 対象）| 11 | **12**（設定済み 7 / `CreatedAt` あり 9 / 🔴 起点不明 **3**）|
| `RewardLedger` | 0 行 | **1 行** |

- `RewardLedger` の 1 行は、Live Mode 後の付与が動いた結果とみられる。
  🔴 **中身は確認していない**（read-only の件数のみ）。
- 起点不明 3 件は 2026-09-01 と同数で、**推測補完していない**方針のまま。
- 🔴 これらは**本タスクの成果ではなく観測**である。会員データへの書き込みは一切していない。

#### 🔴 まだ行っていないこと

- **本番での交換テスト**（実会員への write を伴うため）
- ~~**PR #110 の merge / 本番反映**~~ → **2026-09-07 実施済み**（`85164a91`）

### 2026-09-07 PR #110 を squash merge ＋ 本番反映（仕様所有者承認）— Membership Phase 完了

M9 / M11 / 本番掲載準備を `main` へ入れ、本番へ反映した。

| 項目 | 値 |
|---|---|
| PR | [#110](https://github.com/apol0510/keiba-intelligence/pull/110) |
| merge commit | **`85164a91`**（squash・2026-09-07 15:09 UTC）|
| 規模 | 17 ファイル / +2,430 −48 |
| 直前の base | `784c0310`（PR #111 の漏洩修正を含む最新 main）|
| Netlify production deploy | ✅ **ready**（`error_message` なし）|

#### 取り込みの経緯（rebase していない）

本 branch は **通常 merge を 2 回**行って最新 main を取り込んだ（🔴 rebase / reset / force push は不使用）。

| merge | 取り込んだ main | 結果 |
|---|---|---|
| `8bd02285` | `0fca64fd`（自動取込 4 件）| conflict なし。ただし **main 側の既存不具合**で `test:narrative` が 2 件 fail |
| `b6a0fd2e` | `784c0310`（PR #111 の漏洩修正）| conflict なし・**build green** |

🔴 **1 回目の build 失敗は本 PR の変更が原因ではなかった。**
2026-09-08 川崎の自動取込データに対して `attentionMarks` の実データテストが落ちており、
`main` 自体が red だった。**範囲外の不具合として修正せず記録にとどめ**、
別セッションの PR #111（`784c0310`）が main に入ったのを待って取り込み直した。

`package.json` は #110 と #111 の両方が触っていたが、
**両方の変更が併存**していることを確認した（`test:membership` に `redemption.test.mjs`、
`test:narrative` に `attentionMarkPolicy.test.mjs`）。

#### merge 前の実測（ローカル。GitHub checks は検証にならない）

`test:membership` **251** / `test:auth` **150** / `test:ai-auth` **11** / `test:billing` **61** /
`test:stripe` **52・17・6** / `test:narrative` **107** / `validate:archive` ✅ /
`npm run build` **exit 0**（14 スイート fail 0）。すべて fail 0。

差分は **#110 固有の 17 ファイルと完全一致**し、取り込みによる書き換えは無かった。

#### 本番反映後の確認（🔴 read-only・write は一切していない）

| 対象 | 結果 |
|---|---|
| `/` `/pricing` `/mypage` | ✅ **200** |
| `/terms` | ✅ 301 → `/terms/` → **200** |
| guest → `/prediction/{nankan,jra}` | ✅ **302**（fail-closed 維持）|
| `POST /.netlify/functions/redeem-reward`（未認証）| ✅ **401 `login_required`** — store へ到達しない |
| `GET` 同上 | ✅ **405 `method_not_allowed`** |

guest の `/mypage` に**漏れていないこと**も確認した。

| 検査 | 結果 |
|---|---|
| 品目名（米 / コーヒー）| ✅ 出ていない |
| 申込フォームの実体（`<form class="mp-redeem">` / `<input name="recipientName">` / `<select name="itemId">`）| ✅ **描画されていない** |
| 会員クラブのブロック | ✅ 出ていない |
| 買い目の馬番組み合わせパターン | ✅ 出ていない |
| `/pricing` の品目名 | ✅ 出ていない |

🟡 guest の HTML には `mp-redeem-form` / `recipientName` / `postalCode` という**文字列**が出るが、
これは**バンドルされたクライアント script の中のフィールド名**であり、
`document.getElementById('mp-redeem-form')` が `null` になって何も動かない。
**フォーム要素そのものは描画されていない**（上表で確認済み）。会員データ・品目・買い目は一切含まれない。

#### 🔴 実施していないこと

- **本番での交換申込**（実会員への write）
- `RewardLedger` / `RewardRedemptions` への**テスト write**
- 景品の**仕入れの実行**・**TBD-13**（包装資材費と `valueYen`）— 仕様所有者

#### Membership Phase の到達点

**M0〜M12 の工程がすべて完了**し、承認境界も解消した。
制度の実装・スキーマ・本番反映が揃い、**交換の受け皿は本番で稼働している**。
残るのは運用側の 2 件（仕入れの実行 / TBD-13）だけである。

### Membership Phase の残件（2026-09-08 整理）— 仕入れの実行 / TBD-13

制度・実装・スキーマ・本番反映は完了した。**残っているのは運用側の 2 件だけ**で、
どちらも **仕様所有者の判断**が要る。🔴 Claude は数値を決めない。

正本: `MEMBERSHIP_REWARDS.md` §7.8（品目）/ §7.5（未確定一覧）

#### 残件 A — 景品の仕入れの実行（TBD-3b / TBD-4b の実行側）

**品目は確定済み**（米 / コーヒーの2択）。残るのは**実際に仕入れて送れる状態にすること**。

| 確定していること | 値 |
|---|---|
| 仕入れ単位 | 米 **15kg ¥11,000** / コーヒー豆 **1kg ¥3,000** |
| 払い出し量（600 pt・12 か月）| 米 約300g / コーヒー豆 50g |
| 払い出し量（1,200 pt・24 か月）| 米 約450g / コーヒー豆 100g |
| 原材料原価 | 米300g≈¥220 / 450g≈¥330 / コーヒー50g=¥150 / 100g=¥300 |
| 加工 | まとめ仕入れ → **KI 側で小分け・ラッピング** |

🔴 **未定**: 仕入れ先・発注のタイミング・在庫の持ち方・小分けとラッピングの作業者と資材。

##### いつまでに必要か（実測にもとづく見積り）

**当面は発送が発生しない見込み。** 交換の最低ラインは **600 pt** で、
残高は **`RewardLedger` の支払い成功エントリからのみ**数える（`summarizeRewards`）。
付与は 100 pt / 月なので、**600 pt には支払い成功 6 期ぶんが要る**。

2026-09-07 時点の `RewardLedger` は **1 行**（read-only 実測）。
したがって現時点で 600 pt に到達できる会員は居ない。

🔴 ただしこれは**時点の観測**であり、年払い会員（1 期 = 1,200 pt 一括）が入れば
**その 1 件で 1,200 pt に到達しうる**。**「6 か月は猶予がある」と決めつけないこと。**

##### 監視すべきこと

交換の受け皿は**本番で稼働している**（カタログ `published`・交換 API は 401/200 を返す状態）。
在庫が無いまま申込が入ると、**`RewardRedemptions` に `approved` が積み上がって発送できない**。

- 見る場所: Airtable `RewardRedemptions` の **`Status = approved`**
- 🔴 `requested` は**発送対象ではない**（ポイント減算が未成立の回復待ち。§7.9）
- 確認コマンド: `npm run membership:check`（`RewardRedemptions` の状態内訳を表示する）

#### 残件 B — TBD-13（包装資材費と景品価額 `valueYen`）

| 項目 | 状態 |
|---|---|
| 原材料原価 | ✅ 判明（上表）|
| **包装資材費** | 🔴 **未確定** |
| `valueYen` | 🔴 **未設定**（`rewardCatalog.json` の全 8 品）|

##### なぜ未設定のままにしてあるか

原材料原価だけを景品価額として登録すると**実態と食い違う**ため。
🔴 **包装費込みの推測値・架空値を入れない**（`MEMBERSHIP_REWARDS.md` §7.8）。

現状の挙動: `catalog.js` は `valueYen` が **`null` なら ¥796 の検査を素通しする**
（`if (item.valueYen != null)` の中でしか検査しない）。
つまり **保守ライン S-1 の自動検査が効いていない**状態である。
🔴 **`MAX_ITEM_VALUE_YEN = 796` 自体は変更していない。**

##### 確定したら何をするか（手順）

1. `rewardCatalog.json` の各 item に `valueYen` を入れる（**¥796 以内**）
2. 🔴 **静的ガード G-23 を同時に更新する。**
   現在は `assert.equal('valueYen' in item, false)` で**不在を固定**しているため、
   値を入れると **テストが落ちる**（`membershipCopy.guard.test.mjs`）。
   これは意図した設計で、「推測値をこっそり入れる」ことを防いでいる。
3. `MEMBERSHIP_REWARDS.md` §7.5 の TBD-13 と §7.8 の記述を確定内容へ

##### 🔴 決めてはいけないこと

**景品類の価額に何を含めるか（原材料費のみか、包装・送料を含むか）は
景品表示法の解釈であり、コード内・docs で断定しない**（§9-7 / §8.2）。
必要なら専門家の確認を経ること。Claude は**言われた値を入れるだけ**にする。

#### まとめ

| # | 残件 | 誰が | いつ |
|---|---|---|---|
| A | 景品の仕入れの実行 | **仕様所有者** | 最初の `approved` が出る前 |
| B | TBD-13（包装資材費 → `valueYen`）| **仕様所有者**（必要なら専門家確認）| S-1 の自動検査を効かせたいとき |

いずれも**コード側の準備は完了**しており、値が決まれば反映するだけで足りる。

### 2026-09-08 景品交換の発送待ち監視を実装（read-only・既存アラート基盤を再利用）

残件 A（仕入れ）の見落としを防ぐため、**`RewardRedemptions` の `approved` を日次で監視**する
workflow を追加した。正本: `MEMBERSHIP_REWARDS.md` §7.9。

#### 実装

| 追加 | 内容 |
|---|---|
| `astro-site/scripts/checkRewardRedemptions.mjs` | 監視本体。**GET のみ**・列名は `airtableStore.js` の `REDEMPTION_FIELDS` を import して単一の正本に揃える |
| `astro-site/scripts/checkRewardRedemptions.test.mjs` | 不変条件 **21 件** |
| `.github/workflows/check-reward-redemptions.yml` | 日次 **9:00 JST**（cron `0 0 * * *`）＋ `workflow_dispatch` |
| `package.json` | `test:reward-alert` を追加し **`npm run build` に組み込み**（build は 14 → **15 スイート**）|

🟢 **通知基盤は新規実装していない。** 既存の `.github/scripts/send-alert-email.js` を
`EMAIL_SUBJECT` / `EMAIL_BODY` を渡して呼ぶだけ（`import-results-jra-daily.yml` と同じ形）。

#### 🔴 設計上の要点

| 要件 | 実装 |
|---|---|
| **read-only** | GET しか出さない。`POST` / `PATCH` / `PUT` / `DELETE` を書いていないことをテストで固定 |
| **fail-closed** | 資格情報なし・認証失敗・テーブル無し・列不足・`Status` 選択肢不足を **`exit 1`**。🔴 **`approved=0` として通さない**（静かに緑になると発送待ちを見落とす）|
| **通知は approved のみ** | `approved_count != '0'` のときだけ送信ステップが走る。**正常時（0 件）はメールを送らない** |
| **requested は発送対象にしない** | 判定に使わない。本文へ**参考の件数**と「発送しないこと」の注意だけ載せる |
| **個人情報を出さない** | `Email` / `RecipientName` / `PostalCode` / `Address` / **`RedemptionId`** を読まない・載せない |

🔴 **`RedemptionId` を除外した理由**: 形式が `<email>:<itemId>:<requestId>` で
**先頭にメールアドレスがそのまま入る**（`redemption.js` の `buildRedemptionId`）。
識別子に見えて実体は個人情報である。静的検査で参照を禁止した。

通知に載るのは **件数・品名・種別・ポイント・最も古い申込日**だけ。
「何を何個用意すればよいか」「どれだけ待たせているか」は分かり、個人は特定できない。
詳細は運用者が Airtable で見る。

#### テスト（21 件）

read-only（GET のみ）/ fail-closed **6 種**（資格情報なし・401・テーブル無し・列不足・
選択肢不足・取得失敗）/ エラー本文を漏らさない / `requested` だけでは通知しない /
内訳と最古日 / **通知に個人情報が入らない** / ソースの静的検査（禁止列を読まない・書き込みメソッドなし）。

#### Secrets（実行に必要なもの）

| Secret | 状態 |
|---|---|
| `AIRTABLE_API_KEY` | ✅ 登録済み（2026-09-08・**監視専用の read-only PAT**）|
| `AIRTABLE_BASE_ID` | ✅ **登録済み**（2026-09-08。当初は未登録で、仕様所有者が追加）|
| `ALERT_EMAIL` / `SENDGRID_API_KEY` / `SENDGRID_FROM_EMAIL` | ✅ 既存 |

🔴 secret 追加は承認境界のため Claude は行っていない（仕様所有者が実施）。

🟢 本番の read/write PAT は GitHub へ移していない（仕様所有者が監視専用 PAT を新規発行した）。

#### 🔴 範囲外で見つけた既存不具合（修正していない）

`astro-site/scripts/utils/workflowStaticAudit.test.mjs` が **91 件中 7 件 fail** している。

- 対象は既存の 4 workflow
  （`import-results-nankan-daily` / `import-results-jra-daily` / `auto-sync-check` / `verify-archive-sync`）
  の「checker 呼び出しで exit code を確認している」検査
- **本タスクの変更とは無関係**。新規 workflow を退避して実行しても **84/91 で同じ**だった
- 🔴 このテストは **どの npm script からも実行されていない**（`build` にも入っていない）ため、
  **通常の検証では検出されない**。`docs/progress.md` の 2026-07-20 記録では 91/91 だったので、
  その後の workflow 変更で乖離したとみられる
- 範囲外のため**修正せず記録にとどめる**

### 2026-09-08 発送待ち監視を本番で初回実行 — ✅ 正常終了・通知なし・write なし

PR #114 を merge（**`52bc3b90`**）し、`workflow_dispatch` で**手動実行して動作を確認**した。

#### 実行結果

| 項目 | 値 |
|---|---|
| run | [34194999690](https://github.com/apol0510/keiba-intelligence/actions/runs/34194999690)・**success** |
| 監視ステップ | ✅ success — `監視成功: approved 0 件 / requested 0 件` |
| **通知ステップ** | ✅ **skipped**（`approved_count != '0'` が false）＝ **メールを送っていない** |
| 所要 | 約 20 秒 |

**正常時（0 件）にメールを送らない**ことを実機で確認できた。

#### Airtable への影響（実行前後を read-only 比較）

| 対象 | 実行前 | 実行後 |
|---|---|---|
| `RewardRedemptions` | 0 行 | **0 行**（不変）|
| `RewardLedger` | 1 行 | **1 行**（不変）|
| 列・`Status` の選択肢 | 揃っている | **不変** |

🔴 **write は 1 件も発生していない**（監視は GET のみ）。

#### ログの安全性

| 検査 | 結果 |
|---|---|
| PAT / base id がログに出ていないか | ✅ なし（GitHub が **5 箇所を `***` でマスク**）|
| メールアドレス | ✅ なし |
| 受取人氏名・郵便番号・住所 | ✅ なし |

#### 監視の現在地

- **日次 9:00 JST** で自動実行される（次回から）
- `approved` が 1 件以上になったときだけ `ALERT_EMAIL` へ通知
- 取得失敗・認証失敗・スキーマ不一致は **failure(red)**。「0 件」として静かに緑にならない
- 🔴 `requested` は発送対象ではない（減算未成立の回復待ち）

これで**残件 A（景品の仕入れ）の見落としに気づける状態**になった。

### 2026-09-08 プレゼントカタログを商品カードで表示（`/mypage` のみ・データ駆動）

確定済みの景品を、会員が**事前に見られる商品カタログ**として `/mypage` に表示した。
正本: `MEMBERSHIP_REWARDS.md` §7.8（品目）/ §4（品目を出してよい場所）

#### 表示する場所

🔴 **`/mypage` の景品エリアだけ。** `/pricing` と `/terms` には品目を出さない。
静的ガード **G-31** が、`rewardCatalog.json` の**実際の品目名**を読み込んで
`/pricing` `/terms` に含まれていないことを検査する（語句のハードコードではなくデータ駆動）。

#### 実装

| 層 | 変更 |
|---|---|
| `catalog.js` | `image` の受け渡しを追加（**任意**）。実写真が用意できたら **JSON にパスを足すだけ**で差し替わる |
| `membershipView.js` | `catalog` ビューを新設（**表示専用**）。ライン別に `affordable` / `remainingPoints`、記念品別に `reached` / `monthsToGo` |
| `mypage.astro` | テキスト一覧 → **商品カード**。ライン見出し ＋ 「どれか 1 つ」の明示 ＋ カード grid |

🔴 **交換ロジック・entitlement・`RewardRedemptions`・ポイント減算条件は一切変更していない。**
`catalog` ビューは `exchangeView` の結果を書き換えず、**申込の可否は従来どおり `gifts` 側**が決める。

#### 表示の決まり

| 状態 | 見せ方 |
|---|---|
| 交換できる（`affordable`）| バッジ「交換できます」・カードは通常表示。**既存の申込フォームへ接続** |
| ポイント不足 | **カタログには出す**が `is-locked` で淡くし、バッジは「あと ◯ pt」。申し込めるとは見せない |
| 残高が不明 | `affordable=false` ＋ 「準備中」。🔴 **「あと◯pt」を推測で出さない** |
| 記念品（12 / 24 か月）| 同じカタログデータから対象商品を表示。到達で「対象です」、未到達は「あと ◯ か月」 |
| 記念品の月 | 通常交換は S-2 どおり止まる（従来の注意書きを維持）|

🔴 **`valueYen`・円換算・景品価格は表示しない。**
🔴 **`requested` / `approved` 等の運用状態はカタログへ混ぜない**（ガード G-33）。

#### 商品画像

repo を調べたところ、**実商品の写真は存在しない**（サイト用のブランド画像のみ）。
🔴 **架空の写真・別商品の写真は当てていない。** 画像未登録でもカードとして成立するよう、
プレースホルダ（🎁）で高さを確保してある。
将来 `rewardCatalog.json` の各 item に `image` を足せば、**コード変更なしで差し替わる**。

#### レスポンシブ（実測）

`buildMembershipView` の実出力と `mypage.astro` の実 CSS から静的プレビューを作り、
ブラウザで確認した（検証用。repo へはコミットしていない）。

| 幅 | 結果 |
|---|---|
| PC（1280px）| ✅ 1 ライン 2 カード。交換可能ラインは通常表示、不足ラインは淡色 ＋「あと 500 pt」 |
| mobile（≤480px の media query 適用時）| ✅ **1 カラム**へ落ち、品名が折り返さず読める |

🟡 macOS のウィンドウ最小幅の制約で **viewport を 480px 以下にできなかった**ため、
mobile は「media query の中身が正しいこと」を breakpoint を一時的に広げて確認した。
breakpoint の値（480px）そのものは実機で未確認。

🟡 `npm run dev` はこのリポジトリでは**元から起動しない**
（`netlify.toml` の base が `astro-site` から解決されず `astro-site/astro-site` を探す）。
本変更とは無関係の既存事象で、**修正していない**。

#### テスト（+15 → membership **266**）

| 追加 | 内容 |
|---|---|
| 表示ビュー 11 件 | published から描画 / **draft は 1 品も出さない** / 600・1,200 とも **2 択を 1 商品へ絞らない** / ポイント不足は出すが `affordable=false` / **残高不明なら「あと◯pt」を出さない** / 記念品の到達状況 / 運用状態を混ぜない / 価額を出さない / 画像は未登録なら null・データから渡る |
| ガード 4 件 | **G-31** 実品目名が `/pricing` `/terms` に漏れない / **G-32** `/mypage` も直書きせずカタログから描画 / **G-33** 運用状態・価額を混ぜない / **G-34** ポイント不足を交換可能に見せない |

既存の **G-25**（品目名をコード・UI へ直書きしない）は維持。

#### 検証

`test:membership` **266** / `test:auth` **150** / `test:ai-auth` **11** / `test:billing` **61** /
`test:stripe` **52・17・6** / `test:narrative` **107** / `test:reward-alert` **21** /
`npm run build` **exit 0**（15 スイート fail 0）。すべて fail 0。

guest への漏洩は、会員クラブ節そのものが `ent.authenticated` で閉じる既存構造を維持している
（未認証は「ログインが必要です」画面）。

### 2026-09-08 プレゼントカタログを本番反映 — read-only 確認済み

PR #116 を squash merge（**`840dd81f`**）し、本番へ反映した。

| 項目 | 値 |
|---|---|
| merge commit | **`840dd81f`**（2026-09-08）|
| 規模 | 6 ファイル / +481 −17 |
| Netlify production deploy | ✅ **ready**（`error_message` なし）・published も `840dd81f` |

#### 本番の read-only 確認（🔴 write は一切していない）

**A. 品目名が公開ページへ漏れていないこと**（`rewardCatalog.json` の実品目名 4 件で検査）

| ページ | 結果 |
|---|---|
| `/pricing` / `/terms/` / `/` | ✅ **4 件すべて未出現** |

**B. guest の `/mypage`**

| 検査 | 結果 |
|---|---|
| 「ログインが必要です」 | ✅ 表示（fail-closed）|
| プレゼントカタログ / `mp-cat-card` / 「交換できます」/「どれか 1 つ」 | ✅ **出ていない** |
| 会員クラブ / 品目名 | ✅ **出ていない** |

**C. PII / 価額 / 運用状態**

`valueYen` / `requested` / `approved` / `shipped` / `RecipientName` / `PostalCode` —
✅ **いずれも guest HTML に出ていない**。

**D. entitlement と交換申込条件（既存の回帰）**

| 検査 | 結果 |
|---|---|
| guest → `/prediction/{nankan,jra}` | ✅ **302**（fail-closed 維持）|
| `POST /.netlify/functions/redeem-reward`（未認証）| ✅ **401 `login_required`** |
| 同上に **itemId ＋ 住所を付けて送信** | ✅ **401**（認証が先。store へ到達しない）|
| `GET` 同上 | ✅ **405** |

**E. Airtable（read-only 比較）**

`RewardLedger` **1 行** / `RewardRedemptions` **0 行** / `Status` の選択肢そろい —
✅ **いずれも不変。write は発生していない**。

#### 🔴 本番で確認できていないこと（会員セッションが必要）

次の 3 点は **有料会員としてログインしないと描画されない**ため、
本番では未確認である。**テストでは固定済み**（`membership.test.mjs` / ガード G-31〜G-34）。

| 項目 | 本番 | テスト |
|---|---|---|
| 600 / 1,200 pt の **2 択が維持される** | 未確認 | ✅ 固定 |
| **ポイント不足の商品が交換可能に見えない** | 未確認 | ✅ 固定（`affordable=false` / `is-locked`）|
| 商品カードに PII / 価額 / 運用状態が出ない | 未確認（guest HTML では確認済み）| ✅ 固定（G-33）|

🟡 実機での会員表示の確認は、仕様所有者が有料会員でログインして行う必要がある。

#### 実商品画像

🔴 **今回の merge 条件から外した**（仕様所有者の判断）。
repo に実写真は無く、**架空の写真は当てていない**。
`rewardCatalog.json` の各 item に `image` を足せば**コード変更なしで差し替わる**構造になっている。

### 2026-09-08 カタログの本番修正 2 件（社内情報の露出 / 開閉）— PR #118・#119

本番で仕様所有者が実物を確認し、**3 件の問題**が見つかったので順に直した。

| # | 指摘 | PR | merge commit |
|---|---|---|---|
| 1 | **カードに見えない**（枠線が出ていない）| [#118](https://github.com/apol0510/keiba-intelligence/pull/118) | `6a41807c` |
| 2 | **社内情報が顧客に出ている** | [#119](https://github.com/apol0510/keiba-intelligence/pull/119) | **`f75be140`** |
| 3 | **カタログが畳めない** | 同上 | 同上 |

#### 🔴 1. カードに見えなかった（#118 / `6a41807c`）

`var(--border)` を使っていたが、**この変数はサイトに存在しない**
（正しくは `--border-color: #dbe2ea` / `global.scss:164`）。
CSS は未定義変数を参照すると **宣言ごと無効**になるため、**border が黙って消えていた**。エラーは出ない。

🔴 **merge 前の目視確認をすり抜けた理由**: 自作の検証ハーネスで `--border` を
**自分で定義してしまっていた**。実サイトのトークンを使わずに「見た目 OK」と判断したのが誤り。
以後ハーネスは `global.scss` の `:root` をそのまま読む方式にした。

- `var(--border)` → `var(--border-color)` を **6 箇所**
  （カード / サムネイル / バッジ / ライン区切り / **申込フォーム 2 箇所**）
  🔴 **申込フォームの枠線も M11 から消えていた**ので併せて直った
- カードの面を既存トークンで付与（`--bg-muted` / `--radius-md` / `--radius-pill`）
- **G-35** を追加。UI が使う `var(--x)` が `global.scss` / `BaseLayout.astro` に
  定義されているかを静的に検査する（fallback 付きは対象外）。
  わざと `var(--border)` へ戻すと **G-35 が落ちる**ことを実測で確認した。

#### 🔴 2. 商品説明に社内情報を出していた（#119 / `f75be140`）

商品説明に **「まとめ仕入れした米を KI 側で小分け・ラッピングしてお送りします。」**
と書いており、**調達方法と社内作業を会員に見せていた**。M9 でカタログを作った際に入れた文言。

- `rewardCatalog.json` の **交換品 4 件 ＋ 記念品 4 件、計 8 件の `description` を削除**
- 🔴 **勝手な宣伝文句へ置き換えていない**（商品の主張を作らない）。
  品名（`米 約300g（2合）` 等）だけで必要な情報は足りる
- 記念品の説明は見出し・バッジと重複していたため、削除でカードも読みやすくなった
- `note` に方針を明記: **顧客向け説明を入れる場合も社内の運用・原価・在庫に触れない**

**G-36** を追加。`description` に
**仕入れ / 小分け / ラッピング / 原価 / 在庫 / 発注 / 調達**
が入っていないことを静的に検査する。

#### 3. カタログを開閉できるようにした（#119 / `f75be140`）

縦に長く畳めなかったため、`<details>` / `<summary>` で開閉できるようにした（**JS 不要**）。

- 🔴 **交換できる品がある場合だけ初期 `open`**（`hasAffordableGift`）
- 🔴 **閉じていても `交換できます` バッジが `summary` に出る**ので見落とさない
- 三角マークで開閉の向きが分かる

**G-37** を追加。`details` / `summary` で畳める構造を固定する。

ガードの追随:

- **G-33** の探索起点を `<h3>` から `<details class="mp-cat">` へ
- **G-34 を強化** — 「交換できます」を出す箇所を**全数走査**し、すべてが
  `group.affordable` または `hasAffordableGift()` で守られていることを検査。
  `hasAffordableGift` が `g.affordable` から作られていることも固定

#### 変更していないもの

🔴 **表示ロジック・entitlement・交換条件・ポイント減算は一切変更していない。**
#118 は CSS のみ、#119 はカタログのデータ（`description`）と表示の開閉のみ。

#### 検証

| 検査 | 結果 |
|---|---|
| `test:membership` | ✅ **269 PASS**（fail 0）|
| `npm run build` | ✅ **exit 0**（15 スイート fail 0）|
| production published | ✅ **`f75be140` / ready**（`error_message` なし）|
| 見た目 | ✅ 実 `global.scss` のトークンで**開いた状態・閉じた状態の両方**を目視確認 |

本番 read-only 確認（🔴 **write は一切していない**）:

| 対象 | 結果 |
|---|---|
| `/` `/pricing` `/mypage` | ✅ **200** |
| guest → `/prediction/nankan` | ✅ **302**（fail-closed 維持）|
| `POST /.netlify/functions/redeem-reward`（未認証）| ✅ **401 `login_required`**（fail-closed 維持）|
| guest の `/mypage` | ✅ 品目名・**仕入れ / 小分け / ラッピング**・カタログいずれも**出ていない** |
| **Airtable** | ✅ **write なし**（read-only の確認のみ）|

#### 実商品画像

🔴 **未登録のまま**。repo に実写真は無く、**架空画像・別商品の写真は当てていない**。
`rewardCatalog.json` の各 item に `image` を足せば**コード変更なしで差し替わる**。

### 2026-09-10 `MembershipStartedAt` の backfill 2 件（仕様所有者承認・production write）

`/mypage` の会員クラブが全項目「準備中」だった件の調査から、
**根拠が取れた 2 名だけ**に起点を書いた。🔴 **`ContractPriceYen` は 1 件も触っていない。**

#### 発端: 「準備中」の内訳（read-only 監査）

| 項目 | 状態 | 原因 |
|---|---|---|
| 現在の契約価格 / 継続価格ロック | 1 / 12 | **銀行振込では一度も保存していなかった**（実装の穴 → PR #121）|
| 継続月数 / 会員ランク | 7 / 12 | `MembershipStartedAt` 未設定（← 本節の backfill）|
| KIリワード残高 | 台帳 1 行 | 仕様どおり（TBD-9: 支払い成功日起点・過去分は遡らない）|

#### 対象の選び方（🔴 CreatedAt を起点の値には使わない）

正本の起点は **支払い成功日**（TBD-9）。`CreatedAt` は**申込日**なので値に採用しない。
復元は既存実装の **`deriveConfirmedAtFromExpiration`（ExpirationDate − 契約期間）だけ**を使った。

未設定 5 名の分類:

| 会員(hash) | plan_type | 復元値 | 判定 |
|---|---|---|---|
| `f7df547a` | yearly | **2026-07-26** | ✅ 根拠あり → **書いた** |
| `4e566c51` | light | **2026-05-08** | ✅ 根拠あり → **書いた** |
| `d24693fa` | yearly | 2027-06-15 | 🔴 **未来日**（支払い成功日になりえない）→ 据え置き |
| `9ff932d0` | (空) | — | 🔴 期間不明 → 据え置き |
| `9c6dfa30` | (空) | — | 🔴 期間不明 → 据え置き |

🔴 **起点不明の 3 名は推測で埋めていない。**

#### 初回契約であることの裏付け

当初、**「`deriveConfirmedAtFromExpiration` は最新期の開始であって初回とは限らない」**
（更新済みなら起点を過少に書く）というリスクがあった。特に月額の `light` は危険と考えた。

これは **Airtable の `createdTime`**（API メタデータ。空だった `CreatedAt` **列**とは別）で解消した。

| 会員 | 復元値 | `createdTime` | 判定 |
|---|---|---|---|
| `f7df547a` | 2026-07-26 | **2026-07-26** 07:10 UTC | ✅ 同日 → 初回契約 |
| `4e566c51` | 2026-05-08 | **2026-05-08** 21:58 UTC | ✅ 同日 → 初回契約 |

`4e566c51` は `ExpirationDate` = 作成日 + 1 か月なので、**1 期のみで更新なし**とも確認できた。

#### 実施内容

| recordId | 書込前 | 書込後 |
|---|---|---|
| `recCPd0R1l6VjtMWB` | (空) | **`2026-07-26`** |
| `recnkY0n9mlmuNntQ` | (空) | **`2026-05-08`** |

🔴 **`MembershipStartedAt` の 1 列だけ**を PATCH した。
書込直前に「現在値が空であること」を再確認する中止条件を入れてある（他セッションの上書き防止）。

#### 検証（before / after の全フィールド比較）

| 検査 | 結果 |
|---|---|
| 変化した列 | ✅ **`MembershipStartedAt` のみ**（両レコードとも）|
| `PlanType` / `Status` / `AccessEnabled` | ✅ **不変** |
| **`ContractPriceYen`** | ✅ **空のまま**（触っていない）|
| `ExpirationDate` / `plan_type` / `有効期限` / `Plan` / `VenueAccess` / `PaymentMethod` / `Source` | ✅ **不変** |
| `createdTime` | ✅ 不変 |

集計: `MembershipStartedAt` 設定済み **7 → 9**。起点不明 **3 のまま**。
`RewardLedger` **1 行**・`RewardRedemptions` **0 行** はいずれも不変。

#### 表示結果（本番と同じコードで再現）

| | `recCPd0R1l6VjtMWB`（pro）| `recnkY0n9mlmuNntQ`（light）|
|---|---|---|
| 継続月数 | 準備中 → **1 か月** | 準備中 → **4 か月** |
| 会員ランク | 準備中 → **Bronze** | 準備中 → **Silver** |
| 現在の契約価格 | **準備中**（未着手）| **準備中**（未着手）|

🔴 **認可は不変**（`showBetting` はランク・継続月数を参照しない）。

#### rollback

```
PATCH .../recCPd0R1l6VjtMWB  { "fields": { "MembershipStartedAt": null } }
PATCH .../recnkY0n9mlmuNntQ  { "fields": { "MembershipStartedAt": null } }
```

書込前は両方とも**空**だったので、空に戻すだけで完全に復元できる。
影響は表示（継続月数・ランク）だけで、認可には及ばない。

#### 🔴 期限切れ Light の認可（read-only 確認のみ・変更なし）

`recnkY0n9mlmuNntQ` は `ExpirationDate` が約 3 か月前に失効しているが、
`Status: active` / `AccessEnabled: true` が Airtable に残っている。

認可は**正しく閉じる**ことを本番と同じ関数で確認した:

```
applyExpiry('light', '2026-06-08', now) → 'free'
```

`tiers.js` の `applyExpiry` が有効期限を見て free へ落とすため、買い目は見えない。**問題なし。**

🟡 ただし今回の backfill により、この会員は**会員クラブ上は Silver として表示される**
（会員クラブは `isPaid` で描画）。**認可は free、表示はランクあり**という差が残る。
本件は範囲外として**変更していない**。

#### 🔴 未実施

- **`ContractPriceYen` の backfill**（旧年払い 3 名 ＋ 今回の 2 名）。
  実請求額をレコード単位で証明できてから。
  年払いは 2026-08-30 の改定前が **¥66,000**、以降が **¥39,800**（PR #121 参照）
- 起点不明 3 名の `MembershipStartedAt`

### 2026-09-08〜09 併せて記録する merge（本節までに未記録だったもの）

| PR | 内容 | merge commit |
|---|---|---|
| [#120](https://github.com/apol0510/keiba-intelligence/pull/120) | `/mypage` 予想ページの南関表記を中央競馬と揃える（南関東 → 南関競馬 / 大井・川崎・船橋・浦和 → 南関 全4場）| `5c7bd91a` |
| [#121](https://github.com/apol0510/keiba-intelligence/pull/121) | **銀行振込の契約価格を M-1（加入時点の価格）に沿って保存する** | **`cc90661a`** |

#### PR #121 の要点（正本に残す）

`saveContractPrice` の呼び出しが `stripe-webhook.js` にしか無く、
**銀行振込では契約価格を一度も保存していなかった**（10 名が永久に「準備中」）。

契約価格を保存する条件は **次をすべて満たすときだけ**:

1. 今回の入金確認で**契約が新しく始まる**（`MembershipStartedAt` が空 → 今回立つ）
2. 起点が **価格改定日 2026-08-30 以降**（`BANK_YEARLY_PRICE_YEN=39800` は commit `3cdd0c4e` で新設。それ以前は **¥66,000**）
3. **顧客レコード自体が改定後に作られた**と証明できる（`recordCreatedAfterRevision`）
4. `plan_type` に確定額がある（**yearly のみ**）

🔴 3 が要る理由: **「`MembershipStartedAt` が空」＝「今回が初回契約」ではない。**
起点を取り逃したまま続く旧会員は、次回更新で 1・2・4 を満たしてしまい、
**旧年払い（¥66,000）へ ¥39,800 を書いてしまう**（再現済み）。
`CreatedAt` は**起点の値には使わず**、「レコードが改定前から存在したか」の fail-closed 判定にだけ使う。

🔴 `recordCreatedAfterRevision` は**実在する暦日**であることまで検査する。
形だけの検査では `2026-99-99` が「改定後」として通り、`Date.parse` 任せでは
`2026-02-31` を 3/3 へ繰り上げて受け入れてしまう。

## Final Goal

`keiba-intelligence.jp` を、**人手の日次介入なしで**運用できる状態に保つこと。具体的には:

1. 共有データ（`keiba-data-shared`）から予想・結果・特徴量が自動取込され、検証を通過した分だけ main に入る。
2. 馬単 F3・投資5点固定の商品仕様（`BET_POINT_LOGIC.md`）に沿った買い目と的中実績が、南関・JRA で同一ロジックで公開される。
3. 予想画面の 6 経路（JRA/南関 × free/light/premium）が仕様通り表示され、片肺修正による退行が起きない。
4. 仕様・進捗・設計判断が文書化され、セッションをまたいで作業を再開できる。

## Current Phase

**Phase: KI Membership / Reward 制度（会員継続制度）— 2026-09-01 着手**

ブランチ `feat/ki-membership-rewards-2026-09` / 分岐元 `b5a88d27`（origin/main）
制度の正本: **[`docs/MEMBERSHIP_REWARDS.md`](./MEMBERSHIP_REWARDS.md)**
永続化の移行案: **[`docs/MEMBERSHIP_DATA_MIGRATION.md`](./MEMBERSHIP_DATA_MIGRATION.md)**
方針決定: `docs/decisions.md`「2026-09-01 — KI を『AI競馬予想 ＋ 長期会員クラブ』と定義し、会員継続制度を新設する」

仕様所有者の確定事項:

- KI は **AI競馬予想 ＋ 長期会員クラブ**。**馬育成アプリ・KAA 型の育成ポイントは作らない**。ネイティブアプリ化もスコープ外
- 料金は現行維持（¥3,980 / 表示 ¥5,000 / 銀行振込年払い ¥39,800）。**ライトは復活させない**。会場で権限を分けない
- 新設: 継続価格ロック / 継続プレゼント / 選べるプレゼント / 長期会員優遇 /
  会員ランク（Bronze / Silver / Gold / Platinum）/ KIリワード / 継続記念品
- **ランク差はリワード・プレゼント・長期待遇に限定**。予想の精度・買い目・有料情報の質に差を付けない
- KIリワードは **Premium の継続だけで積み上がる**。現金・預金と誤認させない。換金可能にしない

### 工程

| # | 工程 | 状態 |
|---|---|---|
| M0 | 正本固定（`MEMBERSHIP_REWARDS.md` / `MEMBERSHIP_DATA_MIGRATION.md` / spec / decisions / progress） | **完了** |
| M1 | ランク・リワード・カタログ・価格ロック・永続化抽象・表示ビューの実装 | **完了** |
| M2 | テスト **71 件**（不変条件 51 ＋ 静的ガード 20） | **完了** |
| M3 | `/pricing` の二本柱化 | **完了** |
| M4 | `/mypage` の会員クラブ枠（未確定は「準備中」） | **完了** |
| M5 | 永続化の移行案・rollback 作成 | **完了**（**実行はしていない**） |
| M5.5 | PR #83 merge ＋ 本番反映 | **完了**（2026-09-01・`6aa5a7c1`）|
| M6 | **TBD-1〜TBD-8 の確定と実装** | **完了**（2026-09-01・`MEMBERSHIP_REWARDS.md` §7.1）|
| M7 | 法務（景表法）への対応 | **完了**（保守ライン内に収め、確認待ちを解消。§8）|
| M8 | **Airtable アダプタ・移行ツール・E2E** | **完了**（2026-09-01 第3弾）|
| M9 | 景品の品目の選定（TBD-3b / TBD-4b） | **完了**（2026-09-07・**米 / コーヒーの2択**。`MEMBERSHIP_REWARDS.md` §7.8。カタログは `draft` のまま）|
| M10 | **TBD-9 / TBD-10 の確定と実装** | **完了**（2026-09-01・`MEMBERSHIP_REWARDS.md` §7.6 / §7.7）|
| M11 | TBD-12（発送先住所）の確定 | **完了**（2026-09-07・`MEMBERSHIP_REWARDS.md` §7.9。交換処理・住所 snapshot・冪等性まで実装）|
| M12 | Airtable スキーマ移行・read/write 有効化 | **完了**（2026-09-01。列 6 追加・`RewardLedger` 作成・backfill 7 件・`MEMBERSHIP_READ_ENABLED` → `MEMBERSHIP_WRITE_ENABLED`（13:28 UTC・`4cbd03f3`）。本書「スキーマ移行と READ 有効化」「✅ WRITE 有効化」節）|

**工程の現在地（2026-09-07 更新 2）**: **M0〜M12 の工程はすべて完了**。
カタログは **`published`**、交換処理・住所の取得と保存・冪等性まで実装済み。

✅ **`RewardRedemptions` は 2026-09-07 に production 作成済み**（仕様所有者が実施・下記節で実測確認）。

✅ **PR #110 は merge・本番反映まで完了**（2026-09-07・`85164a91`）。
**Membership Phase の承認境界はすべて解消した。**

仕様所有者の確定待ちで残るのは **景品の仕入れの実行** と
**TBD-13（包装資材費・景品価額 `valueYen`）** だけである。
`MEMBERSHIP_READ_ENABLED` / `MEMBERSHIP_WRITE_ENABLED` は **production で有効**
（2026-09-06 の read-only 実測でも `MEMBERSHIP_WRITE_ENABLED` = 設定ありを確認。
2026-09-07 の Test Mode cleanup で削除したのは **Branch deploys スコープ**の 5 件であり、
production の env は 26 件・不変）。

### 実装した内容（2026-09-01）

| 層 | 追加・変更 |
|---|---|
| 制度 | `src/lib/membership/ranks.js`（4 ランク・閾値未設定なら判定しない） |
| 制度 | `src/lib/membership/rewards.js`（台帳集計・冪等キー・残高不足の交換を作らない） |
| 制度 | `src/lib/membership/catalog.js` ＋ `src/data/membership/rewardCatalog.json`（データ駆動・既定は draft/空） |
| 制度 | `src/lib/membership/priceLock.js`（契約時価格の保持。再加入時は当時「未確定」を返した → **第2弾で TBD-8 確定**により `resolveReentryPrice` / `REENTRY_GRACE_DAYS`=90 日を実装） |
| 制度 | `src/lib/membership/store.js`（既定 disabled の fail-closed。Airtable アダプタは当時未実装 → **第3弾で `src/lib/membership/airtableStore.js` を実装**し、`MEMBERSHIP_READ_ENABLED` / `MEMBERSHIP_WRITE_ENABLED` の段階的有効化に接続） |
| 表示 | `src/lib/membership/membershipView.js`（未確定は `pending`。認可フラグを作らない） |
| UI | `src/pages/pricing.astro` に柱2「続けるほど、会員価値が積み上がる」＋ FAQ 2 件 |
| UI | `src/pages/mypage.astro` に「KI 会員クラブ」ブロック（10 項目・未確定は「準備中」） |
| テスト | `membership.test.mjs`（51）/ `membershipCopy.guard.test.mjs`（20）。`npm run test:membership` を build に組込み |
| 文書 | `MEMBERSHIP_REWARDS.md` / `MEMBERSHIP_DATA_MIGRATION.md` 新規、`spec.md` / `README.md` / `RENEWAL_2026_08.md` の矛盾解消 |

### レビュー指摘の反映（2026-09-01・PR #83 merge 前）

仕様所有者の指摘により、**正本との明確な不一致 3 点**を修正した。仕様・TBD・auth/entitlement・
Stripe webhook・upstream 契約には触れていない。

| # | 指摘 | 対応 |
|---|---|---|
| 1 | `/mypage` に廃止済みの「穴馬レポート・優先メルマガ」が残る（`RENEWAL_2026_08.md` §6.1） | 該当行と `isPremium` を削除。静的ガード（G-10 / G-11）で再混入を禁止 |
| 2 | 特典履歴が pending でも「まだ受け取られた特典はありません」と言い切る | **pending → 「準備中」／ ready かつ 0 件 → 「まだありません」**に分離。ビュー側と描画順の両方をテストで固定 |
| 3 | `docs/spec.md` §3 の「決済ゲートウェイの実装／現行は銀行振込自動化」が Stripe 正本と矛盾 | 「**決済処理そのもの**（カード情報の保持・与信・請求実行・請求額の決定）は Stripe が行う」へ改稿。請求額の正本が Stripe の Price であること、銀行振込年払いが別経路として併存することを明記 |

**指摘 2 の理由**: 台帳が読めていない状態（付与設定未確定 / store 無効）で「まだありません」と
言い切ると、**受け取り済みの特典を「無い」と伝える**おそれがある。未取得と 0 件は別物として扱う。

テストは 67 件 → **71 件**（不変条件 51 ＋ 静的ガード 20）。

### 本番反映（完了・2026-09-01）

PR #83 を `main` へ squash merge し、本番へ反映した。

| 項目 | 値 |
|---|---|
| PR | [#83](https://github.com/apol0510/keiba-intelligence/pull/83) |
| merge commit | `6aa5a7c1`（2026-09-01 04:20 UTC・squash）|
| 規模 | 2 コミット / 20 ファイル / +2,975 −27 |
| Netlify | production ready（反映を実測で確認）|

🟢 **環境変数の追加は不要だった。** 会員クラブは既定 fail-closed で動くため、
`MEMBERSHIP_WRITE_ENABLED` / `KI_RANK_THRESHOLDS` / `KI_REWARD_ACCRUAL` は
**未設定のままでよい**（未設定＝「準備中」表示）。
2026-08-31 の `SESSION_SIGNING_SECRET` のような反映前ブロッカーは無い。

#### 反映後の実測（本番・未認証）

| 検査項目 | 結果 |
|---|---|
| `/pricing` 柱2「続けるほど、会員価値が積み上がる」 | 表示（1件）|
| ランク梯子 Bronze / Silver / Gold / Platinum | 各2件（梯子＋説明）|
| 継続価格ロック / 選べるプレゼント / 準備中 | 2 / 1 / 2 件 |
| 「現金・預金ではなく」の注記 | 2 件（`/pricing` 本文 ＋ FAQ）|
| 価格表示 ¥5,000 / ¥3,980 / ¥39,800 | 各1件 |
| 廃止済み（穴馬レポート・優先メルマガ・¥88,000・¥66,000・¥12,000・¥6,600）| **すべて 0 件** |
| `/mypage`（未認証）| ログイン案内のみ。会員クラブは描画されない |
| `/prediction/nankan`（未認証）| **買い目 0 件**・`pro-user-only` 0 件・印の列 0 件・馬柱 1,064 行（正常）|

`/prediction/nankan` の `◎` 16 件はすべて **meta description と
「無料会員で見られます」の案内文**であり、印の露出ではない（本文中の実際の印は 0）。
2026-08-28 の認可是正（監査 A-1）に回帰は無い。

### 制度の数値を確定（2026-09-01・第2弾）

仕様所有者が TBD-1〜TBD-8 を確定した。**正本は `docs/MEMBERSHIP_REWARDS.md` §7.1**（重複させない）。
要点のみ:

| 項目 | 確定値 |
|---|---|
| 付与 | **100 pt / 月**（ランク倍率は当面なし）|
| 昇格 | **0 / 3 / 12 / 24 か月** |
| 交換 | **600 pt / 1,200 pt** の 2 段階 |
| 景品の上限 | **1 点 ¥796 以内** |
| 記念品 | **12 / 24 か月**。通常交換と同月に重ねない |
| 失効 | 契約中は失効なし／**解約後 90 日** |
| 再加入 | **90 日以内**ならポイントと旧価格ロックを復活 |
| 年払い ¥39,800 | 対象。**12 か月相当**（1,200 pt 一括）|
| 上位ランク優遇 | ポイント倍率ではなく**選べる景品・記念品等の待遇** |

#### 🟢 法務確認の待ちを解消した

¥796 は **月額 ¥3,980 の 10 分の 2**、すなわち総付景品の限度額を
**「取引価額＝月額」という最も厳しい読み方**で計算した値である。
ここに収めておけば年額で読んでも当然に収まるため、
**取引価額の解釈を確定させる作業そのものが不要**になった。

- 旧 §8 の L-1〜L-9（確認待ち 9 件）は、**保守ライン S-1〜S-4 の維持**に置き換わった。
- 確認が必要になるのは「¥796 を超える景品を出す」「抽選・先着を入れる」等、
  **保守ラインを外れる判断をしたとき**だけ（§8.2）。
- 残る継続的な確認は **決算期のポイントの会計処理（税理士）**のみ。

#### 🟢 環境変数の追加も不要

確定値は **コードの定数**として実装した（env 設定を要求しない）。
`KI_RANK_THRESHOLDS` / `KI_REWARD_ACCRUAL` は上書き用に残してあるが、**未設定で正しく動く**。
🔴 上書きが壊れているときは**確定値へ黙って戻さず**ランク・残高を出さない（fail-closed）。

#### 実装

| ファイル | 追加した定数・挙動 |
|---|---|
| `ranks.js` | `RANK_THRESHOLDS`（0/3/12/24）。壊れた上書きは `RANK_THRESHOLDS_UNSET` へ倒す |
| `rewards.js` | `MONTHLY_POINTS=100` / `ACCRUAL`（倍率 null）/ `ANNUAL_TERM_MONTHS=12` / `GRACE_DAYS=90` / `resolvePointsStatus` / `buildAnnualAccrualEntry` |
| `catalog.js` | `REDEMPTION_TIERS`(600/1200) / `MILESTONE_MONTHS`(12/24) / `MAX_ITEM_VALUE_YEN=796` / `isMilestoneMonth` / `blockedByMilestone` |
| `priceLock.js` | `REENTRY_GRACE_DAYS=90` / `resolveReentryPrice` が実際に判定するようになった（旧: 常に「未確定」）|
| `membershipView.js` | `RANK_LADDER` に昇格月数、`CONFIRMED`、猶予・失効の状態を追加 |
| `/pricing` | ランク梯子に月数、訴求とFAQに確定値、有効期限のFAQを追加 |
| `/mypage` | 猶予中の案内、記念品の月の案内、確定値の注記 |

テストは 71 件 → **100 件**（不変条件 76 ＋ 静的ガード 24）。

### Airtable アダプタ・移行ツール・E2E（2026-09-01・第3弾）

#### 本番の read-only 監査（書き込みなし）

`npm run membership:check` を本番 Airtable に対して実行した。**実データの詳細は
`docs/MEMBERSHIP_DATA_MIGRATION.md` §0 が正本**（重複させない）。要点:

- `Customers` **63 件** / 有料 **11 件**（pro 7・light 4）、**全件が銀行振込**
- **Stripe 由来の会員は 0 件**（本番 env に `STRIPE_*` が未設定のため）
- 追加が必要な **6 列すべて未作成**、`RewardLedger` も未作成
- backfill 可能 **8/11**、🔴 **起点不明 3/11**（手動確認が必要）

#### 実装

| ファイル | 役割 |
|---|---|
| `src/lib/membership/airtableStore.js` | Airtable アダプタ。**未知フィールド(422)/テーブル無し(404,403)を検出したら以後書きに行かない**。読み取りは `null` を返し「0 件」と誤認させない |
| `src/lib/membership/store.js` | 段階的有効化。フラグ無し=disabled → `MEMBERSHIP_READ_ENABLED`=読むだけ → `MEMBERSHIP_WRITE_ENABLED`=読み書き |
| `scripts/membershipMigration.mjs` | `--check`（read-only 監査）/ `--dry-run`（既定）/ `--apply`（🔴 3 条件が揃わなければ実行しない）|
| `netlify/functions/stripe-webhook.js` | 契約価格・解約日の記録。**フラグ付き・別リクエスト・失敗は握りつぶす** |

🔴 **webhook のプラン付与には一切混ぜていない。**
列が無い環境で混ぜると Airtable が **リクエストごと 422** を返し、
**有料会員のプラン付与まで巻き添えで落ちる**。別リクエストにして失敗を握りつぶす設計にした。

#### E2E（外部 I/O なし・本物の関数）

`membershipE2E.test.mjs`（17 件）で会員の一生を通した。

| 経路 | 結果 |
|---|---|
| Stripe 月額 開始 → 権限が開く → 契約価格を保存 | ✅ `showBetting=true` / ロック ¥3,980（正規 ¥5,000 より安い）|
| 毎月付与 → 3 か月 Silver → 6 か月 600pt で小の品 | ✅ 次は大の品まであと 600pt |
| 交換 → 残高が減り履歴に残る / 同じ交換 ID の再送 | ✅ 二重に引かれない |
| 残高超過の交換 | ✅ 作らない（マイナス残高にならない）|
| 12 か月 → Gold / 記念品の月は通常交換を止める | ✅ `blockedByMilestone`。翌月は Gold 限定品も選べる |
| 解約直後 → 買い目は閉じ、印は残る。ポイントは 90 日保持 | ✅ `grace` |
| 90 日以内の再加入 | ✅ ポイント復活・**旧 Price ID** を Checkout に使う |
| 90 日超過 | ✅ ポイント失効・新価格 |
| 境界（ちょうど 90 日）| ✅ ポイントと価格ロックが**同時に**切れる |
| 銀行振込 年払い ¥39,800 | ✅ 1,200pt 一括・同じ期の再処理で二重付与なし・Gold 到達 |

| 安全性 | 結果 |
|---|---|
| 台帳が読めない | ✅ 残高を 0 と言わない（`pending`）|
| 継続月数が不明 | ✅ ランクを出さない（Bronze へ倒さない）|
| 他会員混入 | ✅ 冪等キーに email を含むので別会員として扱う |
| 一方の解約の波及 | ✅ 他方は `ready` のまま |
| 認可の回帰（guest / free / premium）| ✅ 変化なし |
| 署名鍵なし | ✅ guest（会員クラブも出ない）|
| ランクを認可に使っていない | ✅ ビューに `showBetting` を作らない |

アダプタ側（`airtableStore.test.mjs` 13 件）: 422/404/403 で書かない・冪等・
**既存列（PlanType/Status/AccessEnabled）へ書かない**・email で必ず絞る・
Airtable のエラー本文を返さない・例外を投げ返さない。

Stripe 側（`stripeWebhook.test.mjs` に 2 件追加）: フラグ無しでは membership の列を書かない /
**フラグを立てても列が無ければプラン付与は成功する**。

テストは membership 100 → **131 件**、stripe 41 → **43 件**。

#### 最新 main の取り込み（2026-09-01）

PR #85 が `a8298dd2` として main へ squash merge されたあと、
**`origin/main` を本ブランチへ通常 merge した**（🔴 rebase はしていない）。

| 項目 | 値 |
|---|---|
| merge commit | `5b77b119`（親 2 つ: `6e31f494` ＋ `a8298dd2`）|
| 競合 | `docs/MEMBERSHIP_DATA_MIGRATION.md` / `docs/progress.md` の 4 か所 |
| 解決方針 | いずれも本ブランチ側（新しい記述）を採用。併せて main 側に残っていた古い記述を整理 |

古い記述の整理:

- 「Airtable アダプタは実装していない」→ **実装済み**へ
- 「本番 env に必要なのは `MEMBERSHIP_WRITE_ENABLED` だけ」→ **段階的有効化の 2 フラグ**へ
- rollback 表の手順番号を、読み取り有効化の追加に合わせて振り直し

merge 後に `main` との差分が **本 PR 固有の 12 ファイル（+1,391 / −35）** だけであることを確認し、
`npm run build` を再実行して全通過した。

#### TBD-9 / TBD-10 の確定と実装（2026-09-01）

| # | 確定内容 |
|---|---|
| TBD-9 | 継続月数の起点は **支払い成功日**（Stripe＝初回支払い成功／銀行＝入金確認日）。既存は根拠のある分だけ backfill、**起点不明 3 件は推測も 0 か月補完もしない** |
| TBD-10 | 支払い失敗時も **認可の猶予挙動は変更しない**。**継続月数と付与だけ**を支払い成功まで保留し、再決済成功で **1 回だけ**反映。未払いのまま終了した期間には付与しない |

🔴 **実装の要点は「付与をカレンダーではなく支払い成功イベントで駆動する」こと。**
`invoice.payment_succeeded` で台帳へ 1 期ぶん積み（冪等キー＝invoice id）、
`invoice.payment_failed` では **何も積まない**。これにより
「失敗期間には付かない」「再試行成功で 1 回だけ付く」「未払い終了なら付かない」が構造的に成立する。
継続月数も同じ台帳から数える（月額 1 期＝1 か月 / 年払い 1 期＝12 か月）。

追加した関数: `buildPaidPeriodEntry` / `tenureMonthsFromLedger` / `resolveTenureMonths` /
`elapsedMonthsSince`（台帳が始まる前の既存会員のための後方互換）。

**認可とリワードの分離をテストで固定した**:

| 検査 | 内容 |
|---|---|
| 静的ガード | `rewards.js` が認可の概念（`entitlement` / `canSeeBetting` / `AccessEnabled` / `PlanType`）を参照しない |
| 静的ガード | `auth/*` がリワードの概念（`ledger` / `accrual` / `Reward` / `tenure`）を参照しない |
| 静的ガード | `payment_failed` の分岐が `Status` だけを触り、**付与を呼ばない** |
| 静的ガード | `payment_succeeded` の分岐が **`applyPlan` を呼ばない**（付与だけ） |
| webhook テスト | payment_failed: 認可は変わらず（買い目は開いたまま）付与の書き込みも起きない |
| webhook テスト | payment_succeeded: 認可を一切変えない |
| webhook テスト | 同じ invoice の再送で二重処理しない |
| E2E | 失敗期間は月数もポイントも増えない → 再決済成功で 1 回だけ反映 → 再送で増えない |
| E2E | 未払いのまま解約 → その期間は付与されず、既存分は 90 日保持 |
| E2E | 起点も台帳も無ければ `pending`（**Bronze へ倒さない**）|

#### 付与の fail-closed 強化と入金日の復元（2026-09-01・レビュー指摘）

| # | 指摘 | 対応 |
|---|---|---|
| 1 | 請求間隔が判定不能なとき月額へ fallback していた | 🔴 **付与しない**（`day`/`week`/未知/`interval_count` 不正はすべて保留）。`interval_count` を掛けるので四半期払いは 3 か月ぶんとして数える |
| 2 | 付与日時に `Date.now()` を使っていた | 🔴 Stripe の **`status_transitions.paid_at`** を正本にし、無ければ **保留**。契約価格は `session.created`、解約日は `event.created` を使う |
| 3 | 遅延再送の検証が無かった | E2E に「遅延して届いても付与日時は実際の支払い時刻」「順序入替＋再送でも二重付与なし」「間隔・時刻が無ければ付与エントリを作らない」を追加 |
| 5 | 既存 8 件の入金日を手作業へ回していた | 🔴 **KI 内のコードから復元**（下記） |
| 追加 | `interval_count` 欠落を 1 で補完していた | 🔴 **補完しない**（欠落・非整数・0 以下はすべて付与保留）。実際が四半期・半年払いだった場合に**過少なまま確定**するため。静的ガードで補完の再混入を禁止 |

🟢 **入金確認日は推測ではなく復元できた。**
`send-payment-confirmation-auto.js` が **入金確認時に** `ExpirationDate = その日 + 期間` を
書いているため、`ExpirationDate − 期間` で入金確認日が戻る。
採用条件は「期間が確定できる」「逆算値が未来でない」「申込日の 0〜60 日後に収まる」の 3 つすべて。

本番 dry-run（read-only）の実測: **逆算で根拠が取れた 7 件 / 手動確認 1 件 / 起点不明 3 件**。
→ **手作業は 8 件 → 4 件**。残り 4 件は空のまま（画面は「準備中」）。

`buildPaidPeriodEntry` は `periodMonths` の **既定値を廃止**した
（省略・不正なら付与しない＝月額へ丸めない）。

### スキーマ移行と READ 有効化（2026-09-01・**本番実施済み**）

仕様所有者の承認を得て、`docs/MEMBERSHIP_DATA_MIGRATION.md` §4 の手順 1〜5 を本番で実施した。
🔴 **`MEMBERSHIP_WRITE_ENABLED` は設定していない**（手順 6 の直前で停止）。

#### 前提: PAT の scope 追加

当初の PAT は **データ read/write のみ**で `schema.bases:*` を持たず、
列・テーブルの作成が **403** で実行できなかった。
仕様所有者が既存 PAT へ `schema.bases:read` / `schema.bases:write` を追加して解決した
（**トークンの値は変わっていない**ので、本番の他機能への影響はない）。

#### 実施結果

| # | 操作 | 結果 |
|---|---|---|
| 1 | `Customers` へ 6 列追加 | ✅ `MembershipStartedAt` / `CancelledAt` / `ContractPriceYen` / `ContractPriceId` / `ContractCurrency` / `ContractStartedAt` |
| 2 | `RewardLedger` 作成 | ✅ `tblsCzWPnKzhwWqEY`。列: EntryId / Email / Type / Points / OccurredAt / **PeriodMonths** / SourceRef / Note |
| 3 | PAT 権限確認 | ✅ 新テーブルのデータ read も 200（403 は解消）|
| 3' | `npm run membership:check` | ✅ 6 列すべて「済」・台帳「存在（0 行）」・必要な列がそろっている |
| 4 | backfill | ✅ **7 件**（逆算で根拠が取れた分のみ）|
| 5 | 残り 4 件 | ✅ **空欄のまま**（1 件は `ExpirationDate` なし／3 件は逆算不可）|

🔴 **`--check` が列を実データから推定していたため、列作成直後に「未」と誤判定した。**
schema が読めるようになったので **Metadata API を優先**するよう修正した
（列を作った直後は全レコードが空で、実データからは見えないため）。

`RewardLedger` に `PeriodMonths` を追加した（月額=1 / 年払い=12 を台帳に保持し、
継続月数を支払い済み期間から数えるため）。

#### 手順 6: 意図しない変更が無いことの検証（backfill 前後の全件差分）

| 検査 | 結果 |
|---|---|
| レコード数 | 63 → 63（増減なし・追加/削除ゼロ）|
| 変更された列 | **`MembershipStartedAt` の 7 件のみ** |
| `PlanType` / `Status` / `AccessEnabled` | ✅ **不変** |
| `Email` / `VenueAccess` / `ExpirationDate` / `有効期限` / `CreatedAt` / `Plan` / `plan_type` / `PaymentMethod` / `Source` | ✅ **不変** |
| 分布 | `PlanType` free-registered 52 / pro 7 / light 4、`Status` active 57 / pending 6、`AccessEnabled` true 57 / 空 6（いずれも監査時と同一）|

#### 手順 7: `MEMBERSHIP_READ_ENABLED=true`

production context へ設定し、**再デプロイして反映**した（Netlify の env はデプロイ時に注入される）。
`MEMBERSHIP_WRITE_ENABLED` は **未設定のまま**。

#### 手順 8: 本番 read-only E2E（実会員の署名 Cookie を使用）

| 対象 | 会員クラブ | 継続月数 | ランク | 残高 / 今月 | 契約価格・ロック |
|---|---|---|---|---|---|
| 起点あり（light・起点 2026-05-08）| ✅ 表示 | **3 か月** | **Silver** | 0 pt / 0 pt | 準備中 |
| 起点なし（pro）| ✅ 表示 | **準備中** | **準備中** | 0 pt / 0 pt | 準備中 |
| Airtable に無い free 会員 | ✅ 表示 | 準備中 | 準備中 | 0 pt / 0 pt | —（無料は対象外）|
| 未認証（guest）| **描画されない** | — | — | — | — |

- 🔴 **起点が無い会員が Bronze へ倒れていない**（「準備中」のまま）＝ 意図どおり。
- 残高が「0 pt」なのは **台帳が読めていて実際に 0 行**だから（`pending` ではない）。
- 契約価格が「準備中」なのは Stripe 会員がまだ 0 人で `ContractPrice*` が空のため。
- **他会員混入なし**: 会員ごとに別の値（3 か月/Silver と 準備中）が出ている。

#### 認可の回帰（`/prediction/nankan`・本番実測）

| tier | 印 | AI結論 | 馬柱行 |
|---|---|---|---|
| guest | **0** | **0** | 1,064 |
| free | 251 | **0** | 1,064 |
| 有料（light / premium）| **0** | **1** | 1,064 |

仕様どおり（R-8: 有料は印を出さず、AI 結論と買い目で結論を示す）。**回帰なし**。
買い目は有料の抽出パネル側で描画されるため、サーバー HTML 上の
`\d+-\d+(\.\d+)+` パターンは有料でも 0 件になる（guest の露出検査はこの点で有効）。

#### 手順 8': Airtable への書き込みが増えていないこと

READ 有効化＋本番アクセス後に再検査:

- レコード数 63（不変）／backfill 以降に変わった列は **`MembershipStartedAt` 7 件のみ**
- **`RewardLedger` 0 行**（付与はまだ動いていない）
- `PlanType` / `Status` / `AccessEnabled` の分布は監査時と同一

#### rollback の現在地

| 段階 | 現状 | 戻し方 |
|---|---|---|
| 列・テーブル追加 | 実施済み | **何もしなくてよい**（フラグを外せば読まれない）|
| backfill 7 件 | 実施済み | `MembershipStartedAt` を空に戻す（既存列は触っていない）|
| `MEMBERSHIP_READ_ENABLED` | **設定済み** | env を削除して再デプロイ → 表示が `pending` に戻るだけ |
| `MEMBERSHIP_WRITE_ENABLED` | 🔴 **未設定（停止中）** | — |

🔴 **どの段階でも `PlanType` / `Status` / `AccessEnabled` を書き換えない。**

### 銀行振込の入金確認を会員継続制度へ接続（2026-09-01）

既存経路の調査結果（正本）:

```
/apply（yearly ¥39,800 のみ）
  → bank-transfer-application.js が Status='pending' / AccessEnabled=false で作成
  → 入金を確認して Airtable の Status を active にする
  → Automation が send-payment-confirmation-auto.js を叩く
     1. レコード取得 → 2. 二重送信チェック（PaymentEmailSent）
     → 3. メール送信 → 4. PaymentEmailSent / AccessEnabled / ExpirationDate を更新
```

**手順 4 のあとに手順 5（会員継続制度への反映）を追加**した。

| 要件 | 実装 |
|---|---|
| 入金確認日を起点にする | 手順 5 の実行時刻を `MembershipStartedAt` に書く。🔴 **初回だけ**（更新で動かさない）|
| 支払い済み期間だけ反映 | `plan_type` から期間を決めて 1 期ぶん積む。入金確認が起きた期だけ |
| 年払いは 12 か月・1,200pt | `BANK_PLAN_TERM_MONTHS.yearly = 12` |
| 判定不能なら付与しない | `lifetime` / 未知 / 未設定 / 有効期限なし → **付与しない**（月額へ丸めない）|
| 二重付与しない | 冪等キー `bank:<recordId>:<その期の有効期限>`。やり直しても同じ期限＝同じキー |
| 既存経路へ波及させない | **別リクエスト**・フラグ付き・**例外を握りつぶす**。応答は 200 のまま |
| 認可を変更しない | `AccessEnabled` / `Status` / `PlanType` を読み書きしない |

🔴 **`BANK_PLAN_TERM_MONTHS` は `calculateExpirationDate` と同じ規則**にしてある。
片方だけ変えると **有効期限と継続月数が食い違う**ため、テストで一致を固定した。

#### 🔴 レビューで見つけた欠落バグと修正

**旧構造では、Step 1〜4 が成功したあと Step 5（membership）だけが一時的に失敗すると、
再実行しても Step 2 の早期 return で Step 5 へ到達できず、リワードが永久に欠落した。**

修正:

- Step 2 の **早期 return を撤去**し、`alreadyConfirmed` フラグで分岐する。
  - 🔴 メールの再送は**引き続き禁止**（Step 3 をスキップ）
  - 既存列の更新（Step 4）も**やり直さない**
  - **Step 5 だけ**を再試行する
- 再実行時の入金確認日は **`ExpirationDate − 期間` から復元**する
  （`deriveConfirmedAtFromExpiration`）。
  🔴 **現在時刻で代用しない**。数日後の再実行で起点と付与日時が実際の入金日とずれるため。
- 冪等キーは有効期限由来なので、初回と再実行で**同じキー**になる＝二重付与しない。
- 期間が判定できない場合は **回復もしない**（起点も書かない）。現在時刻へ倒さない。

新規テスト `bankTransfer.test.mjs`（24 件）:
期間判定の fail-closed / 起点は入金確認日（申込日ではない）/ 更新で起点を動かさない /
年払い 12 か月・1,200pt / **再実行・メール再送で台帳が増えない** /
翌期の更新は別の期として 1 回だけ / 他会員混入なし /
既存の Step 4 に membership の列を混ぜない / membership は Step 4 のあとに呼ぶ /
`bankTransfer.js` が認可の概念を持たない。

membership 153 → **177 件**。

### 🔴 WRITE 有効化の失敗と原因（2026-09-01・**未遂**）

`MEMBERSHIP_WRITE_ENABLED=true` を production に設定して再デプロイしたところ、
**Netlify のビルドが 2 回連続で失敗**した（exit 2）。指示に従いフラグを削除して
再デプロイし、green に復帰させた。**本番の会員データは一切変わっていない。**

#### 原因（自分で書いたテストの設計ミス）

`stripeWebhook.test.mjs` に

```js
assert.equal(process.env.MEMBERSHIP_WRITE_ENABLED, undefined, '前提: フラグは未設定');
```

と書いていた。**`npm run build` は本番 env を注入した状態で走る**（Netlify）ため、
フラグを立てた瞬間にこのテストが落ち、**ビルドごと失敗**した。
加えて、既定の挙動（membership を書かない）を検証する他のテストも
ambient のフラグに引きずられて 9 件失敗する状態だった。

🔴 **教訓: ビルド時に走るテストは、本番 env のフラグに依存してはいけない。**

#### 修正

| 対象 | 修正 |
|---|---|
| `withWriteFlag(value, fn)` を新設 | 保存 → 設定/削除 → `try/finally` → **元の値を復元** |
| `beforeEach` | 各テスト開始時に**明示的に未設定へ揃える**（ambient に引きずられない） |
| `after` | ファイル終了時に **ambient の値を復元**（単純 delete で終わらせない） |
| 「未設定」を見るテスト | ambient の前提をやめ、テスト内で未設定を作ってから検証 |
| 「true」を見るテスト | `withWriteFlag('true', ...)` を使い、必ず復元 |

追加テスト: 「ambient が true / undefined のどちらでも結果が変わらない」
「例外が出ても ambient を復元する」。

静的ガード（`membershipCopy.guard.test.mjs`）:

| # | 内容 |
|---|---|
| G-20 | テストが「フラグが未設定であること」を **ambient の前提にしない** |
| G-21 | env を書き換えるテストは **保存 → 復元**する（単純 delete で終わらない） |
| G-22 | `stripeWebhook.test.mjs` が `beforeEach` で既定へ揃え、`after` で ambient を戻す |

G-22 は、`beforeEach` のリセットを外すと落ちることを実測で確認した。

#### 検証マトリクス（ローカル実測）

| | `test:stripe` | `test:membership` | `test:auth` | `npm run build` |
|---|---|---|---|---|
| フラグ未設定 | ✅ 53 | ✅ 180 | ✅ 96 | ✅ exit 0 |
| `MEMBERSHIP_WRITE_ENABLED=true` | ✅ 53 | ✅ 180 | ✅ 96 | ✅ exit 0（2 回連続）|

🟡 なお、`npm run build` で 1 度だけ Node の test runner が
`Unable to deserialize cloned data` で落ちた（アサーション失敗ではない一過性の IPC エラー）。
再実行 2 回とも exit 0 のため、修正内容とは無関係と判断した。

#### この間の本番状態

- `MEMBERSHIP_WRITE_ENABLED`: 設定 → **削除済み**（現在は未設定）
- `MEMBERSHIP_READ_ENABLED`: 設定のまま（変更なし）
- Customers **63 件・変化した列なし** / `MembershipStartedAt` **7 件** / `RewardLedger` **0 行**
- 🔴 **テスト会員・実会員への人工的な write は行っていない**

### ✅ WRITE 有効化（2026-09-01 13:28 UTC・**完了**）

テストの env 依存を修正（PR #89・`4cbd03f3`）したうえで再実行し、**ビルド green で有効化できた**。

| 項目 | 値 |
|---|---|
| 有効化時刻 | **2026-09-01 13:27:34 UTC**（env 設定）／ **13:28:48 UTC**（デプロイ published）|
| デプロイ | `4cbd03f3` production **ready** |
| `MEMBERSHIP_READ_ENABLED` | 設定あり |
| `MEMBERSHIP_WRITE_ENABLED` | **設定あり（有効）** |

#### `membership:check`（有効化後）

- Customers の 6 列すべて **✅ 済**（判定元: Metadata API）
- `RewardLedger` **✅ 存在（0 行）**・必要な列がそろっている

#### 有効化だけで会員データが変化していないこと

| 検査 | 結果 |
|---|---|
| Customers | **63 件**（追加・削除なし）|
| 変化した列 | **なし** |
| `MembershipStartedAt` | **7 件のまま** |
| `RewardLedger` | **0 行のまま** |
| `PlanType` / `Status` / `AccessEnabled` | free-registered 52・pro 7・light 4 ／ active 57・pending 6 ／ true 57・空 6（すべて不変）|

🔴 **人工的な write（テスト会員・実会員）は一切行っていない。**
台帳が 0 行なのは正しい状態で、**次の実際の銀行振込入金確認から自動記録される**。

#### 認可の回帰（本番実測・実会員の署名 Cookie）

| tier | 印 | AI結論 | 買い目パネル |
|---|---|---|---|
| guest | **0** | **0** | 12 |
| free | **271** | **0** | 12 |
| 有料（light / premium）| **0** | **1** | 37 |

仕様どおり（R-8: 有料は印を出さず AI 結論で示す）。**回帰なし**。

🟡 検査中に `mark-cell` というクラス名で数えて free の印が 0 に見えたが、
実際のクラス名が異なるだけだった（`mark` を含むクラスは free で 271・guest/有料で 0）。
◎○▲△ の実体数でも裏を取り、**回帰ではない**ことを確認した。

#### 会員クラブの表示（他会員混入なし）

| 対象 | ランク | 継続月数 | 残高 | 契約価格 |
|---|---|---|---|---|
| 有料・起点あり（2026-05-08）| **Silver** | **3 か月** | 0 pt | 準備中 |
| 有料・起点なし | 準備中 | 準備中 | 0 pt | 準備中 |
| free（Airtable に無い）| 準備中 | 準備中 | 0 pt | — |
| guest | 会員クラブ**非描画** | — | — | — |

会員ごとに異なる値が出ており、**混入なし**。起点不明の会員が **Bronze へ倒れていない**。

#### rollback

| 段階 | 現状 | 戻し方 |
|---|---|---|
| 列・テーブル追加 | 実施済み | 戻し不要（フラグを外せば読まれない）|
| backfill 7 件 | 実施済み | `MembershipStartedAt` を空に戻す |
| `MEMBERSHIP_READ_ENABLED` | 設定済み | env 削除＋再デプロイ |
| `MEMBERSHIP_WRITE_ENABLED` | **設定済み** | **env 削除＋再デプロイ**（台帳の行は監査のため残す）|

🔴 どの段階でも `PlanType` / `Status` / `AccessEnabled` を書き換えない。

#### この基盤タスクの到達点

**次の実際の銀行振込入金確認から、`MembershipStartedAt` と 1,200pt（年払い）が
自動記録される状態**になった。Stripe 側は本番 env に `STRIPE_*` が未設定のため、
Stripe 経由の付与は Stripe 設定後に動き出す。

残るのは **景品の品目の決定（TBD-3b / TBD-4b）** と、
起点不明 4 件の扱い（空欄のままで可）。

### 静的ガードで固定したこと（`membershipCopy.guard.test.mjs`）

| # | 固定した不変条件 |
|---|---|
| G-1 | UI に「貯金 / 積立金 / 出金 / 送金 / 円分 / 円相当 / 円換算 / キャッシュバック」を書かない |
| G-2 | 「換金」「預金」は打ち消し文（〜できません / 〜ではなく）でのみ使う |
| G-3 | UI に固定のポイント数・必要月数・景品名を書かない（TBD-1〜TBD-5） |
| G-4 | `ranks.js` / `rewards.js` に昇格月数・付与ポイントの既定値を書かない |
| G-5 | 同梱カタログは `draft` / `items: []` のまま |
| G-6 | auth 層が membership を参照しない／membership 層が認可関数を呼ばない |
| G-7 | セッション Cookie の**署名材料を変更していない**（変えると全員ログアウト） |
| G-8 | `stripe-webhook.js` が書く Airtable 列は `PlanType` / `Status` / `AccessEnabled` の 3 つのまま |
| G-9 | 育成・ガチャ・ログインボーナス等の語彙が実装・UI に無い |
| G-10 | 廃止済みの訴求（穴馬レポート / 優先メルマガ / 詳細レポート / `canSeePremiumExtras`）を UI に書かない |
| G-11 | 廃止済みの価格（¥88,000 / ¥66,000 / ¥12,000 / ¥6,600）・`venueAccess` を UI に書かない |
| G-12 | 特典履歴で pending を先に判定する（未取得を「0 件」と言い切らない） |
| G-13 | 🔴 **正本 §7.1 とコードの定数が一致している**（片方だけ変えたら落ちる） |
| G-14 | UI に出るポイント数は確定値（100 / 600 / 1,200）だけ |
| G-15 | UI に出る月数・日数は確定値（3 / 12 / 24 か月・90 日）だけ |
| G-16 | ランク倍率を復活させていない（`rankBonusPoints: null`） |
| G-17 | 🔴 **S-1**: 景品の上限 ¥796 が `plans.js` の月額 ¥3,980 と結び付けて固定されている |
| G-18 | 🔴 **S-2**: 記念品の月は通常交換を止める分岐がある |
| G-19 | 🔴 **S-3**: 抽選・くじ・先着・`Math.random` を入れていない（総付を維持） |

### 既存仕様との矛盾を解消したもの

| 箇所 | 変更前 | 変更後 |
|---|---|---|
| `docs/spec.md` §1 | 収益モデルに「買い切り」 | 月額プレミアム ＋ 銀行振込年払い（買い切りは 2026-08-30 廃止と明記） |
| `docs/spec.md` §3 / §10 | 会員クラブの境界が無い | 育成アプリ非対応・換金非対応を明記。禁止事項 12〜15 を追加 |
| `README.md` | 買い切り ¥88,000 / 年払い ¥66,000 / 月払い ¥12,000 | 現行 4 tier ＋ ¥3,980 / ¥39,800。廃止済みを明記 |
| `docs/RENEWAL_2026_08.md` §2 | `light+` 表記がライト販売と読める | 「`light` 以上の tier の意味であり、ライトプランの販売ではない」注記を追加（契約文は不変） |
| `docs/spec.md` §3 | 「決済ゲートウェイの実装／現行は銀行振込自動化」（Stripe 実装後も未更新） | 「決済処理そのものは Stripe が行う」へ改稿。KI が持つのは Checkout 開始 / webhook 受信 / Portal 誘導 / 価格表示のみ |
| `src/pages/mypage.astro` | 廃止済みの「穴馬レポート・優先メルマガ」が残存 | 削除し、静的ガードで再混入を禁止 |

---

## 前 Phase（完了）— KI 大改修 2026-08

**Phase: KI 大改修 2026-08（無料開放 / 新聞レイアウト / 文章化 / Stripe / 認可是正 / KMA / ライトデザイン）**

着手: 2026-08-28 / ブランチ `feat/ki-renewal-2026-08` / 分岐元 `cfe5fea2`
スコープ・tier 定義・完成条件の正本: **[`docs/RENEWAL_2026_08.md`](./RENEWAL_2026_08.md)**
方針決定の記録: `docs/decisions.md`「2026-08-28 — 大改修の方針を確定する」

仕様所有者の確定事項（U-1〜U-4）は `docs/RENEWAL_2026_08.md` §2。要点:

- 未登録は **印と買い目以外すべて公開**／無料会員で**印**／有料で**買い目**
- デザインは**ライト基調＋競馬新聞の枠色**
- 価格は**内容を見て後決め**（→ Price ID を env 注入し、金額をコードに書かない）
- **Stripe がメイン。既存客の互換維持は最優先要件ではない**

### 工程

| # | 工程 | 状態 |
|---|---|---|
| P0 | 構想の正本固定（`RENEWAL_2026_08.md` / spec / decisions / progress） | **完了** |
| P1 | 文章化エンジン `src/utils/raceNarrative.js` ＋テスト26件 | **完了** |
| P2 | 新聞レイアウトコンポーネント（7経路が共有） | **完了** |
| P3 | ライト基調デザイントークン ＋ 全ユーザー導線の統一 | **完了** |
| P4 | サーバー側認可（署名 Cookie ＋ 非権限者に描画しない） | **完了** |
| P5 | Stripe（checkout / webhook / portal / prices） | **完了**（本番キー・Price 作成は未実施） |
| P6 | KMA 連携（既定 disabled） | **完了**（KI 側のみ。KMA 側は依存として記録） |
| P7 | 日次ダイジェスト素材生成 ＋ workflow | **完了** |
| P8 | 検証・Draft PR | **完了**（[PR #80](https://github.com/apol0510/keiba-intelligence/pull/80) Draft） |

### 実装した内容（2026-08-28）

| 層 | 追加・変更 |
|---|---|
| 文章化 | `src/utils/raceNarrative.js`（脚質・上がり順位・コース/距離実績・馬体重・休養・人気を覆した実績・特徴量突出 → 1〜3文の短評／レース展望／想定隊列） |
| 紙面 | `src/components/newspaper/{RaceNewspaper,RaceEntryTable,HorseDetailPanel,PaceMap,FeatureBars,RaceDayBoard,TierRibbon}.astro`（2026-08-29: 基本UIをシンプル版出馬表＋行アコーディオンへ変更。枠番は `src/utils/frameNumber.js` で算出し実データ5,039件と照合） |
| データ | `src/lib/prediction/loadRaceDay.js`（4ページの重複読込を単一化。featureScores は取込済み優先＋算出フォールバック） |
| 認可 | `src/lib/auth/{tiers,session,entitlement}.js` ＋ `verify-magic-link` / `get-session` / `logout` の署名Cookie化 |
| 課金 | `src/lib/billing/plans.js` ＋ `stripe-{prices,create-checkout,webhook,portal}.js` ＋ `/pricing` 全面改修 |
| DRM | `src/lib/kma/client.js`（既定disabled）＋ `src/lib/digest/buildDailyDigest.js` ＋ `scripts/generateDailyDigest.mjs` ＋ `generate-daily-digest.yml` |
| デザイン | `global.scss` のライト転換＋枠色8色、`BaseLayout` ナビ、`/`・`/pricing`・`/mypage`・`/archive`・`/login` 等の統一 |

### 2026-08-29 — 無料会員に本命順位を漏らさない仕様へ改訂

当初実装は無料会員に ◎○▲△・AI指数・評価順の並び・役割バッジを出しており、
**本命順位がそのまま読める**状態だった（有料の結論を無料で渡していたに等しい）。
仕様所有者の指示により R-1〜R-8（`docs/RENEWAL_2026_08.md` §2）へ改訂した。

| # | 規則 | 実装 |
|---|---|---|
| R-1 | 役割バッジを全 tier で出さない（HTML にも残さない） | `RaceEntryTable` から `role-tag` を削除 |
| R-2 | 出馬表は常に馬番昇順 | `attentionMarks.sortByHorseNumber` |
| R-3 | 無料の印は 1 列に **指数ごとの印を合算**（新聞の総合印）。指数1本＝記者1人で 1位◎/2位○/3位▲/4〜7位△（△/軸=4で固定）。同じ記号が重なる。**本命は分かってよい**（指数が一致すれば自然に印が集まる）。守るのは相手（△の集合が買い目の相手の集合と一致しないことを実データで検証） | `attentionMarks.availableAxes` → `assignFreeMarks`（実在の指数のみ。1頭を特別扱いする処理なし。ランダム不使用） |
| R-4 | 短評に役割語を入れない | `raceNarrative` の `lead` を廃止 |
| R-5 | AI指数の実数値は有料のみ。無料はモザイク（値を HTML に含めない） | `maskScore` で `•••` を描画 |
| R-6 | AI結論は有料 tier のみ（生成もしない） | `allowMarks: showBetting` |
| R-7 | 詳細アコーディオンは既定ですべて閉じる（自動で開かない） | `RaceEntryTable` の `defaultOpenHorseNumber` を廃止 |
| R-8 | 有料 tier では印を出さない（列ごと非表示） | `showMarkColumn = showMarks && !showBetting` |

### 実測で確認した tier 別の描画（2026-08-28・dev server）

`/prediction/nankan` に署名 Cookie を付けずに GET / 各 tier の Cookie を付けて GET した実測。

| tier | 買い目ブロック | 印 | 短評 | レース展望 |
|---|---|---|---|---|
| guest | **0** | **0** | 126 | 12 |
| free | **0** | 126 | 126 | 12 |
| light / premium | 12 | 126 | 126 | 12 |

同じ結果を `/prediction/jra`（3会場・36R・490頭）、`/free-prediction/{nankan,jra}`、
`/prediction/[slug]`、`/free-prediction/nankan/[slug]`、`/free-prediction/jra/[date]` の
**7経路すべて**で確認した。guest のレスポンスに買い目の文字列は 1 件も含まれない
（正規表現 `\d+-\d+(\.\d+)+` でのマッチ 0 件）。

### 監査 A-1〜A-5 / A-8 の状態

| # | 内容 | 状態 |
|---|---|---|
| A-1 / A-2 | 有料買い目が未認証のレスポンスに含まれる | **是正済み**（CSS で隠すのをやめ、HTML に出さない） |
| A-3 | entitlement の判定源がクライアント保存値のみ | **是正済み**（予想7経路・マイページがサーバー判定へ移行。`AccessControl.astro` は未使用になった） |
| A-4 | サーバー検証できるセッションが存在しない | **是正済み**（`ki_session` 署名 Cookie を新設） |
| A-5 | 予想ページの認証チェックがハードコード無効化 | **是正済み**（該当ページを全面改修。静的テストで再発を禁止） |
| A-6 / A-7 | 管理配信 API の認可 | **未着手**（本改修のスコープ外。Open Questions Q9 のまま） |
| A-8 | CORS 許可 origin に本番ドメインが無い | **是正済み**（`verify-magic-link` / `get-session` / `logout`） |

### 本改修で新たに判明した事項

1. **`/prediction/[slug]` は認可が一切無いまま買い目を全公開していた**（監査 A-1 と同種だが、
   監査時は index ページのみを対象にしていたため未検出）。本改修で是正した。
2. **同ページが `Math.random()` で「期待値 +X%」を生成して表示していた**。
   実データでない数値を成績のように見せていたため削除し、静的テストで再発を禁止した。
3. **JRA の過去走データに上がり3F・通過順が無い**（`horseHistories` の全レコードで空）。
   そのため JRA では脚質判定・上がり比較・展開予想が出せない（推測で埋めない方針）。
   → **上流（`keiba-data-shared-admin` / jv-link-cli）での補完が必要**。Open Questions Q11。
   （2026-11-29 解消: 取込 `importHorseHistoriesJra.js` が keiba-data-shared の確定成績 jra/results の cornerPass・lastFurlong を開催日 × 競馬場 × 馬名で付ける。中央の展開予想が出る）
4. `free-prediction/jra/detail/[slug]`（旧 JRA 遅延フラグメント）は新レイアウトが過去走を
   インラインで描画するため **参照元が無くなった**。削除はしていない（外部リンク保護）。Q12。



---

## 前々 Phase（完了）— ドキュメント基盤整備

**Phase: 自律完遂運用のためのドキュメント基盤整備（2026-07-20）**

コード変更は一切行っていない。本タスクの成果物は `docs/spec.md` / `docs/progress.md` / `docs/decisions.md` / `CLAUDE.md` の 4 ファイルのみ。

### リポジトリ側の到達点（git 履歴・PR 履歴からの事実。本タスクの成果ではない）

- 馬単 **F3 方向ルール + 投資5点固定** は **2026-07-02 に main へマージ済み**（PR #65〜#68）。
- 共有データの **認証必須化（`KEIBA_DATA_SHARED_TOKEN` 単一化・匿名 fallback 廃止）** は 2026-06-28 に完了（PR #49〜#61）。
- **Workflow Phase 1（concurrency 統一）** は 2026-03-14/15 に完了（`docs/WORKFLOW_PHASE1_COMPLETION.md`）。Phase 2/3 は未着手。
- main は自動取込 commit が日次で積まれており（2026-07-20 時点の最新は `1875508` = 2026-07-19 の JRA 結果検証）、**自動化パイプラインは稼働中**。
- `feat/ki-umatan-f3` / `feat/ki-umatan-f3-mobile-layout` / `feat/ki-umatan-f3-remove-direction-badges` /
  `chore/umatan-archive-f3-5pt` の 4 本は **いずれも 2026-07-02 に squash merge 済み**（PR #65〜#68）。
  進行中の作業ブランチではない。squash merge のため `git branch --merged` では merged と判定されないが、
  PR 状態が MERGED であることが根拠。残存ブランチの扱いは下記「Remaining」の「未整理ブランチ」を参照。

## Completed

**本タスク（2026-07-20）で完了したもの — ドキュメント基盤のみ**

- [x] `docs/spec.md` 新規作成（スコープ・境界・契約・完成条件・検証手順・禁止変更・既知の未確定事項）
- [x] `docs/progress.md` 新規作成（本書）
- [x] `docs/decisions.md` 新規作成（証拠のある設計判断のみ記録）
- [x] `CLAUDE.md` へ Autonomous Delivery Workflow ブロックを追記（既存ルールの削除・弱体化なし）
- [x] 既存ドメイン文書との正本関係を `docs/spec.md` 冒頭の表で明示（競合する正本を作らない）
- [x] 非破壊チェックの実行と結果記録（下記「Validation results」）
- [x] 差分監査（4 ファイルのみ・secret 値なし）

**コードの完成宣言は本タスクでは一切行っていない。**

### 2026-07-20 — `computerIndex` 偽値を fail-closed で遮断（工程A）

上流 `keiba-data-shared-admin` PR #152 が**将来データ**の生成を修正した。本リポジトリ側は
**既に shared に保存済みの不良データ / 既に取り込み済みのデータ**に対する防御を担当する。

- [x] 契約の単一定義 `astro-site/src/utils/computerIndexContract.js`（10–99・欠損は null・固定値補完なし）
- [x] role/rawScore 判定（`normalizePrediction.js`）へ適用
- [x] JRA 予想3画面の「総合pt」バッジへ適用（旧: null/空のみのガード → 偽値 1/4/8 が 11/14/18 と表示されていた）
- [x] 取込境界4箇所（`importPredictionJra.js` ×3 / `importPrediction.js` ×1）で契約外値を null 化
- [x] regression test 10件（不変条件4種 + 3画面への適用を静的検証）
- [x] 既存テスト（`test:nankan` / `test:validation` / `validate:archive` / import 系2本）・`npm run build` 通過

## In Progress

- **本ドキュメント基盤の整備**（PR #69）。以降の追記・更新は Phase 完了ごとに行う。

2026-07-20 時点の調査では、これ以外に進行中のコード作業は確認されていない
（当時オープンだった PR は本 PR のみ）。これは調査時点の観測であり、恒久的な状態ではない。
最新状況は `gh pr list --state open` で都度確認すること。

## Remaining

### 1. 文書の不整合解消（コード変更を伴わない・低リスク）

- `CLAUDE.md` の「メインレース10点ロジック」節（2026-05-08）が、現行の F3・5点固定と併記されたまま残っている。
  同ファイルの文書索引も `BET_POINT_LOGIC.md` を「2段階調整方式」と旧記述で参照している。
  → **どちらが現行かをコード（`umatanHit.js`）に合わせて明記する編集が必要**。本タスクでは既存記述を削除しない方針のため未実施。
- `BET_POINT_LOGIC.md` の検証表の数値がテスト実測と乖離（下記 Open Questions 参照）。
- `README.md`「全体進捗 100%完了」・`NEXT_SESSION.md`（2026-01-18）が現状を反映していない。
- `DESIGN.md`（2026-01-09）の決済・自動化スタック記述が現行と乖離（ThriveCart / Zapier / PayPal）。歴史的資料としての位置づけを本文にも記載するとよい。

### 2. Workflow Phase 2 / Phase 3（`docs/WORKFLOW_PHASE1_COMPLETION.md` に計画あり・時期未定）

- Phase 2: workflow 統合（8 → 5 へ削減）。**現状は 14 workflow に増えており、Phase 1 当時の前提と数が異なる**。再計画が必要。
- Phase 3: 各 workflow に残存する `pull --rebase` リトライループの削除。

### 3. 未整理ブランチの棚卸し（低リスク・ただし削除は要確認）

ローカル/リモートに squash merge 済みのブランチが多数残存している。

| ブランチ | 対応 PR | 状態 |
|---|---|---|
| `feat/ki-umatan-f3` | #65 | MERGED（2026-07-02）→ 削除候補 |
| `feat/ki-umatan-f3-mobile-layout` | #66 | MERGED（2026-07-02）→ 削除候補 |
| `feat/ki-umatan-f3-remove-direction-badges` | #67 | MERGED（2026-07-02）→ 削除候補 |
| `chore/umatan-archive-f3-5pt` | #68 | MERGED（2026-07-02）→ 削除候補 |
| `fix/shared-private-auth-ki-*`（14本） | #49〜#61 | MERGED → 削除候補 |
| `feat/fixed6-nearest150-recovery` | **該当 PR なし** | **意図・状態とも未確定。削除判断不可** |

> squash merge のため `git branch --merged` では merged と判定されない。**PR 状態を根拠に判断すること**。
> ブランチ削除は本タスクのスコープ外（許可された変更ファイルは 4 つのみ）。

### 4. 未確定の運用整備

- lint / typecheck の導入可否（現状スクリプト未定義）
- `.env.example` の新設可否
- `scripts/*.test.mjs` を一括実行する集約テストスクリプトの整備（現状は個別実行のみ）

## Next Actions

1. 本 Draft PR をレビューし、内容に合意のうえマージする（**PR merge は高リスク境界。承認が必要**）。
2. `CLAUDE.md` の「メインレース10点ロジック」節と文書索引を現行 F3 仕様に整合させる小 PR を出す（コード変更なし）。
3. `BET_POINT_LOGIC.md` の検証表について、スナップショットである旨を明記するか実測値へ更新するかを決める（Open Questions Q2 の解決が前提）。
4. Workflow Phase 2 を再計画する（現状 14 workflow を前提にした統合案を作る）。
5. squash merge 済みブランチの整理方針を決める（`feat/fixed6-nearest150-recovery` の扱いを含む）。

## Blockers

- なし（本ドキュメント基盤の作成・検証・push・Draft PR 作成までは阻害要因なく完了）。

## 2026-09-10 決済直後 `/mypage?checkout=success` で未ログインのとき、無料会員登録を出さない（仕様変更）

### 背景

QA の Test Mode E2E（経路 A）で決済後の画面を実測したところ、
**支払いを終えた直後の未ログイン画面に「無料会員に登録」が出ていた**。
案内として誤りなので仕様として直す。

### 確定した仕様

`/mypage?checkout=success` で **未ログイン**のとき:

- 🔴 **無料会員登録の導線を 1 つも出さない**
  - 本文の「無料会員に登録」
  - ヘッダーの「無料登録」
  - フッターの「無料会員登録 →」
- 表示は **「お支払い後の確認にはログインが必要です」＋「ログイン」だけ**
- 🔴 `checkout=success` を **認証・決済成功の証拠に使わない**。
  未ログインなら有料情報は一切出さない（**fail-closed 維持**）
- 🔴 **通常の未ログイン `/mypage`（`?checkout=success` なし）は従来のまま**

### 実装

| ファイル | 変更 |
|---|---|
| `src/pages/mypage.astro` | `checkoutSuccess` / `afterCheckoutUnauthed` を算出し、未ログインの分岐を 2 つに分けた |
| `src/layouts/BaseLayout.astro` | `hideFreeRegisterCta` prop を追加。ヘッダー／フッターの `/register` を**条件付きレンダリング**にした |
| `src/lib/auth/checkoutSuccessGuest.guard.test.mjs` | 新規ガード |
| `package.json` | `test:auth` へ追加 |

🔴 **`hidden` 属性で隠すだけにしていない。**
ページ末尾の `get-session` 応答が `[data-auth-out]` の `hidden` を一括で付け外しするため、
隠すだけでは **JS で復活する**。だから DOM ごと出さない。

🔴 **AI チャットもこの画面では出さない。**
`AIChat.astro` の `getRelatedLinks()` が「無料会員登録 → `/register`」を候補に持ち、
**`is:inline` のスクリプトなので文字列ごと HTML に載る**。実行時に出し分けても
HTML からは消えないため、この画面だけウィジェットごと描画しない（他ページは従来どおり）。

### 実測（ローカル dev で実描画・`<style>` を除く）

| ページ | `/register` | 無料登録 | 無料会員登録 | 無料会員に登録 | AI チャット |
|---|---|---|---|---|---|
| 🔴 未ログイン `/mypage?checkout=success` | **0** | **0** | **0** | **0** | なし |
| 未ログイン `/mypage`（通常）| 4 | 1 | 2 | 1 | あり |
| `/pricing`（他ページ）| 4 | 1 | 4 | 1 | あり |

🟢 `<style>` を含めても `/mypage?checkout=success` の `/register` は **0**。
残る 2 件は `global.scss` の**コメント**で、**本番ビルドでは minify により除去される**
（`dist/**/*.css` に 0 件であることを確認済み）。

### 変更していないもの

- ログイン済みの `checkout=success` → `refresh-session` で出し直す動作
- `entitlement` / 認可の判定 / fail-closed
- 通常の未ログイン `/mypage` の導線
- `/pricing` など他ページ

---

## 2026-08-30 プラン構成の単純化（完了）

仕様所有者の指示により、ライト/プレミアムの二本立てを廃止した。

| 項目 | 変更前 | 変更後 |
|---|---|---|
| 月額プラン | ライト（南関のみ）/ プレミアム | **プレミアム 1 本**（ライトは保留） |
| 会場アクセス | `venueAccess` で南関/中央を分ける | **廃止**。有料なら南関＋中央 |
| プレミアム限定 | 詳細レポート・穴馬・優先メルマガ（**未実装**） | **訴求ごと廃止**。`canSeePremiumExtras` 削除 |
| 月額価格 | 未確定（Stripe のみ） | 正規 ¥5,000 → **割引 ¥3,980**（表示用定数。請求額は Stripe が正本） |
| 銀行振込 | 買い切り ¥88,000 / 年払い ¥66,000 / 月払い ¥12,000 系 / ライト ¥6,600 | **年払い ¥39,800 のみ** |

削除・変更したもの:

- `tiers.js`: `venueAccess` / `venueAllowed` / `VENUE` / `canSeePremiumExtras` を削除。
  `canSeeBetting(tier)` は tier だけを取る。
- `entitlement.js` / `previewMode.js`: `venue` 引数と `showPremiumExtras` を削除。
- 予想ページ 7 経路: `entitlementFromAstro(Astro, { venue })` → `entitlementFromAstro(Astro)`。
- `stripe-webhook.js` / `bank-transfer-application.js`: `VenueAccess` を書かない。
- `send-payment-confirmation-auto.js`: 会場別の文面分岐を削除。
- `AccessControl.astro`: **削除**（どこからも import されていない死んだコード。会場別の文言を含んでいた）。

🟡 **セッション Cookie の `venueAccess` フィールドは残した。**
署名材料に含まれるため、外すと発行済み Cookie が全部無効になる（全員ログアウト）。認可では読まない。

🔴 **既存の会場限定会員は権限が広がる**（`VenueAccess='nankan'` でも中央の買い目が見える）。
本決定の意図どおり。テストで固定済み。

詳細: `docs/decisions.md`「2026-08-30 — ライトプランを保留し、会場別アクセスを廃止する」

---

## 2026-09-10 Stripe 経路で `MembershipStartedAt` を記録する（既知の実装欠落の修正）

### 背景

QA の Test Mode E2E（経路 A）で決済後の Airtable を実測したところ、
`ContractPrice*` 4 列と初回 accrual は保存されたのに、
**`MembershipStartedAt` が空のまま**だった。

原因は **実装の欠落**。`stripe-webhook.js` は membership store の
`saveContractPrice()` と `appendEntry()` しか呼んでおらず、
**`MembershipStartedAt` は Stripe 経路から一度も書かれていなかった**
（書いていたのは銀行振込経路の `bankTransfer.js` だけ）。

🟢 表示は壊れていなかった。`resolveTenureMonths()` は**台帳があればそちらを使う**ため。
`startedAtIso` は**台帳が読めないときのフォールバック**で、そこが空のままだった。

### 正本（仕様は 2026-09-01 に確定済み・未確定ではない）

`docs/MEMBERSHIP_REWARDS.md` §7.6（TBD-9）

| 経路 | 起点 |
|---|---|
| Stripe 月額 | **初回の支払い成功** |
| 銀行振込 年払い | 入金確認日 |

### 実装

| ファイル | 変更 |
|---|---|
| `netlify/functions/stripe-webhook.js` | `recordPaidPeriod()` で台帳へ積んだあと `saveMembershipStart()` を呼ぶ。`worstMembershipResult()` を追加 |
| `src/lib/membership/airtableStore.js` | `saveMembershipStart()` を追加（**既存値があれば PATCH を投げず `ALREADY`**）|
| `src/lib/membership/store.js` | read-only ラッパ／disabled／in-memory の 3 系統へ同メソッドを追加 |
| `src/lib/membership/membershipStart.guard.test.mjs` | 新規ガード |
| `airtableStore.test.mjs` / `membershipE2E.test.mjs` | テスト追加 |
| `package.json` | `test:membership` へ追加 |

- 起点は **`status_transitions.paid_at`**（付与に使う `occurredAtMs` と同じ値）。
  🔴 **受信時刻で代用しない**（再送・遅延でずれる）
- 🔴 **呼ぶのは初回請求と確定できる invoice だけ**
  （`invoice.billing_reason === 'subscription_create'`）。
  🔴 **「列が空だから書く」にしない**。起点が空の会員へ更新請求が来たとき
  その支払日を入れると、**継続月数が実際より短くなる**。
  更新（`subscription_cycle`）・旧値（`subscription`）・欠落・未知は **書かない**。
  型に未知の将来値が含まれるため **除外リスト方式にしない**。
  判定できない請求では付与だけ行い、起点は skip（`FAILED` にして再送させない）
- 🔴 **二重の防御**: 初回と判定されても store が既存値を見て `ALREADY`（PATCH を投げない）
- 前提（`amount_paid > 0` / 間隔既知 / `paid_at` あり）が欠けた請求はその手前で return するため、
  **支払いが成立していない請求で起点は入らない**
- 書き込み失敗は **processed にしない**（Stripe の再送で復旧。再送は `ALREADY` で二重に動かない）
- 🔴 **認可・entitlement・既存 3 列（`PlanType` / `Status` / `AccessEnabled`）は一切触っていない**

### 検証

- 🔴 **実ハンドラを通した E2E を追加**（`stripeWebhook.test.mjs`）。
  membership store は `airtable` パッケージではなく **生 fetch** で叩くので、
  そこだけ差し替えて **実コードの PATCH を観測**する。
  - 初回 + 空欄 → 保存（`MembershipStartedAt` だけを PATCH）
  - 初回 + 既存値 → **PATCH を投げない**
  - 更新 + 空欄 → **保存しない**
  - 更新 + 既存値 → 上書きしない
  - `billing_reason` の欠落 / `null` / 旧値 `subscription` / 未知 / `subscription_update` /
    `manual` → **保存しない**
  - 同 event の再送・別 event の再送でも **PATCH は 1 回**
- 退行を実測で確認:
  - `saveMembershipStart` の呼び出しを外す → ガード **5 件 fail**
  - 初回判定を外す（列が空なら書く）→ E2E **2 件 fail**
- `npm run test:membership` **320 pass / 0 fail**（追加前は 302）
- `npm run test:stripe` **58 pass**（追加前は 52）/ `test:auth` / `test:billing` すべて fail 0
- `npm run build` **exit 0**

### 既存データ

🔴 **backfill はしていない。** §7.6 の「起点が不明な会員は空のままにする。推測で埋めない」に従う。
本修正は **これ以降の初回支払いから**効く。

---

## 2026-08-31 本番反映（完了）

PR #80 を `main` へ merge し、本番へ反映した。

| 項目 | 値 |
|---|---|
| merge commit | `da1a89224f4c`（2026-08-31 05:22 UTC）|
| 規模 | 56コミット / 81ファイル / +13,139 −16,239 |
| Netlify | production `ready` 05:22:30 |

### 反映前に解消したブロッカー

🔴 `SESSION_SIGNING_SECRET` が未設定だった。
未設定のまま反映すると **fail-closed で全員 guest** になり、
有料会員に買い目が出ず、マジックリンクで Cookie も発行されない。

- 設定を確認: 64文字の16進 / scopes = builds・functions・post_processing・runtime / contexts = all
- 🔴 **Netlify の環境変数はデプロイ時に注入されるため、追加しただけでは既存デプロイに反映されない。**
  空コミットでの再ビルドは「内容に変更なし」で自動キャンセルされるので、
  `netlify api createSiteBuild --data '{"site_id":"…","clear_cache":true,"branch":"…"}'` で
  ブランチデプロイを起こして `preview-status` の `sessionSecretConfigured: true` を確認した。

### 反映後の実測（本番・未認証）

| 検査項目 | 結果 |
|---|---|
| 旧方式 `pro-user-only`（CSSで隠すだけ）| **0件**（反映前は12件）|
| 「◎ 本命 ○○○」のソース露出 | **0件** |
| 未認証に印 / AI指数の値 / ツールバー / 買い目パネル / 結論 | すべて 0件 |
| 馬柱の行 | 152行（正常）|
| 料金ページ | プラン1本 / ¥5,000→¥3,980 / 年払い¥39,800 / 廃止語なし |

**2026-08-17 監査 A-1（有料コンテンツが HTML に露出）は本番で解消した。**
ログイン後に印・買い目が見えることも仕様所有者が確認済み。

### 残り（未実施）

- **Stripe の設定**（Price 作成 → Webhook 登録 → env 設定 → 再デプロイ）。
  未設定でも購入ボタンが「まもなく受付開始」になるだけで閲覧は壊れない。
  銀行振込の年払い ¥39,800（`/apply`）は稼働中。
- 買い目の相手数が頭数を見ていない件（下記 Open Questions）。

---

## 2026-09-01 Stripe E2E（外部 write なしで完走）

仕様所有者の指示: 本番 Stripe への write（Product / Price / Webhook 登録 /
Customer Portal 設定 / 本番 env 変更 / 実決済）は行わず、可能な範囲を E2E する。

### 方式

本番 Stripe を叩かずに **関数の実コード**を動かした。

| 対象 | やり方 |
|---|---|
| 署名生成・検証 | **本物の `stripe` パッケージ**（`generateTestHeaderString` / `constructEvent`）|
| Airtable | メモリ上のスタブに差し替え（`mock.module`）|
| Netlify Blobs | メモリ上のスタブに差し替え |
| Stripe API（checkout / portal）| スタブに差し替え、**渡す内容**を検証 |
| entitlement | `planTypeToTier` → `signSession` → `resolveEntitlement` の実物 |

Node の `--experimental-test-module-mocks` を使用。`npm run test:stripe` で実行し、
`npm run build`（＝Netlify のビルド）にも組み込んだ。

### 🔴 発見して直した本番バグ 2 件

**1. `stripe` パッケージが `package.json` に無く、本番の Stripe 関数が全滅していた。**

- `netlify.toml` は `external_node_modules = [... "stripe"]` と宣言していたが、
  依存に入っていないため `node_modules/stripe` が存在せず、
  **本番の `/.netlify/functions/stripe-prices` が 502** を返していた（実測）。
- 料金ページは Price ID 未設定時に `stripe-prices` を呼ばない実装なので
  画面には出ていなかったが、**Stripe を有効化した瞬間に全経路が壊れる**状態だった。
- → `stripe@^22.6.0` を dependencies に追加。

**2. 冪等性の記録が「処理前」に行われ、失敗したイベントが永久に失われていた。**

- `alreadyProcessed()` が確認と同時に処理済みを記録していたため、
  ハンドラが失敗して 500 を返したあと **Stripe が再送しても無視**され、
  その付与・剥奪が反映されないままになる。
- → `hasProcessed()` / `markProcessed()` に分離し、**成功後**に記録するよう修正。
  静的テスト（`billing.test.mjs`）でも順序を固定した。

### E2E で確認した範囲（41 テスト）

| 経路 | 結果 |
|---|---|
| Checkout 完了 → 付与 → 有料表示が開く | ✅ `PlanType=premium / Status=active / AccessEnabled=true` → `showBetting=true` |
| 解約（`subscription.updated(canceled)`）→ 失効 → 停止 | ✅ `free / inactive / false` → `showBetting=false`・印は残る |
| `subscription.deleted` → free へ | ✅ |
| `subscription.updated(active/trialing)` → 付与 | ✅ `past_due` / `incomplete` / `paused` は無視 |
| `invoice.payment_failed` | ✅ `Status` のみ変更。`PlanType`・`AccessEnabled` は触らず、アクセスは即時停止しない |
| Checkout 開始（ログイン必須・metadata）| ✅ `mode=subscription` / `line_items[].price` / `ki_plan`・`ki_email` |
| Customer Portal（解約導線）| ✅ セッションの email で顧客検索 → `return_url` |

| 安全性 | 結果 |
|---|---|
| 冪等（同 `event.id` 二度目）| ✅ `duplicate:true`・書き込み 1 回 |
| 冪等（失敗イベントの再送）| ✅ 修正後は再送で復旧 |
| 二重付与防止 | ✅ 別 `event.id` は別処理、同一は 1 回 |
| 他会員混入なし | ✅ 別 email は別レコード。片方の解約が他方に波及しない |
| 顧客レコード無し | ✅ 作らない・書き込み 0・200 |
| 署名不正 / 無署名 / 別秘密 / 本文改竄 | ✅ すべて 400・書き込み 0 |
| `STRIPE_WEBHOOK_SECRET` / `STRIPE_SECRET_KEY` 未設定 | ✅ 503・書き込み 0 |
| 未知のプラン（保留中の `light` 含む）・email 欠落 | ✅ 付与しない |
| 内部エラーの詳細露出 | ✅ `handler_failed` のみ。Airtable のメッセージは出ない |
| Checkout: 未ログイン / 改竄 Cookie / 署名鍵なし | ✅ 401・Stripe を叩かない |
| Checkout: クライアント申告の email | ✅ 無視。セッション由来のみ使用 |
| entitlement: 署名鍵なし / 別鍵 / 期限切れ | ✅ すべて guest または free（fail-closed）|
| `viewFlags` に email を含めない | ✅ |

### 🔴 まだ実施していないこと（すべて外部 write のため停止）

E2E をここから先へ進めるには、**Stripe への外部 write が必要**になる。
指示どおりその直前で停止した。必要な操作は次の 4 つ（すべて GUI 操作）。

1. **Test Mode で Product / Price を作る**（¥3,980 / 月・JPY・定期）
2. **Test Mode の Webhook エンドポイントを登録**
   `…/.netlify/functions/stripe-webhook` に
   `checkout.session.completed` / `customer.subscription.updated` /
   `customer.subscription.deleted` / `invoice.payment_failed`
3. **Customer Portal を有効化**（Test Mode）
4. **`STRIPE_SECRET_KEY`（`sk_test_…`）/ `STRIPE_PRICE_PREMIUM` /
   `STRIPE_WEBHOOK_SECRET` を Deploy Preview スコープへ設定**

これらが揃えば、Stripe のテストカード（`4242…`）を使った
**実際の Checkout 画面 → 本物の webhook 配信**までブランチデプロイ上で通せる。
本番 env と本番 Stripe には一切触れない。

---

## 2026-09-10 Stripe Test Mode 隔離 QA 環境 — env 分離と初回 branch deploy（完了）

管理者が **実会員と同じ決済後の会員クラブ進捗**を `/mypage` で目視するための、
production から隔離された QA 環境。本日ぶんの実施記録。正本は
[`docs/QA_STRIPE_TESTMODE_RUNBOOK.md`](./QA_STRIPE_TESTMODE_RUNBOOK.md)。

### 実施したこと（仕様所有者の承認あり）

| # | 作業 | 結果 |
|---|---|---|
| 1 | `AIRTABLE_API_KEY` / `AIRTABLE_BASE_ID` を `all` 1 値 → **コンテキスト別**へ分離 | ✅ **PASS** |
| 2 | branch-deploy スコープの env 設定 | 🟡 **3 キー設定 / 3 キーは値が無く未設定 / 1 キーは意図的に未設定** |
| 3 | `allowed_branches` へ `qa-stripe-testmode` を追加 | ✅ `["main"]` → `["main","qa-stripe-testmode"]` |
| 4 | **初回 QA branch deploy** | ✅ **ready** |

### 1 の検証（🔴 最も危険な作業だったため）

`updateEnvVar` で 1 回の呼び出しに全コンテキストの値を載せ、**原子的に**置換した。

- 変換前後の **全 25 env** を突き合わせ、**構造が変わったのは対象 2 件のみ**
- 🔴 **production に注入される値が変化した env は 0 件**（sha256 で byte 一致を確認）
- `AIRTABLE_*` に `all` の残存 **なし**
- 本番 `/` `/pricing` `/mypage` = **200**、guest の `/prediction/{nankan,jra}` = **302**（fail-closed）
- 🔴 **値はチャット・ログ・repo のいずれにも出していない**（照合は sha256 の先頭 10 桁のみ）

### 4 の実測

- URL: **`https://qa-stripe-testmode--keiba-intelligence.netlify.app`**
- `/qa-marker.txt` `/` `/pricing` `/mypage` = **200** / guest 予想 = **302**
- 🔴 **301 の罠を回避できていることを実測**: QA ホストへの **POST** は **503 `{"error":"not_configured"}`**
  で **3xx ではない**。一方 `keiba-intelligence.netlify.app/mypage` は **301** を返す
  （`netlify.toml` の 301 は `from` がホスト固定のため branch deploy には当たらない）
- 本番は無傷（`/` `/pricing` `/mypage` = 200）

🟢 `main` とツリーが完全一致していると Netlify が
`Canceled build due to no content change` でビルドをスキップするため、
QA ブランチに `astro-site/public/qa-marker.txt` を 1 ファイルだけ置いた。
🔴 **この marker と空コミットを `main` へ merge しない。**

### 🔴 値が無くて設定できていない 3 キー（仕様所有者の入力待ち）

いずれも **fail-closed で正しく止まっている**。

| キー | 必要な値 | 現在の挙動 |
|---|---|---|
| `AIRTABLE_API_KEY` | QA 専用 PAT | QA デプロイは **Airtable へ一切接続できない**（`MEMBERSHIP_WRITE_ENABLED=true` でも書けない）|
| `STRIPE_SECRET_KEY` | Test の secret key | 決済導線は「準備中」 |
| `STRIPE_PRICE_PREMIUM` | Test の Price id（既存の「KEIBA Intelligence プレミアム（テスト）」）| 同上 |

🔴 **PAT / secret key は資格情報なので、Netlify の UI で仕様所有者が直接入力する。**
値をチャット・repo・シェル履歴に載せない。

### 🟡 `STRIPE_PORTAL_RETURN_URL` を意図的に未設定にした

1. `netlify/functions/stripe-portal.js:69` の fallback は `${resolveSiteOrigin(headers)}/mypage`。
   `src/lib/http/siteOrigin.js` の `isAllowedSiteHost()` が **`*.netlify.app` を許可**するため、
   branch deploy では **設定した場合とまったく同じ URL** になる。
2. 🔴 runbook に branch deploy の URL を文字列として書いてあり、Netlify の Secret Scanning は
   **env の値と repo 内の文字列の一致**でビルドを落とす。同じ URL を env に入れると
   **QA ビルドが `Exposed secrets detected` で red になる**（2026-09-10 に本番で 2 回発生した同じ罠）。

**未設定のほうが安全で、挙動は同一。**

### 次の承認境界

1. Stripe Test の **webhook 送信先を 1 件作成**
   （`https://qa-stripe-testmode--keiba-intelligence.netlify.app/.netlify/functions/stripe-webhook`）
2. 発行された `STRIPE_WEBHOOK_SECRET` を branch-deploy へ設定
3. Test Clock で 1 → 3 → 12 → 24 か月の E2E
4. PR #125 の merge 判断（**現時点では未 merge**）

---

## 2026-09-10 QA E2E 実行前チェック（全項目 PASS・実行は承認待ち）

Stripe Test の webhook 送信先（5 イベント / `status=enabled`）と `STRIPE_WEBHOOK_SECRET` を
仕様所有者が設定。その後の実測。詳細は
[`docs/QA_STRIPE_TESTMODE_RUNBOOK.md`](./QA_STRIPE_TESTMODE_RUNBOOK.md) §3.9。

### env が関数へ入ったことの確認

🔴 **Netlify の env は「次のビルド」から関数へ入る。** 設定しただけでは反映されない。

| 時点 | QA ホストへの webhook POST |
|---|---|
| env 設定直後 | **503 `not_configured`** ＝ 未反映 |
| QA 再デプロイ後 | ✅ **400 `invalid_signature`** ＝ 反映済み |

### 🔴 Airtable の隔離は二重

| 検証 | 結果 |
|---|---|
| QA base の 4 テーブル | **すべて 0 件** |
| 🔴 **QA PAT で production base を読む** | **HTTP 403 到達不可** ✅ |
| production 基準値（E2E 後の比較用）| `Customers` **81** / `AuthTokens` **696** / `RewardLedger` **2** / `RewardRedemptions` **0** |

### production への影響

- 本日の全作業後、**production に注入される env 値が変化した env は 0 件**（全 25 env を sha256 で突き合わせ）
- env の増減なし（25 → 25）／本番 `/` `/pricing` `/mypage` = **200**／guest 予想 = **302**
- Test イベントが誤って本番へ届いても、`STRIPE_WEBHOOK_SECRET` が別値なので **署名検証に失敗して 400**

### 次の承認境界（E2E 本体）

1. QA base の `Customers` に **QA 会員を 1 行 write**（QA Airtable への最初の書き込み）
2. QA の `/pricing` から **Test Mode の Checkout** を通す
3. **Test Clock** を進めて 1 → 3 → 12 → 24 か月の変化を `/mypage` で目視
4. E2E 後に production の基準値（81 / 696 / 2 / 0）が**不変**であることを再確認

---

## 2026-09-10 🔴 Test Clock 経路の不整合を発見 — E2E を 2 経路へ分割（コード変更なし）

仕様所有者が指摘し、コードで裏付けた。**production コード・auth 仕様は変更していない。**

### 事実（コードで確認）

`astro-site/netlify/functions/stripe-create-checkout.js:98` は Checkout Session に
**`customer_email` だけ**を渡し、**`customer` を渡していない**。

```js
mode: 'subscription',
line_items: [{ price: priceId, quantity: 1 }],
customer_email: ent.email,        // 🔴 customer は渡していない
client_reference_id: ent.email,
```

Stripe の仕様では、この場合 **Checkout が新しい Customer を作る**。
そのため **事前に作った Test Clock Customer には Subscription が紐付かず**、
時計を進めても請求が発生しない。当初の runbook §4.2 は
「Test Clock 付き Customer を作る → `/pricing` から Checkout」という手順で、
**この経路では成立しなかった**。

### 対応 — 検証を 2 経路へ分ける（docs のみ）

| 経路 | 何を通すか | 何を確かめるか |
|---|---|---|
| **A: 通常 Checkout（1 回）** | ✅ **実際の `stripe-create-checkout.js` を通る** | 本番の入口そのもの。`checkout.session.completed` / 初回 invoice / `MembershipStartedAt` / `ContractPrice*` 4 列 / **Bronze・1 か月・100pt** |
| **B: Test Clock（1→3→12→24）** | 🔴 **`stripe-create-checkout.js` を通らない** | 月数・ランク・ポイントの推移のみ |

経路 B は Test Clock Customer を先に作り、**その Customer ID を指定した
Checkout Session を Stripe API で直接作る**。Price・metadata・`success_url` /
`cancel_url` は **現行 production Checkout（`stripe-create-checkout.js:94-113`）と同じ契約**に
合わせ、差分は `customer_email` → `customer` の **1 点だけ**にする。

🔴 **`subscription_data.metadata` の 3 キー（`ki_plan` / `ki_email` / `ki_price_id`）は必須。**
`stripe-webhook.js` の `emailFromInvoice()` は
`invoice.parent.subscription_details.metadata.ki_email` を読むため、
ここが空だと `invoice.customer_email` へ落ち、**台帳が会員へ積まれない**。

🔴 **経路 B の結果をもって `stripe-create-checkout.js` を検証したとは記録しない。**
入口の検証は **経路 A が正本**。runbook §7 の禁止事項へ明記した。

### E2E の最後に必ず再確認する（§4.F）

- QA base の 4 テーブルが**増えている**（＝ QA へ書けている）
- 🔴 production base が**基準値から不変**: `Customers` **81** / `AuthTokens` **696** /
  `RewardLedger` **2** / `RewardRedemptions` **0**
- 🔴 QA PAT で production base を読むと **403** のまま
- production に注入される env 値の変化 **0 件** / 本番 **200**・guest **302**

---

## 2026-09-10 経路 A を実行（カード入力の直前で停止）

### 実施

| # | 手順 | 結果 |
|---|---|---|
| 1 | QA `Customers` へ QA 会員を **1 件だけ**作成 | ✅ `qa+stripe-testmode@keiba-intelligence.jp` / `free-registered` / `active` / `AccessEnabled=✓`（`recmTcnATkdpQDNNV`）|
| 2 | ログイン | ✅ **QA 専用 `SESSION_SIGNING_SECRET` でセッション発行**（tier=`free`）|
| 3 | QA `/mypage` | ✅ **200**・QA 会員の Email を表示・「無料会員」「KI 会員クラブ」を含む |
| 4 | 🔴 **実際の `stripe-create-checkout.js`** へ POST（`plan: premium`）| ✅ **200** と Checkout URL。id は **`cs_test_…`** ＝ Test Mode |
| 5 | カード入力 | 🔴 **停止**（承認境界）|

🔴 **magic link は使わなかった。** `SENDGRID_API_KEY` は `all` スコープのままなので、
QA からマジックリンクを要求すると **production の SendGrid で実際にメールが飛ぶ**。
外部送信は承認境界のため、QA 専用のセッション鍵で Cookie を発行した。
**production の auth 仕様・コードは未変更。**

### 実行直後の確認

- QA `Customers` **1 件**（作成した 1 件のみ）／他 3 テーブルは 0 件
- 🔴 production は **`Customers` 81 / `AuthTokens` 696 / `RewardLedger` 2 / `RewardRedemptions` 0 で不変**
- 🔴 QA PAT で production base を読むと **403** のまま
- 本番 `/` `/pricing` `/mypage` = **200** / guest 予想 = **302**

### 🔴 過去の記述の訂正 — Stripe 3 キーの「別値確認」は成立していなかった

2026-09-10 の先行報告で
「`STRIPE_SECRET_KEY` / `STRIPE_PRICE_PREMIUM` / `STRIPE_WEBHOOK_SECRET` は
production と別値であることを sha256 で確認」と書いたが、**これは誤り**。
この 3 キーは Netlify で **`is_secret=true`** であり、API は値を `***` に
マスクして返す。**比較していたのはマスク文字列**だった。

実際に確認できるのは **挙動**のほう。

| キー | 確認できたこと |
|---|---|
| `STRIPE_SECRET_KEY` | QA から作った Checkout Session の id が **`cs_test_…`**（live 鍵なら `cs_live_…`）＝ **Test Mode で動いている** |
| `STRIPE_PRICE_PREMIUM` | Checkout が **200** を返した＝ Price が Test Mode に実在する |
| `STRIPE_WEBHOOK_SECRET` | 署名なし POST が **`invalid_signature`** ＝ secret は入っている。**別値である保証は Stripe 側の仕様**（test / live は別、endpoint ごとに別）に依る |

`AIRTABLE_API_KEY` / `AIRTABLE_BASE_ID` / `SESSION_SIGNING_SECRET` は `is_secret=false` で
**値を読めるため、別値であることを実際に確認済み**（さらに QA PAT は production base へ **403**）。

### 🔴 経路 B の実行主体（新たな制約）

`STRIPE_SECRET_KEY` を読めないため、**Test Clock / Customer / Checkout Session を作る
API 呼び出しは、鍵を持っている仕様所有者が実行する**。
Test Clock と Customer は Stripe ダッシュボードでも作れるが、
**Customer を指定した Checkout Session の作成は API / CLI が要る**。

---

## 2026-09-10 PR #127 本番反映 → QA ブランチ追随（経路 B の直前）

### 本番反映

- PR #127 squash merge → `main` = **`b3f09afc`** / production deploy **ready・published**（`10:00:02Z`）
- read-only 確認: `/` `/pricing` `/mypage` `/register` **200** / guest 予想 **302**
- `#126` の維持: `/mypage?checkout=success`（未ログイン）で
  `/register` `無料登録` `無料会員登録` `無料会員に登録` **すべて 0 件**
- webhook は **400 `invalid_signature`**（fail-closed のまま）

### QA ブランチの追随

- `qa-stripe-testmode` へ `origin/main` を **通常 merge**（🔴 rebase なし・2 parents）= **`519ac4b1`**
- `main` との差分は `astro-site/public/qa-marker.txt` の **1 ファイルのみ**
- QA branch deploy **ready**（`519ac4b1`）。`isFirstBillingInvoice` が QA 側のコードに入っていることを確認
- QA の健全性: `/` `/pricing` `/mypage` **200** / guest **302** / webhook **400** /
  `?checkout=success` の登録導線 **0 件**
- production は無傷

### 🔴 経路 B は別の QA 会員で行う（新たに判明）

継続月数は `tenureMonthsFromLedger()` が**その会員の accrual の `periodMonths` を合算**する。
経路 A の会員には既に **1 か月・100 pt** が積まれているため、同じアドレスで経路 B を始めると
**1 → 3 → 12 → 24 が観測できない**（実際には 2 → 4 → 13 → 25 になる）。

🔴 経路 B 用に**新しいアドレスの QA 会員を 1 件**作る。経路 A のレコード・台帳は**消さない**。
🟢 新しい会員なら `MembershipStartedAt` も空から始まるので、
**PR #127（初回請求だけ起点を書く）の検証もそのまま行える**。

### 経路 B 用のツールを追加

`astro-site/scripts/qaTestClock.mjs`。
`stripe-create-checkout.js:94-113` と**同じ契約**で Session を組み立てる
（差分は `customer_email` → `customer` の 1 点だけ）。
🔴 `sk_test_` 以外の鍵と、branch deploy 以外の `QA_ORIGIN` は**受け付けずに中止**する。

### 🔴 秘密値をコマンドラインに書かない（2026-09-10 確定）

`STRIPE_SECRET_KEY=sk_test_... node ...` の形は **shell history にそのまま残る**ため **禁止**。

- `read -s`（入力を画面に出さない）で環境変数へ入れ、**終わったら必ず `unset`** する
- runbook §3.3（QA base の bootstrap）も同じ方式へ揃えた
- 🔴 **鍵を stdout / stderr / ログへ出さない。**
  Stripe のエラー本文は `Invalid API Key provided: sk_test_51****` のように
  **鍵の一部を含めて返す**ので、`qaTestClock.mjs` に `redact()` を入れ、
  `sk_` / `rk_` / `pk_` / `whsec_` 始まりと鍵そのものを `[REDACTED]` へ伏せる
- 🔴 鍵・Price id を repo に書かない（Netlify の Secret Scanning でビルドが落ちる）
- runbook §7 の禁止事項にも追記した

---

## 2026-09-10 経路 B: 専用 QA 会員を作成（カード入力の直前で停止）

### 実施

| # | 内容 | 結果 |
|---|---|---|
| 1 | QA `Customers` へ **経路 B 専用**の会員を 1 件だけ作成 | ✅ `qa+clock@keiba-intelligence.jp`（`reciXFkrrTlaIeRRK`）/ `free-registered` / `active` / `AccessEnabled=✓` / **`MembershipStartedAt` は空** |
| 2 | 経路 A の会員・台帳 | ✅ **残してある**（`Customers` 2 件 / `RewardLedger` 1 件は経路 A のもの）|
| 3 | 経路 B 会員の台帳 | ✅ **0 件**（これが 0 でないと 1→3→12→24 が観測できない）|

🟢 `MembershipStartedAt` が空から始まるので、**PR #127（初回請求だけ起点を書く）の検証もそのまま行える**。

### production への影響

- 基準値から**不変**: `Customers` **81** / `AuthTokens` **696** / `RewardLedger` **2** / `RewardRedemptions` **0**
- QA PAT で production base を読むと **403** のまま
- 本番 `/` `/pricing` `/mypage` = **200**

### 次（🔴 仕様所有者が実行する）

`STRIPE_SECRET_KEY` は Netlify で `is_secret=true` のため読めない。
`read -rs` で入力してもらい、`astro-site/scripts/qaTestClock.mjs start` で
Test Clock ＋ Customer ＋ Checkout Session を作る。手順は runbook §4.B。

---

## 2026-09-10 経路 B: 1 か月時点の read-only 確認（🟢 PR #127 が効いていることを実測）

決済は仕様所有者が完了。`qa+clock@keiba-intelligence.jp`。

### QA セッションの発行（🔴 magic link / SendGrid を使わない）

経路 A と同じ方法で、**QA 限定・当該会員限定**の署名付き Cookie をローカルで発行した。

- 鍵は **branch-deploy スコープの `SESSION_SIGNING_SECRET`**。
  🔴 production とは別値なので、**この Cookie は本番では通用しない**（実行前に照合）
- `tier` は QA レコードの `PlanType` から復元（認可の判定は従来どおりサーバー側 entitlement）
- 🔴 **production の auth / session の実装は一切変更していない**
- token はローカルファイルへ書き出し、**チャット・ログには出していない**

### 1 か月時点の実測

| 項目 | 値 |
|---|---|
| `PlanType` | ✅ `free-registered` → **`premium`** |
| `Status` | ✅ `active` |
| 🟢 **`MembershipStartedAt`** | ✅ **`2026-09-10`（入った）** |
| `ContractPriceYen` / `ContractPriceId` / `ContractCurrency` / `ContractStartedAt` | ✅ **4 列とも保存** |
| `RewardLedger` | ✅ **1 件**・`accrual` / **100 pt** / `PeriodMonths=1` |
| `/mypage` 会員ランク | ✅ **Bronze** |
| `/mypage` 継続月数 | ✅ **1 か月** |
| `/mypage` KIリワード残高 | ✅ **100 pt** |
| `/mypage` 今月の積み上げ | ✅ **100 pt** |
| `/mypage` 現在の契約価格 | ✅ **¥3,980** |
| `/mypage` 継続価格ロック | ✅ **適用中** |

🟢 **PR #127 が本番経路で効いていることの実測。**
経路 A の会員（`#127` の反映**前**に決済）は `MembershipStartedAt` が**空のまま**、
経路 B の会員（反映**後**に決済）は **入っている**。
初回請求（`billing_reason = subscription_create`）でだけ書く実装が期待どおり動いた。

### production への影響

- 基準値から**不変**: `Customers` **81** / `AuthTokens` **696** / `RewardLedger` **2** / `RewardRedemptions` **0**
- QA PAT で production base を読むと **403** のまま
- 本番 `/` `/pricing` `/mypage` = **200**

### 🔴 発見: QA から magic link を要求すると **production の SendGrid で実送信される**

QA base の `AuthTokens` に 1 件（`2026-09-10T10:35:34Z` / `qa+clock@keiba-intelligence.jp`）。
これは **QA branch deploy で magic link が要求された**記録。

- `netlify/functions/send-magic-link.js` は
  **AuthTokens へ挿入（:102）したあと `sgMail.send()`（:181）**する。
  行が残っている＝**送信まで到達している**。
- 🔴 **`SENDGRID_API_KEY` は `all` スコープのまま**なので、QA branch deploy は
  **production の SendGrid アカウントで実際にメールを送る**。
- 今回の宛先は**受信できないアドレス**なので、**バウンスが本番の送信者評価に付く**。
- 🔴 **送信を止める env フラグは実装に無い**（`send-magic-link.js` に該当分岐なし）。

**未確定（仕様所有者の判断待ち）**:
1. branch-deploy スコープへ **ダミーの `SENDGRID_API_KEY`** を入れて QA から送れなくするか
2. 送信を止める env フラグ（例: `MAIL_SEND_ENABLED`）を実装するか
3. QA では magic link を**運用ルールとして使わない**（今回の Cookie 方式で通す）だけにするか

🔴 いずれも env 変更・コード変更なので**未実施**。

---

## 2026-09-10 QA harness 修正: 請求境界ちょうどで止めない

### 原因（仕様所有者が Stripe Test Mode を独立確認して確定）

| invoice | status | `amount_paid` |
|---|---|---|
| 2026-09-10（初回）| `paid` | > 0 |
| 2026-10-10（更新）| `paid` | > 0 |
| **2026-11-10（更新）** | 🔴 **`draft`** | **0** |

`2026-11-10` の invoice は **存在するが `draft`**。`automatically_finalizes_at` は
**作成時刻 + 1 時間**。`qaTestClock.mjs` が請求境界**ちょうど**で停止して `ready` と判定するため、
**自動 finalize の前に観測していた**。

🔴 **webhook 不達ではない。** 台帳が 2 件 / 200 pt / Bronze だったのは正しい観測だった。

### 修正（🔴 production コードは変更しない。PR #125 内の QA harness / runbook だけ）

`astro-site/scripts/qaTestClock.mjs`:

- `settle(clockId)` を追加。**未確定の invoice が無くなるまで**、
  `automatically_finalizes_at` を過ぎるところまで Clock を進める
- `advance` は **開始時**と**毎月の checkpoint** で必ず `settle()` を通してから ready とする
- `settle` サブコマンドを追加（境界で止まっている現在位置を確定させる用）
- 🔴 **手動 finalize / 手動 pay で回避しない**（本番と違う経路になり検証にならない）
- 🔴 請求境界は **anchor** で数え、確定待ちに進めた時間を翌月へ繰り越さない
  （毎月 `frozen_time + 1 か月` だと 1 時間ずつずれ、24 回で丸 1 日ずれる）
- 支払い済み判定は `status === 'paid' && amount_paid > 0`

runbook §4.B にも同じ内容を追記した。

---

## 2026-09-10 経路 B（Test Clock）1→3→12→24 か月 E2E 完了・**全 PASS**

管理者が実会員と同じ決済後の会員クラブ進捗を `/mypage` で目視できる状態を、
**production から完全に隔離した環境**で通しで確認した。

| 時点 | 支払い済み invoice | 台帳 | 合計 pt | 継続月数 | ランク | `/mypage` |
|---|---|---|---|---|---|---|
| 1 か月 | 1 | 1 件 | **100** | 1 か月 | **Bronze** | ✅ Bronze / 1 か月 / 100 pt / ¥3,980 |
| 3 か月 | 3 | 3 件 | **300** | 3 か月 | **Silver** | ✅ Silver / 3 か月 / 300 pt / ¥3,980 |
| 12 か月 | 12 | 12 件 | **1,200** | 12 か月 | **Gold** | ✅ Gold / 12 か月 / 1,200 pt / ¥3,980 |
| 24 か月 | 24 | 24 件 | **2,400** | 24 か月 | **Platinum** | ✅ Platinum / 24 か月 / 2,400 pt / ¥3,980 |

- 各 accrual の `PeriodMonths` は**すべて 1**／`EntryId` の**重複なし**／`Points` は**全件 100**
- 🔴 **`MembershipStartedAt` は `2026-09-10` から一度も動かない**（23 回の更新請求を経ても）
- `ContractPrice*` **4 列とも初回値のまま**／`PlanType` `premium`・`Status` `active`／`RewardRedemptions` 0
- 🔴 **production は全工程を通して `81 / 696 / 2 / 0` で不変**、QA PAT → production は常に **403**
- 🟢 **表示だけの偽装をしていない**。本番と同じ
  `stripe-webhook.js` → `RewardLedger` → `membershipView.js` を通した結果

🟢 **PR #127 の対照実験になった。**
経路 A（`#127` 反映**前**に決済）は `MembershipStartedAt` が**空のまま**、
経路 B（反映**後**）は **`2026-09-10`** が入り、24 回の請求を通して動かなかった。

---

## 2026-09-11 QA 完全分離の総点検（メール以外は隔離済み・メールは PR #129 で解決）

| 経路 | 隔離 | 根拠 |
|---|---|---|
| **Airtable** | ✅ **二重** | branch-deploy の base が QA ／ QA PAT は production base へ **403** |
| **Stripe** | ✅ | branch-deploy は Test Mode 鍵（Session id が `cs_test_…`）。webhook も Test の別 endpoint |
| **セッション Cookie** | ✅ | branch-deploy の `SESSION_SIGNING_SECRET` は production と**別値** |
| **メール（SendGrid）** | 🟢 **PR #129 で解決** | `all` スコープのままだった。下記 |
| production env | ✅ | 全 25 env で**注入値の変化 0 件** |
| production のページ | ✅ | 全工程を通して **200 / 302** |
| production の会員データ | ✅ **QA 由来 0 件** | 下記 |

🔴 **メールだけが唯一の穴だった。**
しかも magic link に限らず、送信する Netlify Function **8 つすべて**が QA から到達できた。
PR #129（`fix/preview-mail-isolation`）で共有ガードを 8 つ全部へ入れて塞いだ。
🔴 **`SENDGRID_API_KEY` の env 変換はしていない**（production の値を取りこぼすと
本番の全メールが止まり、しかも Deploy Preview は塞げないため）。

runbook §4.9 に総点検表を、§7 の禁止事項に
「QA から magic link を要求しない」を追記した。

### 🔴 件数の基準値は固定値ではない（2026-09-11 に判明）

`Customers` 81 / `AuthTokens` 696 は **2026-09-10 時点のスナップショット**で、
本番は**実ユーザーの登録で増える**。実際 2026-09-10 16:16Z に **82 / 697** へ増えた。
中身は `Source=keiba-intelligence` / `free-registered` の**実ユーザーの新規登録 1 件**
（＋その magic link トークン 1 件）で、QA 作業とは無関係
（時刻も PR #129 の本番反映 `83fb5437` より前）。

🔴 **「件数が基準値と一致すること」を隔離の判定に使わない。** 使うのは:

1. **QA 由来の行が production に 0 件**（`qa+…` / `example.invalid` / `qa-stripe-testmode` を
   全 4 テーブルで走査 → **実測 0 件**）
2. `RewardLedger` に **QA の 25 件が混ざっていない**（実測 **2 件**のみ・どちらも実会員）

### PR #129 の本番反映後の実測

| 対象 | 結果 |
|---|---|
| QA の送信 8 関数すべて | **503 `mail_disabled_on_preview`** |
| 本番 `send-magic-link`（空 body）| **400 `Email is required`** ＝ ガードで止まっていない |
| QA の `/` `/pricing` `/mypage` / guest / webhook | **200 / 302 / 400**（従来どおり）|

## 2026-09-11 継続リワードの対象決済方式・移行時の引継ぎ・買い切り会員（仕様確定 → 実装）

正本: `docs/MEMBERSHIP_REWARDS.md` §7.10 / `docs/decisions.md`（2026-09-11）/ `docs/spec.md`

### 現行実装との差分

| # | 新仕様 | 現行実装 | 対応 |
|---|---|---|---|
| 1 | 継続リワードの主対象はクレジット継続決済 | 支払い方法の概念が**どこにも無かった** | `rewardScope.js` を新規追加（純関数）|
| 2 | 銀行振込 → クレジット移行で継続月数を引き継ぐ | 🔴 **引き継げていなかった**（下記）| `resolveTenureMonths()` に台帳前期間の引継ぎを追加 |
| 3 | 引き継いだ月数でランクも継続 | 2 の結果として落ちていた | 2 で解消 |
| 4 | 買い切りはポイント蓄積の主対象にしない | 銀行振込経路だけ除外（`BANK_PLAN_TERM_MONTHS` に `lifetime` 無し）。**他経路は素通し** | `appendEntry()` で全経路を塞いだ |
| 5 | `CreatedAt` を加入日に使わない | 元々使っていない | ガードテストで**固定** |
| 6 | 根拠不明は推測しない | `resolveTenureMonths` は `pending` を返していた | 維持 ＋ テストで固定 |

🔴 **2 が実害のあった欠落。**
台帳が動く前から銀行振込で続けていた会員がクレジットへ移行すると、
`resolveTenureMonths()` は「台帳が空でないなら台帳が正」で分岐するため、
**継続月数が台帳の 1 件ぶんへ落ちていた**（起点 2025-04-10 の会員なら 17 か月 → 1 か月、
**Gold → Bronze へ降格**）。

### 実装

| ファイル | 変更 |
|---|---|
| `src/lib/membership/rewardScope.js` | **新規**。支払い方法・対象範囲・買い切り判定（純関数・認可に非関与）|
| `src/lib/membership/rewards.js` | `preLedgerMonths()` を追加し、`resolveTenureMonths()` で台帳前期間を足す |
| `src/lib/membership/airtableStore.js` | `appendEntry()` で **accrual のみ**、買い切りと**証拠から分かる**ときだけ止める |
| `src/lib/membership/rewardScope.test.mjs` | **新規**。指定 9 項目を固定 |
| `src/lib/membership/membershipE2E.test.mjs` | fixture の起点を**実データ準拠**（＝最初の支払い成功日）へ |
| `package.json` | `test:membership` へ追加 |

- 🔴 引継ぎの計算は **単調非減少**（移行前 ≦ 移行後）。テストで固定した
- 🔴 買い切りの遮断は **positive identification のときだけ**。
  `plan_type` が読めない・空・未知、会員レコードが無い場合は**止めない**
  （台帳は再生成できないため、誤って止めると支払い済みの月が永久に欠落する）
- 🔴 **交換（redemption）は止めない**（過去に積んだぶんは使える）
- 🔴 **認可・entitlement・契約価格・既存 3 列には一切触っていない**

#### 🔴 意図的な非付与を「書込失敗」と区別する（2026-09-11 追加修正）

最初の実装は遮断時に `STORE_RESULT.UNAVAILABLE` を返していた。
`stripe-webhook.js` の `membershipResultFromStore()` は
`applied` / `already` **以外をすべて FAILED** として扱うため、
**正常な非付与が 500 になり、Stripe が同じイベントを再送し続ける**状態だった
（買い切り会員が支払うたびに無限再送）。

- `STORE_RESULT.NOT_APPLICABLE`（**仕様どおりの非適用**）を追加し、遮断時はこれを返す
- `membershipResultFromStore()` は `not-applicable` を **SKIPPED**（＝ 200・再送不要）へ写す
- 同じ危険が `redeemHandler.js` の `settlePoints()` にもあった
  （非 `UNAVAILABLE` を一律「減算成立」と見なしていた）。
  **`applied` / `already` だけ**を成立扱いへ狭めた

| store の戻り | webhook | HTTP |
|---|---|---|
| `applied` / `already` | OK | 200 |
| **`not-applicable`** | **SKIPPED** | **200** |
| `unavailable` | FAILED（再送させる）| 500 |

#### 🔴 非付与のときは `MembershipStartedAt` も書かない（2026-09-11 追加修正 2）

`recordPaidPeriod()` は台帳へ積んだあと、初回請求（`subscription_create`）なら
`saveMembershipStart()` を呼ぶ。付与を止めた買い切り会員でもこれが走っていたため、
**起点が空の買い切り会員に、新しい Stripe 初回請求日が「加入日」として入る**状態だった。
継続月数の根拠が汚れるので、`not-applicable` のときは**起点の書き込みも行わない**。

🔴 `unavailable`（本当に書けなかった）では止めない。再送で復旧させる。

**実ハンドラを通したテスト**（`stripeWebhook.test.mjs`）:
買い切り会員（`plan_type=lifetime` / `ExpirationDate=2099-12-31`）へ
`invoice.payment_succeeded` を **`subscription_create` / `subscription_cycle` の両方**で通し、

- `RewardLedger` へ **POST されない**（🔴 stub が POST も記録するよう直した。
  記録していないと「積まれていない」の主張が素通りする）
- 🔴 **`MembershipStartedAt` へ PATCH されない**（起点を作らない・変えない）
- webhook が **200**・`membership_not_recorded` を返さない（＝再送を要求しない）
- `PlanType` / `plan_type` / `Status` / `AccessEnabled` / `ExpirationDate` /
  `ContractPrice*` を **一切書き換えない**（永久閲覧権限が不変）
- 再送が来ても毎回 200（無限再送にならない）
- 🔴 買い切り**でない**会員は従来どおり台帳へ積まれる（遮断が広がっていない）

### 退行検出の実測

| 注入した退行 | 結果 |
|---|---|
| 台帳前期間の引継ぎを外す | **3 件 fail** |
| 買い切りの遮断を外す | **1 件 fail**（＋ 実ハンドラ側 **2 件 fail**）|
| **遮断時に `UNAVAILABLE` を返す**（＝不具合 1 の再現）| 実ハンドラ側 **3 件 fail** |
| **非付与でも起点を書く**（＝不具合 2 の再現）| 実ハンドラ側 **2 件 fail** |

いずれも戻すと全 pass。

### 既存会員への影響

- **継続月数が減る会員はいない**（引継ぎは加算のみ）
- 台帳と起点が同じ日の会員（＝現行の全 Stripe / 銀行振込会員）は **月数が変わらない**
- 起点が台帳初回より**前**にある会員だけ **月数が増える**（本来の引継ぎ）
- 🔴 **契約・閲覧権限・契約価格は変わらない**

---

## 2026-09-11 プレビュー環境からのメール送信を塞いだ（production SendGrid の隔離）

正本: `docs/decisions.md`（2026-09-11）

### 背景

2026-09-10 の QA（branch deploy）でマジックリンクを要求したら、
**production の SendGrid アカウントで実際にメールが飛んだ**。
`SENDGRID_API_KEY` が `all` スコープのため。受信できない QA アドレス宛だったので
**バウンスが本番の送信者評価に付いた**。

### 調査で分かった範囲

🔴 **magic link だけの問題ではなかった。** メールを送る Netlify Function は **8 つ**あり、
**すべてプレビュー / ブランチデプロイから到達できた**。

`bank-transfer-application` / `contact-form` / `send-magic-link` / `send-alert` /
`register-free` / `send-test` / `send-broadcast` / `send-payment-confirmation-auto`

### 実装

- `src/lib/mail/previewMailGuard.js`（新規・純関数）。判定は既存の `isPreviewHost()` に一本化
- **8 つすべて**へ早期 return を追加。🔴 **送信に付随する書き込みより前**に置いた
- `test:mail-guard` を追加し、**`npm run build` にも組み込んだ**

🔴 **fail-closed の向きは「本番のメールを誤って止めない」側。**
本番ホストでは常に送る。ホストが読めないときも止めない。
止めるのは「プレビューだと**判定できた**とき」だけ。

### テストで固定したこと

1. 本番ホスト（`keiba-intelligence.jp` / `www.` / `keiba-intelligence.netlify.app` /
   大文字 / ポート付き）では**止めない**
2. ホストが空・未定義でも**止めない**
3. Deploy Preview / ブランチデプロイ / localhost / `.local` では**止める**
4. **送信する関数を数え漏らしていない**（`netlify/functions` を走査して一覧と突き合わせる）
5. 8 つすべてでガードが**ハンドラ内**にあり、**送信・書き込みより前**にある
6. ブロック時に**早期 return** している / 応答に秘密値を含まない

### 退行検出の実測

| 注入した退行 | 結果 |
|---|---|
| `send-magic-link` からガードを外す | **2 件 fail** |
| 本番ホストも止めてしまう | **2 件 fail** |

いずれも戻すと全 pass。

### production env は変更していない

🔴 `SENDGRID_API_KEY` を `all` → コンテキスト別へ割る案（A）は**採らなかった**。
production の値を取りこぼすと**本番の全メールが止まる**うえ、
**Deploy Preview は塞げない**ため。

---

## 2026-09-11 QA 環境の後片付け（runbook §5）— 6 項目すべて完了

`docs/QA_STRIPE_TESTMODE_RUNBOOK.md` §5 に沿って Stripe Test Mode 隔離 QA 環境を撤去した。
実測は同書 **§5'** が正本。ここでは判定と残件のみ記録する。

### 判定

| # | 対象 | 結果 |
|---|---|---|
| 1 | Netlify env（branch-deploy 7 値）| ✅ 削除 |
| 2 | branch deploy 5 件 | ✅ 削除（残 0 件・QA ホスト 404）|
| 3 | `allowed_branches` | ✅ `["main"]` へ復帰 |
| 4 | ブランチ `qa-stripe-testmode` | ✅ remote / local とも削除（`1b7b4471`）|
| 5 | Stripe Test の Customer / Test Clock / Webhook 送信先 | ✅ 削除 |
| 6 | Airtable QA base / QA PAT | ✅ base 削除・PAT 失効 |

### 🔴 production 不変（実測）

- production に注入される env **24 キー**の sha256 突き合わせ → **変化 0 件**。欠落・追加なし
- `build_settings` は `allowed_branches` 以外 **差分 0 件**
- 本番 `/` `/pricing` `/mypage` **200** / guest 予想 **302**
- `origin/main` は `29ce9df1` のまま不変。QA の marker コミットは `main` へ入っていない（確認済み）

### 設計判断

- **`AIRTABLE_*` を `all` へ再統合しなかった。** §5 の指示は「`all` の 1 値へ戻す」だが、
  それには `updateEnvVar` で **production の値レコードを書き換える**必要があり、§3.5 で最も危険と
  位置付けた経路をもう一度通ることになる。`deleteEnvVarValue` で branch-deploy の値だけを消せば
  production に触れずに同じ結果（注入値は `all` と等価）になるため、そちらを採った。
  残る差は**構造上の見た目だけ**。再統合が必要なら別途、承認のうえで行う。
- **`SESSION_SIGNING_SECRET` の branch-deploy 値は残した。** QA 開始前から存在したスコープで、
  変換前の値は記録が無く復元できない。現在値は production と別値であり、残すほうが隔離を保てる。

### 残件

**無し。§5 の 6 項目はすべて完了した。**

2026-09-11 に Stripe（Test Mode ダッシュボード）と Airtable（UI）をブラウザ操作で実施:

- **Stripe**: Test Clock `KI QA membership tenure` を完了（＝削除、紐づくサブスクも即時キャンセル）／
  Customer `qa+clock@…` は Test Clock 完了に伴い消滅／Customer `qa+stripe-testmode@…`
  （`cus_VEVRM…`）を削除（`DELETE /v1/customers/… 200 OK`）／
  QA branch deploy 宛の Webhook 送信先（`we_1UE1cW…`）を削除 → 送信先 0 件
- **Airtable**: QA base `keiba-intelligence QA - Stripe Test Mode`を削除／
  QA PAT `KI QA Stripe Test Mode` を失効（トークン 20 → 19 件）

🔴 **base の同定は名前ではなく id の sha256 で行った。** ワークスペースには
production base が `keiba-intelligence` という名前で別に存在するため、名前一致は危険。
後片付け前の env スナップショット（branch-deploy `AIRTABLE_BASE_ID`）と sha256 が一致することを
確認してから削除し、production base の存続も確認した。

🔴 `STRIPE_*` は Netlify の secret env（`is_secret=true`）で **API / CLI / UI のどこからも値を読めない**。
Stripe 側の後片付けは**ダッシュボードでしか実施できない**。

### 🟡 範囲外として残したもの（本タスクでは触っていない）

- Stripe Test の Customer `0510apolon@gmail.com` と**有効なサブスクリプション 1 件**。
  本 QA で作成した `qa+…` の 2 会員ではなく、本書「🔴 cleanup / Live Mode — 承認境界（未実施）」
  §A-2 が扱う別タスク（2026-09-01 E2E の残骸）に該当すると見られる。同節は承認待ちのため、
  **独断で削除していない**。

🟡 production Airtable の行数・QA 由来行の走査は**本作業では再確認していない**
（production PAT の読み出しが権限で拒否されたため。迂回はしていない）。
本作業は branch-deploy スコープの値と QA 側リソースしか触っておらず、production base へは
一度も接続していない。最後の実測は §4.9（2026-09-11・QA 由来行 0 件）。

## 2026-09-11 方針変更 — Stripe Test を恒久 UAT 環境にする（コード側を実装、環境側は承認待ち）

**Stripe Test は一回限りの QA ではなく、管理者が実ユーザー体験を定期的に目視確認する
恒久 UAT 環境として残す。** production と完全隔離した専用テスト会員・ログイン・決済・
/mypage 確認経路を正本として固定した。

正本: **`docs/UAT_PERMANENT_ENV.md`**。
`docs/QA_STRIPE_TESTMODE_RUNBOOK.md` は「2026-09-10 の一回限り QA の記録」へ格下げし、
冒頭に方針変更バナーを入れた（同書 §5 を恒久環境に対して実行しないこと）。

### 実装した内容（コード）

| ファイル | 役割 |
|---|---|
| `src/lib/auth/uatLogin.js` | 判定のみの純関数。I/O を持たない |
| `netlify/functions/uat-login.js` | 薄いアダプタ。body から合言葉を取り、セッションを発行 |
| `src/lib/auth/uatLogin.test.mjs` | 安全契約テスト 13 件 |
| `src/lib/auth/uatLogin.guard.test.mjs` | 静的ガード 7 件（`npm run test:auth` に同梱） |

### 🔴 ログイン経路の安全契約（7 つ）

1. **本番ホストでは常に無効**（`isPreviewHost` が false なら**メソッドを問わず 404**）
2. `UAT_LOGIN_KEY` 未設定なら **503**（fail-closed）
3. **合言葉を URL に載せない。** 受け取りは **POST の body だけ**。
   GET は合言葉を受け付けず入力フォームを返すだけ
4. 照合は **timing-safe**
5. 不一致は **404**（違うと教えない）
6. 🔴 **固定 1 アドレスの `free` セッションしか発行できない。**
   宛先も tier もリクエストから受け取らない。**有料 tier を発行できない**
7. 合言葉を message / log / レスポンスに含めない

🔴 **free 固定の理由**: premium を直接発行できると、確認したい体験そのもの
（決済 → `stripe-webhook` → `refresh-session`）を迂回することになる。
premium は Test Mode の実決済を通ってのみ成立する。

🟢 **production の認証・magic link・SendGrid は一切変更していない。**
`previewMailGuard`（PR #129）も緩めていない。UAT で magic link は使わない。

### 設計判断

- **トポロジは同一サイトの長寿命ブランチ `uat`**（branch-deploy スコープ）。
  2026-09-11 の総点検で隔離 6 経路すべてが実測済みの方式であり、「最小構成」に合致する。
  専用 Netlify サイトは作らない。
- **セッション発行は共通モジュール（`signSession` / `serializeSessionCookie`）をそのまま使う。**
  署名を自前実装しない（ガードテストで再実装を禁止）。
- **`SESSION_SIGNING_SECRET` の branch-deploy 値を §5 の後片付けで残しておいたので、
  恒久 UAT で再発行が不要になった。**

### テスト

`npm run test:auth` 相当 **173 → 180 件すべて pass**（新規 20 件を含む）。
ガードの有効性を変異テストで確認: `UAT_LOGIN_TIER` を FREE → PREMIUM に書き換えると
**2 件が失敗**し、戻すと全件 pass。

### 🔴 未実施（仕様所有者の承認・作業が要る）

`docs/UAT_PERMANENT_ENV.md` §9 の 8 項目。いずれも **PAT / secret / 合言葉の値そのもの**を
扱うため Claude は実行しない（値を見ない・持たない）。

UAT base 作成 / UAT 専用 PAT 発行 / スキーマ作成 / UAT 会員 1 行 /
`uat` ブランチ作成（`main` ＋ `uat-marker.txt`）/ `allowed_branches` に `uat` 追加 /
branch-deploy env 9 キー / Stripe Test の webhook 送信先作成。

🔴 `uat` ブランチは**本 PR が `main` に入ってから**作る（ログイン関数が含まれている必要がある）。

## 2026-09-12 UAT base bootstrap の 422 を恒久修正（`dateTime` の `timeFormat` 欠落）

`npm run qa-base:bootstrap -- --apply` が **Customers の作成で 422
`INVALID_FIELD_TYPE_OPTIONS_FOR_CREATE`** で停止した。手動で schema を作らず、スクリプト側を直した。

### 原因

**`dateTime` は作成時に `timeFormat` が必須**だが、`isoTime` 定数が
`{ dateFormat, timeZone }` だけで `timeFormat` を持っていなかった。
正本: https://airtable.com/developers/web/api/field-model

🔴 **読み取り時に返る形と、作成時に要求される形が違う**のが根本。
TABLES は production から Metadata API で読んだ schema を元にしており、
読み取り結果をそのまま送ると落ちる列がある。

該当は Customers の **6 列**（`ExpirationDate` / `有効期限` / `CreatedAt` /
`UnsubscribedAtAnalyticsKeiba` / `UnsubscribedAtKeibaIntelligence` /
`LastNewsletterSentAt`）。AuthTokens の 2 列（`ExpiresAt` / `CreatedAt`）も同じ形なので、
Customers を直しただけでは次で落ちていた。共通定数を直したので 8 列すべてが解消した。

他の列は仕様上問題なしを確認:
`number.precision`（0〜8・必須）/ `checkbox.icon`・`color`（`check`・`greenBright` は有効）/
`singleSelect`・`multipleSelects` の `choices`（name のみ・作成時に id を付けない）/
`date` は `dateFormat` のみ。

### 修正

| 内容 | |
|---|---|
| `isoTime` に `timeFormat: { name: '24hour' }` を追加 | 🔴 **表示設定であり保存値（ISO）は変わらない ＝ production の意味は変えない** |
| `validateCreateField()` / `validateCreateSchema()` を新設 | 作成時 payload の妥当性を**送信前**に検証 |
| `main()` で **fetch より前**に検証 | 「1 テーブル作った所で 422 で止まり base が中途半端に残る」事故を防ぐ |
| 422 時のエラー本文を type + message で最大 300 字まで表示 | 従来は 60 字で切れて原因が読めなかった |

`fieldSignature()` は `timeFormat` を見ないため、**`--check` の判定は変わらない**。

### テスト

`npm run test:qa-base` **13 → 34 件すべて pass**。
変異テストで有効性を確認: `timeFormat` を削除して 422 当時の状態に戻すと **2 件 fail**、戻すと全件 pass。

### 維持したもの

- レコードの読み書きをしない（作るのはテーブルと列だけ。`--check` の件数確認のみ read）
- 既定は dry-run
- POST 先は Metadata API の**対象 base のみ**

### 🔴 追加: `assertNotProduction()` を fail-closed にした（同日・仕様所有者の指示）

従来は `if (prodBaseId && qaBaseId === prodBaseId)` で、**production 側の base id が
未設定だと誤爆チェックが素通りしていた**（fail-open）。比較相手が無ければ
「production と同じ base か」を判定できないので、**判定できない場合も中止する**よう変更した。

中止する 3 ケース（いずれも**ネットワークへ出る前**に停止）:

| # | 条件 | メッセージ |
|---|---|---|
| 1 | `AIRTABLE_QA_BASE_ID` 未設定 / 形式不正 | `対象 base（AIRTABLE_QA_BASE_ID）が未設定` |
| 2 | `AIRTABLE_BASE_ID`（production）未設定 | `production base（AIRTABLE_BASE_ID）が未設定。誤爆チェックが成立しないので中止する` |
| 3 | QA ID = production ID | `対象が production base と同じ。中止する` |

前後の空白は `trim()` して扱う（空白だけの値は未設定と同じ扱い。空白で等値判定を
すり抜けられないことをテストで固定）。

実挙動でも 3 ケースすべて停止することを確認済み。
`npm run test:qa-base` は **34 → 39 件すべて pass**。
変異テストで有効性を確認: fail-closed 判定を削って fail-open に戻すと **1 件 fail**、戻すと全件 pass。

### 🔴 追加: `--check` が extra table を見逃していた（同日・実測で判明）

`--apply` 後の `--check` が **「実際 5 テーブル / 58 列」なのに PASS** していた。
正本は **4 テーブル / 57 列**なので不一致である。

原因: `diffSchema()` は **期待するテーブルだけを走査**しており、
`actualTables` にしか無いテーブルを見ていなかった。
列の extra は「Airtable が既定で足す列があるため許容」という設計だが、
**テーブルの extra まで同じ扱いになっていた**。
Airtable の UI で base を作ると既定のテーブル（`Table 1` 等）が残るため、これを見逃す。

修正:

- `diffSchema()` が `extraTables`（`name` / `id` / `fieldCount`）を返し、
  **1 件でもあれば `ok: false`**（＝ `--check` は exit 1）
- 🔴 **列の extra は従来どおり許容**（テーブルの extra とは扱いが違う。テストで固定）
- `--check` は extra table の **name / id / 列（名前:型）/ レコード件数**を出す
  （削除してよいか判断するのに要るため。read-only）
- 🔴 **このスクリプトはテーブルを削除しない。** `DELETE` を持たないことをテストで固定

`npm run test:qa-base` **39 → 44 件すべて pass**。
変異テストで有効性を確認: extra table の検出を削ると **1 件 fail**、戻すと全件 pass。

既存ガード「レコードへのアクセスは --check の件数確認だけ」は
呼び出し本数を 1 に固定していたが、extra table の件数確認が増えたため
**本数固定をやめ、「どの呼び出しも `maxRecords` 付きの GET であること」を全件検証する形へ一般化**した
（意図は維持・検証範囲はむしろ拡大）。

🔴 **今回の未完成 UAT base には触っていない**（削除・再作成をしていない）。
スクリプトは冪等（既にあるテーブルは作り直さない）なので、そのまま `--apply` を再実行できる。

### 未実施

仕様所有者による PAT 再入力 → dry-run → `--apply` → `--check`。
`--check` の 403 は 4 テーブル未作成の段階のものなので、`--apply` 後に改めて判定する。

## 2026-09-12 UAT 決済前 baseline の記録と、無料会員表示の意味的不整合の修正

### 1. 決済前 baseline（仕様所有者が UAT `/mypage` で観測）

修正前の UAT `/mypage`（**無料会員としてログインした状態**）:

| 項目 | 観測値 |
|---|---|
| 契約価格 | **準備中** |
| 会員ランク | **準備中** |
| 継続月数 | **準備中** |
| `RewardLedger` 由来のポイント | **0 pt** |

🔴 これは **Test Mode 決済前の baseline** として記録する。
決済後に 7 項目（契約価格 / 価格ロック / ランク / 継続月数 / 残高 / 今月の積み上げ /
次ランク進捗）が**実値**へ変わることを確認する。
🔴 **決済後も「準備中」が残る場合は完成扱いにせず、その場で原因を切り分ける**
（webhook → Airtable → `refresh-session` の順に追跡する）。
🔴 UI 修正による見かけの辻褄合わせ・仮値の投入はしない。

### 2. 無料会員表示の意味的不整合を修正

baseline の観測から、**表示の意味づけ自体が誤っている**ことが判明した。

- 無料会員は「こちらがデータを出せていない（＝準備中）」のではなく、
  **プレミアムを始めていないので制度が動いていない（＝未開始）**
- 「準備中」を出すと、**正常な状態がこちらの不具合のように見える**
- 同様に「あと◯pt」「次のプレゼントまでの進捗」も、制度が始まる前に出す意味がない

正本 `docs/MEMBERSHIP_REWARDS.md` に沿って、表示状態を次のとおり分けた。

| 状態 | 契約価格 / 価格ロック | ランク・継続月数・リワード・次ランク | 次のプレゼント進捗 |
|---|---|---|---|
| **無料会員（未開始）** | **—** | **プレミアム加入後に開始** | **出さない** |
| プレミアム（データ未確定）| 準備中 | **準備中**（従来どおり）| 準備中（従来どおり）|
| プレミアム（データあり）| 実値 | 実値 | 実値 |

#### 🔴 解約済み会員を巻き込まない

解約すると tier は無料へ戻るが、**ポイントは 90 日間は生きている**（§7.1）。
ここを一律「未開始」にすると、残高と猶予の案内が消えてしまう。
そこで未開始の判定は **`!isPaid` かつ会員履歴が 1 つも無いとき**に限定した
（`membershipStartedAtIso` / `contractPrice` / `cancelledAtIso` / 台帳エントリのいずれも無い）。

#### 変更点

| ファイル | 内容 |
|---|---|
| `src/lib/membership/membershipView.js` | `MEMBERSHIP_STATUS.NOT_STARTED` と `notStarted` を追加。未開始なら status を `not_started` にし、**数値・進捗を null** にする |
| `src/pages/mypage.astro` | 未開始は「—」「プレミアム加入後に開始」を出し、**進捗ブロックとカタログのバッジを描かない** |
| `membership.test.mjs` | 回帰テスト 7 件（未開始 / 進捗非表示 / guest / プレミアムは pending 維持 / 解約済み・台帳ありを未開始にしない / 文言が別物）|
| `membershipCopy.guard.test.mjs` | 静的ガード 5 件（`PENDING` 直書きの禁止・進捗ブロックの位置・バッジ抑止・契約価格の `—`）|

🔴 **entitlement・認可・ポイント計算ロジックは変更していない。**
`rewards.js` / `ranks.js` / `priceLock.js` / `tiers.js` に差分は無く、変更は**表示の分類だけ**。

#### テスト

`test:membership` **356 pass** / `test:auth` **180 pass** / `test:billing` **61 pass** / `astro build` **成功**。
変異テストで有効性を確認:
`CLUB_ROWS` を `PENDING` 直書きへ戻すと **guard 1 件 fail**、
`notStarted` を常に false にすると **2 件 fail**。いずれも戻すと全件 pass。

### 3. 未実施

UAT での **無料 → Test 決済 → プレミアム**の表示遷移確認。
決済は仕様所有者の操作（合言葉・カード入力）が要るため未実施。

## 2026-09-12 UAT 決済が Premium に反映されなかった件 — 根因・復旧・再発防止

### 症状

UAT で Test Mode の決済が成立（Checkout complete / paid / ¥3,980 / Subscription active）したのに、
UAT Airtable の `Customers` は `PlanType=free-registered` のままで、
`MembershipStartedAt` / `ContractPrice*` も空、`RewardLedger` も 0 件だった。

### 🔴 根因 1: webhook の署名シークレット不一致（Airtable へ到達していなかった）

Stripe の配信結果を read-only で確認したところ、**4 件すべて HTTP 400**、
応答本文は **`{"error":"invalid_signature"}`**（＝**こちらの関数自身が返した JSON**）。
エラー発生率 **100%**。処理は **Airtable に到達する前**に終わっていた。

`handler_failed` / `membership_not_recorded` / `customer not found` /
Airtable 401・403・422 は**いずれも発生していない**（そこまで進んでいないため）。

🟢 **コード側の不具合ではない。** `stripe-webhook.js` は `isBase64Encoded` を判定して
Buffer を `constructEvent` に渡しており、実装は正しい。
原因は `STRIPE_WEBHOOK_SECRET`（`branch:uat`）が KI UAT エンドポイントの
署名シークレットと一致していなかったこと。

🔴 **env は deploy 時に注入される。** 値を直しただけでは既存 deploy に反映されない。
必ず uat の再デプロイを通すこと（marker 更新で "no content change" のスキップを回避する）。

### 復旧（再決済なし・手動書換えなし）

シークレット修正 → uat 再デプロイ → Stripe で**既存イベントを再送**した。

| 再送 | 結果 |
|---|---|
| `checkout.session.completed` | **200 OK** |
| `invoice.payment_succeeded` | **200 OK** |

Airtable（read-only 確認）: `PlanType=premium` / `MembershipStartedAt=2026-09-12` /
`ContractPriceYen=3980` / `ContractPriceId=price_1UAsLM…` / `ContractCurrency=jpy` /
`ContractStartedAt=2026-09-12` / `CancelledAt` 空。
`RewardLedger` は **1 件のみ**（`accrual` / **100 pt** / `PeriodMonths=1`）。

🔴 **配信 4 回 ＋ 再送 2 回を経ても台帳は 1 件＝二重付与なし。** 冪等性が実地で確認できた。

🟡 Stripe の仕様で**再送できるのは各イベントの最新試行のみ**。古い試行からは再送できない。

### 🔴 根因 2（症状の第 2 段）: セッション Cookie が古いまま

復旧後も `/mypage` の上部は「無料会員」のままで、会員クラブだけが
Bronze / 1 か月 / 100 pt を表示していた。これは**表示の不整合ではなく正しい挙動**だった。

- 上部のプランと `isPaid` は **Cookie の tier** 由来 → free
- 会員クラブの数値は **Airtable** 由来 → 実値
- `notStarted` は会員履歴があるので false → 「未開始」ではなく実値を出す
- 契約価格が「準備中」、価格ロックが「—」だったのも
  `resolvePriceLock({isPaid:false})` → `not_applicable` の通りの結果

🟢 **`refresh-session` にも不具合は無かった。** 決済時点では webhook が失敗していたため
`changed:false` が正しく、その後 webhook を再送しても
**`refresh-session` は自動では走らない**（`?checkout=success` のポーリングか手動ボタンで走る）。

既存セッションのまま `/mypage` の「お支払い済みなのに反映されていない場合はこちら」を
押したところ、**7 項目すべてが実値**になった。

| 項目 | 実値 |
|---|---|
| 現在のプラン | **プレミアム** |
| 現在の契約価格 | **¥3,980** |
| 継続価格ロック | **適用中（ご契約中は加入時の価格を維持）** |
| 会員ランク | **Bronze** |
| 継続月数 | **1 か月** |
| KIリワード残高 | **100 pt** |
| 今月の積み上げ | **100 pt** |
| 次のランク（Silver）まで | **あと 2 か月**（進捗バー表示）|

予想ページも **プレミアム**表示になり、**馬単の買い目が実数値で解放**された
（例: 軸 7 → 2・3・6・8・10・11）。

### 🔴 再発防止: `refresh-session` の実ハンドラが未被覆だった

調査中に判明した**本当の弱点**は、**`refresh-session` を実際に動かすテストが 1 つも無かった**こと。
`refreshSession.guard.test.mjs` はソースを文字列として読む静的ガードで、実行はしていない。
決済反映の鎖の**最後の 1 手**が未被覆だった。

追加: `src/lib/auth/refreshSession.e2e.test.mjs`（**9 件**・`airtable` のみ差し替え、
ハンドラの実コードを実行。ネットワーク不使用）。

固定した鎖: **Airtable が premium（webhook が書いた状態）→ `refresh-session` が Cookie を
出し直す → その Cookie で entitlement が premium → 買い目が開く**。

あわせて次も固定した。
セッションの寿命を延ばさない／Airtable がまだ free なら昇格しない（事故当時の状態）／
レコードが無ければ降格しない／期限切れは free へ落とす／
ログインの入口にしない（401）／署名鍵が無ければ Cookie を出し直さない／POST 以外は 405。

`npm run test:refresh-session` を新設し、`npm run build` に組み込んだ。
変異テストで有効性を確認: `changed:true` を潰すと **2 件 fail**、
`PlanType` を見ないようにすると **3 件 fail**。いずれも戻すと 9/9 pass。

🔴 production には一切触れていない。Airtable の手動書換え・再決済もしていない。

## 2026-09-12 Stripe webhook の失敗を通知する（静かに壊れるのをやめる）

2026-09-12 の UAT 事故では、決済が成立しているのに webhook が
**400 `invalid_signature` で 4 件すべて失敗**し、Airtable が更新されなかった。
このとき**こちら側には何の通知も無かった**。気付けたのは、人が
Stripe ダッシュボードのエラー率を見に行ったからである。

🔴 この経路が壊れると「支払ったのに権限が開かない」になる。**黙って失敗させない。**

### 設計（決済経路を壊さないための制約）

| 制約 | どうしたか |
|---|---|
| 🔴 決済経路に SendGrid を持ち込まない | 送信は**既存の `send-alert`** に任せ、`stripe-webhook` からは HTTP で呼ぶ。`previewMailGuard` の適用対象（＝送信関数の集合）を増やさない |
| 🔴 本番ホスト以外では送らない | `webhookAlert.js` が**本番の独自ドメインだと分かったときだけ**通知を許す（fail-closed）。UAT / Deploy Preview からは送らない（PR #129 の隔離契約） |
| 🔴 未認証の入力でメールを撃たせない | 署名不正は誰でも起こせるため、**理由ごとに 6 時間で 1 通**だけ（Blobs で dedup） |
| 🔴 通知に秘密値・リクエスト内容を含めない | 入れるのは「理由」と「次に確認すること」だけ。テストで `whsec_` / `sk_` / `email` / `amount` などの混入を禁止 |
| 🔴 通知が失敗しても webhook の応答を変えない | 全体を try/catch で閉じ、`throw` しない。`AbortController` で 2.5 秒のタイムアウト |
| 多重送信より送り漏れを選ぶ | **記録してから送る**（送信後に記録すると、落ちたとき何度も送る） |

通知する理由は 2 つだけ: `invalid_signature` / `not_configured`。
未知の理由では送らない。

### 変更ファイル

| ファイル | 内容 |
|---|---|
| `src/lib/billing/webhookAlert.js` | 判定と本文組み立て（**純関数**・I/O なし）|
| `src/lib/billing/webhookAlert.test.mjs` | 15 件（本番ホスト限定 / dedup / 秘密値の非混入 / 決済経路の安全）|
| `netlify/functions/stripe-webhook.js` | 失敗 2 経路から `notifyFailureOnce()` を呼ぶ |
| `netlify/functions/send-alert.js` | `stripe_webhook_failed` のテンプレートを追加 |
| `package.json` | `test:billing` に追加（`npm run build` に載る）|

### テスト

`test:billing` **76 pass**（新規 15 を含む）／ `test:mail-guard` **15 pass**
（＝**送信関数の集合が変わっていない**ことの確認）／ `test:stripe` **63 + 17 + 6 pass**
（webhook の実ハンドラに影響なし）／ `test:auth` 180 ／ `test:membership` 356 ／
`astro build` 成功。

変異テストで有効性を確認: 本番ホスト判定を外すと **1 件 fail**、
時間窓の抑止を外すと **1 件 fail**。いずれも戻すと 15/15 pass。

### 🔴 追加: `stripe_webhook_failed` を外部から発火できないようにした（同日）

`send-alert` は認証を持たないため、**外部から `type: 'stripe_webhook_failed'` を
直接 POST すれば、webhook 側の 6 時間 dedup を迂回してメールを撃たせられた**。
通知を足したことで新しく開いた穴なので、同じ PR の中で閉じた。

#### 方式: 単回使用 nonce（🔴 新しい production secret / env は増やさない）

```
stripe-webhook                                 send-alert
  ① 本番ホスト判定 → ② 6h dedup 判定
  ③ dedup を通ったときだけ nonce を発行
     （乱数 32 バイト / Blobs `alert-nonces` に発行時刻を保存）
  ④ nonce を添えて POST  ───────────────▶  ⑤ この type のときだけ nonce を検証
                                              （形式 / 存在 / 5 分の有効期限 / 未来日時）
                                           ⑥ NG なら 403・送信しない（理由は返さない）
                                           ⑦ OK なら Blobs から削除（単回使用）→ 送信
```

- 🔴 **nonce を作れるのは webhook だけ**。しかも **dedup を通ったときしか作らない**ので、
  外部から dedup を迂回することもできない
- 🔴 **検証できなければ送らない**（nonce 無し / 不明 / 期限切れ / Blobs が読めない）
- 🔴 **他の alert type には影響しない**（`requiresAlertNonce` が false のため素通り）
- 🔴 **env を増やしていない**ので、production の secret 設定は不要

#### テスト

`webhookAlert.test.mjs` を **15 → 31 件**へ拡張。
既存 type（`github_actions_failed` ほか 5 種）が **nonce 不要のまま**であることを明示的に固定。
nonce 無し / 捏造 / 期限切れ / 未来日時 / 形式不正をすべて拒否することも固定。
配線（発行は dedup の後・検証は送信の前・単回使用・両者が同じストア名・新 env なし）も静的に固定。

`test:billing` **92 pass** / `test:mail-guard` 15 / `test:stripe` 63+17+6 /
`test:auth` 180 / `test:membership` 356 / `test:refresh-session` 9 / `astro build` 成功。

変異テストで有効性を確認:
`requiresAlertNonce` を常に false にすると **6 件 fail**、
Blobs に無い nonce を通すと **1 件 fail**、
`send-alert` の 403 を外すと **1 件 fail**。いずれも戻すと 31/31 pass。

### 🟡 通知の届かない範囲（意図的）

**UAT / Deploy Preview では通知しない。** production の SendGrid を
プレビュー系ホストから使わないという隔離契約（PR #129）を優先した。
UAT の異常は **Stripe ダッシュボードの Webhook のエラー率**で見る運用とする。

## 2026-09-12 マイページ「現在のプラン」カードの枠を 2 色グラデーションへ

UAT の実画面で、有料カードの枠が **`2px solid #f97316`（単色オレンジ）** のまま残っており、
同じカードに載るプレミアムバッジ（桃 #ec4899 → 橙 #f97316）と**色が喧嘩していた**。
バッジと進捗バーだけを 2 色化した前回（PR #137）の積み残しである。

### 変更

`.mp-status.is-paid` を **`--grad-action`（桃→橙）のグラデーション枠**へ変更した。

```
border-color: transparent;
background: linear-gradient(var(--bg-secondary), var(--bg-secondary)) padding-box,
            var(--grad-action) border-box;
```

🔴 **`border-image` は使わない。** 角丸（`--radius-xl`）に追従せず角が四角くなるため。
padding-box に地色・border-box にグラデーションを敷く 2 枚重ねなら角丸に追従する。

### 変えていないもの

- 地色 `--bg-secondary` / 文字色 / コントラスト
- **無料会員のカード**（`.mp-status` 単体＝`2px solid var(--border-color)`）は不変
- `--grad-action` トークン自体 / バッジ / 進捗バー
- entitlement・認可・会員計算・ポイント・価格ロック

### 確認

`astro build` 成功。ビルド出力の CSS で、有料カードがグラデーション枠に、
無料カードが従来どおりであることを確認。PC / 390px の比較ハーネスで、
角丸に追従し桃→橙の 2 色差が見えることを目視確認した。

## 2026-09-12 プレミアム専用グラデーション `--grad-premium` を新設（青→紫→橙）

桃→橙（`--grad-action`）は**色差が弱くプレミアム感が出ない**という判断で、
ロゴのブランドカラーに寄せた**プレミアム専用トークン**を新設した。

### ブランドの裏取り

ロゴ `.logo-text` は `linear-gradient(135deg, var(--primary-start), var(--secondary-start))`
＝ **#2563eb → #f97316**。その青と橙のあいだに紫を挟み、並びを保ったまま 3 色にした。

### 🔴 端点を落とした理由（コントラスト実測）

当初案の `#2563eb → #8b5cf6 → #f97316` は、**どの文字色でも AA(4.5:1) を満たせない**。
明暗が逆方向へ振れるため、単一の文字色では挟み撃ちになる。
ランプ全体を 200 分割した**最小**コントラスト（停止点だけでなく補間途中も含む）:

| 案 | 停止点 | 濃色 #0b1020 | 白 #ffffff | 判定 |
|---|---|---|---|---|
| 旧 `--grad-action` | #ec4899 → #f97316 | 5.37 ✅ | 2.80 ❌ | 濃色で成立 |
| 当初案 | #2563eb → #8b5cf6 → #f97316 | 3.66 ❌ | 2.80 ❌ | 🔴 **不成立** |
| 別案（紫→桃→黄） | #7c3aed → #ec4899 → #facc15 | 3.32 ❌ | 1.53 ❌ | 🔴 **不成立** |
| **採用** | **#2563eb → #7c3aed → #c2410c** | 3.08 ❌ | **5.17 ✅** | **白文字で成立** |

色相は変えず**明度だけ**下げている。青の始点はロゴと同一（`--primary-start`）。
バッジは 0.72rem/800（約 11.5px）で WCAG の「大きな文字」に当たらず、3:1 への緩和は使えない。

### 適用先（この 3 箇所だけ）

| 箇所 | セレクタ |
|---|---|
| プレミアムカード枠 | `.mp-status.is-paid` |
| プレミアムバッジ | `.mp-badge.tier-premium`（文字は `--text-inverse`＝白） |
| 進捗バー | `.mp-prog-bar span` |

🔴 押せる UI（`--grad-*-btn`）には使わない。🔴 無料会員・ライトには使わない。
🔴 既存 gradient トークン（`--grad-action` / `--grad-conclusion` / `--grad-nav`）は不変。

### 回帰テスト

`src/lib/membership/premiumGradient.guard.test.mjs`（**19 件**）を新設し、`test:membership` に組み込んだ
（`npm run build` にも載る）。固定した内容:

- `--grad-premium` の値と停止点、青の始点が `--primary-start` と一致すること
- **3 箇所が同じトークンを参照**していること／旧トークンが残っていないこと
- 白文字で AA 成立・濃色文字では不成立（＝白が必須である理由）を実測で固定
- 無料会員・ライトのバッジ、既存 gradient トークン、ボタン用トークンが不変であること
- `--grad-premium` の使用が mypage の 3 箇所**だけ**であること

🔴 この配色は 3 回作り直しており、そのたびに 3 箇所のどれかが取り残された
（バッジと進捗バーだけ直してカード枠が単色オレンジで残った実績がある）。
機械で 3 箇所の一致を固定したのはそのため。

変異テストで有効性を確認: 進捗バーだけ旧トークンへ戻すと **4 件 fail**、
バッジ文字を濃色へ戻すと **1 件 fail**、トークンを当初案（AA 不成立の色）にすると **1 件 fail**。
いずれも戻すと 19/19 pass。

### 確認

`test:membership` **375 pass** / `test:auth` 180 / `astro build` 成功。
**ビルド成果物の実 CSS を読み込んだ**ハーネス（PC 760px / モバイル 390px）で、
3 箇所の `background-image` が**文字列として完全一致**し、カード枠が角丸（20px）に追従し、
無料会員カードが従来どおり（`#dbe2ea` 2px・グラデーション無し）であることを確認した。

## 2026-09-12 `--grad-premium` を明るい 3 色（空→藤→桃）へ差し替え

前項の暗色 3 色（`#2563eb → #7c3aed → #c2410c`）は、UAT の実画面で
**終点が茶色く濁って見え**、プレミアム感を損ねていた。仕様所有者の判断で
**明るい 3 色 ＋ 濃色文字**へ切り替えた。

```
--grad-premium: linear-gradient(135deg, #38bdf8 0%, #a78bfa 50%, #f472b6 100%);
```

### 選定の経緯

4 案（青→藤→橙 / 空→藤→桃 / 青→藤→琥珀 / 藤→桃→橙）を、UAT 配信中の実 CSS を
土台にした PC / モバイル実寸ハーネスで比較し、仕様所有者が **空→藤→桃** を選択した。

### 🔴 「濁り」を数値で扱えるようにした

茶色く見える原因は 2 つあった。**終点 #c2410c 自体が暗い錆色**であることと、
**藤から暖色へ補間すると途中で彩度が大きく落ちる**こと。
そこでランプ全体の**最小彩度**（HSL の S）を濁りの指標として測った。

| 案 | 停止点 | 濃色文字 | 白文字 | 最小彩度 |
|---|---|---|---|---|
| 旧（暗色3色） | #2563eb → #7c3aed → #c2410c | 3.08 ❌ | 5.17 ✅ | 43% |
| 青→藤→橙 | #60a5fa → #a78bfa → #f97316 | 6.37 ✅ | 2.54 ❌ | 30% |
| **採用** 空→藤→桃 | **#38bdf8 → #a78bfa → #f472b6** | **6.85 ✅** | 2.14 ❌ | **50%** |
| 青→藤→琥珀 | #60a5fa → #a78bfa → #fbbf24 | 6.96 ✅ | 1.67 ❌ | 22% |
| 藤→桃→橙 | #a78bfa → #f472b6 → #fb923c | 6.85 ✅ | 2.26 ❌ | 50% |

桃で終わる並びは最後まで彩度が落ちない。🔴 **終点に橙・琥珀を置かないこと。**

### 🔴 新しい色を足していない

3 色ともすでに設計システムにある色である。
`#38bdf8 → #a78bfa` は **`--grad-nav-bright` そのもの**（＝フッターの無料会員登録ボタン）、
`#f472b6` は `--grad-conclusion-btn` / `--grad-action-btn` の桃。

### 文字色

バッジ文字は **`--btn-ink`（濃色）へ戻した**。実測（ランプ全体 400 分割の最小値）で
濃色 **6.85 → AA ✅** / 白 2.14 → 不足。これで押せる UI の正本
（「明るい 2 色 ＋ 濃色文字」）とも揃った。

### 回帰テスト

`premiumGradient.guard.test.mjs` を **21 → 24 件**へ拡張。

🔴 **コントラストと彩度を `global.scss` の実値から測るよう直した。**
以前は定数側を測っていたため、値を差し替えても「確定値が違う」としか落ちず、
その配色が実際に AA を割るのか濁るのかをテストが検査できていなかった。

追加で固定した内容:

- **差し戻し済みの 4 配色へ戻っていない**こと（値と理由を列挙して保持）
- ランプ全体の**最小彩度が 40% 以上**であること（濁りの下限）
- 3 色とも既存トークンに登場する色であること／空→藤が `--grad-nav-bright` と一致すること
- バッジ文字が `--btn-ink` で、白文字（`--text-inverse`）はバッジ基底の 1 箇所だけであること

変異テスト（いずれも戻すと 24/24 pass）:
暗色 3 色へ戻すと **2 件 fail** ／ 琥珀終点（彩度 22%）にすると **2 件 fail**（うち 1 件は彩度テスト）／
濃色文字が AA を割る暗い配色にすると **2 件 fail**（うち 1 件はコントラストテスト）／
進捗バーだけ旧トークンへ戻すと **4 件 fail**。

### 確認

`test:membership` **380 pass** / `test:auth` 180 / `astro build` 成功。
ビルド成果物の実 CSS を読み込んだハーネス（PC 760px / モバイル 390px）で、
3 箇所の `background-image` が完全一致（`rgb(56,189,248) → rgb(167,139,250) → rgb(244,114,182)`）、
バッジ文字 `rgb(11,16,32)`、カード枠が角丸 20px に追従、
無料会員カードとバッジ（`--success`）が不変であることを確認した。

## Open Questions

### 🟡 `send-alert` は認証が無い（2026-09-12）

`netlify/functions/send-alert.js` は **token 等の認証を持たず**、誰でも POST すれば
`ALERT_EMAIL` 宛にメールを送らせられる。**既存の性質**である。

🟢 **`stripe_webhook_failed` だけは閉じた**（同日・単回使用 nonce。下記の節を参照）。
外部から直接この type を叩いても 403 になり、webhook 側の 6 時間 dedup も迂回できない。

🔴 **残りの type（`github_actions_failed` / `hit_rate_zero` / `no_prediction_data` /
`results_import_failed` / `results_auto_added` など）は従来どおり未認証で叩ける。**
これらは GitHub Actions 等の既存呼び出し元が使っており、認証を足すと
呼び出し元をすべて直す必要がある。実施は指示を待つ。

対処するなら選択肢は次のあたり。

- 共有トークン（env）を必須にする → 🔴 **新しい production secret が要る**（承認境界）
- 呼び出し元ごとに nonce 方式を広げる（env を増やさずに済む。Blobs 依存が増える）
- 送信レート制限（Blobs で全体の上限を持つ）

### 🟡 `CLAUDE.md` の作業ディレクトリ表記が実体と違う（範囲外・未修正）

`CLAUDE.md`「🚨 プロジェクト識別ルール 🚨」は作業ディレクトリを
**`/Users/apolon/Projects/keiba-intelligence/astro-site`** と書いているが、
実際のチェックアウト先は **`/Users/user/Projects/keiba-intelligence/astro-site`**。

2026-09-10 に、この表記をそのまま使った実行コマンドを提示してしまい、
仕様所有者から **`/Users/user/...` が正本**である旨の訂正を受けた。

🔴 **本タスクの範囲外のため修正していない。** どちらへ寄せるかは仕様所有者の判断。
（`CLAUDE.md` の他の記述・`git remote` 等との整合も併せて見る必要がある）


### ✅ 解決済み — Stripe 経由で `MembershipStartedAt` が書かれなかった（**既知の実装欠落**）

🔴 **これは「未確定の仕様」ではなく「既知の実装欠落」だった。**
起点の仕様は **2026-09-01 に TBD-9 として確定済み**（`docs/MEMBERSHIP_REWARDS.md` §7.6）:
**Stripe ＝ 初回の支払い成功 / 銀行振込 ＝ 入金確認日**。
確定した仕様に対して、**Stripe 側の実装だけが入っていなかった**。

- **発見**: 2026-09-10・QA の Test Mode E2E（経路 A）で実測。
  決済後、`ContractPrice*` 4 列と初回 accrual は保存されたのに
  **`MembershipStartedAt` が空のまま**だった。
- **原因**: `stripe-webhook.js` が membership store の
  `saveContractPrice()` と `appendEntry()` **しか呼んでいなかった**。
  書いていたのは銀行振込経路の `bankTransfer.js` だけ。
- 🟢 **表示は壊れていなかった**。`resolveTenureMonths()` は台帳を優先するため。
  空だったのは**台帳が読めないときのフォールバック**。
- **修正**: PR #127（`fix/stripe-membership-started-at`）。
  `invoice.payment_succeeded` で台帳へ積んだあと `saveMembershipStart()` を呼ぶ。
  起点は `status_transitions.paid_at`。**初回だけ書き、更新で動かさない。**
- 🔴 **既存データの backfill はしていない**（§7.6「起点が不明な会員は空のまま・推測で埋めない」）。
  本修正は **これ以降の初回支払いから**効く。

## High-risk Operations Not Yet Executed

高リスク操作の一覧と承認境界の正本は `CLAUDE.md`「High-risk approval boundary」。ここでは重複させず、
**本タスクで実行しなかったもの**のみ記録する。

- 同節に列挙された高リスク操作は **一つも実行していない**（PR merge / main への直接 push / 履歴変更 /
  workflow dispatch / 本番デプロイ / 本番書込み / メール送信 等）。
- 併せて未実行: `npm run verify:sync`（外部 API + token が必要）、`npm run build`（依存インストールが必要）、
  既存ブランチの削除。

## Validation results

2026-07-20 に `astro-site/` で実行した非破壊チェックの実測結果（verbatim 抜粋）。
**これは実行時点の観測記録であり、期待値・合格基準の定義ではない。**
出力中の回収率・的中数・払戻額は archive の蓄積に応じて変動する時点値。

```
$ node scripts/validateArchiveFormat.js
🔍 検証中: 南関競馬アーカイブ
   ✅ フォーマット検証: 正常
🔍 検証中: 中央競馬アーカイブ
   ✅ フォーマット検証: 正常
✅ 全てのアーカイブが正常です
```

```
$ node scripts/umatanHit.test.mjs
  南関F3: 通算 214.8%  公開的中 902  払戻¥1,673,170 / 投資¥779,000
  JRA F3: 通算 212.9%  公開的中 744  払戻¥1,647,970 / 投資¥774,000
ℹ tests 5
ℹ pass 5
ℹ fail 0
```

```
$ node src/utils/getDisplayRecentRacesForNankan.test.js
getDisplayRecentRacesForNankan: 19 passed, 0 failed

$ node src/utils/nankanHorseStatsInjection.guard.test.js
nankanHorseStatsInjection.guard (KI): 4 passed, 0 failed
```

```
$ node scripts/utils/validatePrediction.test.js
テスト結果: 6/6 成功
✅ 全テスト成功！
```

```
$ node --test scripts/utils/workflowStaticAudit.test.mjs
ℹ tests 91
ℹ pass 91
ℹ fail 0
```

未実行: `npm run build`（依存インストールが必要）、`npm run verify:sync`（外部 API + `KEIBA_DATA_SHARED_TOKEN` が必要）。
lint / typecheck: **スクリプト未定義のため実行不可**。

## Repository State

恒久的な事実:

- **Repository**: `keiba-intelligence` / **Origin**: `https://github.com/apol0510/keiba-intelligence`
- npm プロジェクトのルートは `astro-site/`（リポジトリ直下に `package.json` は無い）

2026-07-20 時点の観測（**スナップショット。恒久仕様ではない**）:

- **Branch**: `docs/autonomous-project-workflow`（`origin/main` から作成、PR #69）
- **分岐元 origin/main**: `1875508`（`Auto-verify: 2026-07-19 JRA results from jv-link-cli`）
- **本タスクの変更範囲**: `CLAUDE.md` / `docs/spec.md` / `docs/progress.md` / `docs/decisions.md` の 4 ファイルのみ（ソースコード変更なし）

作業ツリーの clean / dirty 状態や未コミット件数は都度変化するため、本書には記録しない。
現在地は `git status --short` / `git rev-parse HEAD` で確認すること。
