# 無料予想 → 料金ページ（買い目への入口・2026-12）— 正本

作成: 2026-12-18 / 対象: `/free-prediction/nankan`・`/free-prediction/jra`（未登録の人） / KAO c0079c71

価格・商品内容・会員権利・実績表示・無料登録の導線は変えない。数値は集計値だけを書く。

## 1. 問題と baseline（GA4 Data API・2026-11-20〜12-17 の 28 日）

| 段 | 中央 `/free-prediction/jra` | 南関 `/free-prediction/nankan` |
|---|---|---|
| ページの利用者（totalUsers） | 345 | 105 |
| そのページで `/pricing` へのリンクを押した人（`ki_pricing_link_click`） | 21（28 回） | 5（7 回） |

- `/pricing` の利用者は全体で 52 人、`ki_checkout_click` は 3 人、`purchase` は 3 件。
- 未登録の人に見える `/pricing` へのリンクは、メニューとフッターの 2 本だけだった（本番 HTML で確認）。買い目と AI 結論があることは帯の「🔒 馬単の買い目」でしか分からない。

## 2. 変更（2026-12-18）

- 帯（TierRibbon）: 未登録の人に、無料登録のボタンの下へ文字リンク「馬単の買い目とAI結論を見る →」。主要 CTA は無料登録のまま。
- 各レースの出馬表の直後（RaceEntryTable）: 「このレースの馬単買い目とAI結論を見る →」。未登録の人・最新開催日の無料予想だけ。無料会員にはその下の「プランを見る」が既にあるため出さない。
- どちらも `/pricing#pr-plans`（プランの箱）へ直接つなぐ。`placement` は `tier_ribbon_bets`・`race_table_bets`。
- `placement` を GA4 標準の `content_id` へ写し、Data API の `contentId` で読めるようにした（FUNNEL_2026_10 §2.2）。

## 3. 実験として扱う

| 項目 | 内容 |
|---|---|
| 仮説 | 予想を読み終えた場所に入口があれば、買い目が欲しい人が料金ページへ進む |
| 指標 | 上の表の「押した人 ÷ 利用者」（中央 6.1%・南関 4.8%）、`contentId` = `tier_ribbon_bets` / `race_table_bets` の件数、`ki_checkout_click`・`purchase` |
| 悪化の確認 | 無料登録（`ki_register_link_click` 17 人・`ki_signup_result` 29 人 / 28 日）が減っていないこと |
| 評価期間 | 反映後 28 日。件数が少ないため短期の増減で仕様を変えない |
| rollback | 本 PR の revert（データ・設定の変更なし） |
