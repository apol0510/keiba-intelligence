# ONE DAY（1 日 29,800 円・単発）— 正本

MK 決定: MKD-0200 / MKD-0202（2026-12-23）・MKD-0214 / MKD-0215（2026-12-24・**有料会員限定の非公開商品**）。1 日 29,800 円の単発販売。月額契約・自動更新なし。購入当日だけの専用プラン。
通常版（月額プレミアム）の内容・価格・会員特典・実績表示は変えない（MKD-0199）。AI が価格を変えない。

## 1. 商品
- 南関の当日の開催から 3 レースを、お客様の買い方（堅実 / バランス / 高配当）・予算（1・3・5・10 万円）・券種・レース指定に合わせて組む。
- 通常版は馬単だけ・全員共通。ONE DAY はワイド・馬連・馬単・三連複を組み合わせ、1 点ごとの金額まで決める。
- 1 開催日 3 名（`ONEDAY.seatsPerDay`）。

## 2. 構成
| 役割 | 場所 |
|---|---|
| プランの計算（純関数） | `src/lib/oneday/engine.js` |
| 商品定義・販売時間・入力の検証・残席 | `src/lib/oneday/product.js` |
| レポートの中身 / 画面 | `src/lib/oneday/report.js` / `src/components/oneday/OnedayReport.astro` |
| 決済の作成 / API | `src/lib/oneday/checkout.js` / `src/pages/oneday/checkout.js` |
| 案内ページの実績と見本の値 | `src/lib/oneday/proof.js`（数字は `record.json`・`preview.json` から出す）/ `src/components/oneday/DayBars.astro` |
| 案内・見本・レポート・結果 | `/oneday` `/oneday/sample` `/oneday/report?sid=` `/oneday/record` |
| 入場の判定 / 会員向けの案内 | `src/lib/oneday/access.js` / `src/components/oneday/MemberCard.astro` |
| お届けメール | `src/lib/oneday/mail.js`（`stripe-webhook` の `checkout.session.completed` から） |

## 3. レポート
今日の流れ・買い目と金額・選んだ理由・レースの見立て・全頭の勝つ見込み / 3 着以内の見込みと短評。
見本は 2026-12-22 浦和・バランス・3 万円で固定（結果を見て選び直さない）。

## 4. 検証（開催日単位）
`node scripts/onedayBacktest.mjs <keiba-data-shared> --write` → `src/data/oneday/record.json` → `/oneday/record`（全開催日・購入額・払戻額）。
- 評価を見込みに直す係数 `BETA` は 2026-01〜08 だけで決めた。公開する結果は 09 月以降。
- おまかせ 3 レース・予算 3 万円。確定した払戻表で判定し、取消の馬を含む買い目は返還として除く。
- 案内ページ（2026-12-23 MK 指示で実績主役に作り直し）: 見出しは「堅実」の連続的中。数字には必ず買い方を添え、検証の条件（期間・予算・レースの選び方・代金を含まないこと）と全開催日の結果へのリンクを同じページに置く。好成績の事例は買い方ごとの払戻額の上位 3 日を機械的に選ぶ（`record.best`）。
- 見出しの「N 開催日連続」が成り立たなくなったらテストが落ちる。文言を直してから出す。
- 過去の開催に当てはめた結果であり、販売開始後は実際に配信したプランの結果を別に数える。

## 5. 決済と受付
- Stripe Checkout `mode: payment`・JPY 29,800。金額はコードの `ONEDAY.priceYen`（Price ID は使わない）。
- 購入の記録と残席の正本は Checkout Session の metadata（`ki_product=ki_oneday`）。DB・env の追加費用なし。
- `ki_plan` / `ki_email` は付けない。会員の権限・契約価格・リワードには触れない。
- 同じ日に南関が 2 場ある日は、受付が最も遅くまで開いている場を扱う（`pickVenue`）。残席はその場で 3 名。
- 発走 45 分前まで・残り 3 レース以上のときだけ受け付ける。決済画面は 31 分で閉じる。
- 本番の受付は env `ONEDAY_MEMBER_SALES_ENABLED=true`（production スコープ）で開く。無いときは会員にも案内だけ（決済は 503）。止めるときは env を消して再 deploy。
- プレビュー / UAT はテスト鍵のときだけ開き、最新の開催日の 10:00 を基準にする（いつでも画面を確認できる）。
- レポートは初回表示の内容を Netlify Blobs `oneday-reports` に残し、以後同じ内容を出す。

## 6. メール
支払い済みの購入者へレポートのリンクを送る。送れなければ webhook が 500 を返し Stripe が再送する。プレビューでは送らない。

## 7. 公開範囲（MKD-0215）
- 案内・見本・結果・申込は有料会員（light 以上）だけ。未ログインは `/login`、無料会員は `/mypage` へ送る。全ページ noindex。
- レポートは、支払い済みの購入者がメールのリンクから開く（ログイン不要）。
- 会員向けの案内はマイページ・有料予想（南関）・料金ページ・無料予想（南関）に、サーバーで会員と判定したときだけ出す。
- 🔴 静的ページ（トップ・`/free-prediction` など全員に同じ HTML を配るページ）、特商法・sitemap・公開の文面・公開向けのメールには商品名を出さない。販売価格・支払い・お届けの表記は申込欄に置く。
