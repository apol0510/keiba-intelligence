# Checkout の申込元の分類 `ki_entry`（2026-10）— 正本

作成: 2026-10-20 / 対象: `stripe-create-checkout`（Stripe Checkout Session の metadata）

🔴 本書に個人を特定できる情報（氏名・email・顧客 ID）を書かない。数値は集計値だけ。
🔴 価格・商品内容・会員権利・権限の判定・実績表示は扱わない（MK 2026-10-19 決定）。新しい secret・定期 workflow は作らない。

---

## 1. 問題（2026-10-20）

- KI の 9 月売上 ¥31,840（月 100 万円目標）。GA4 は読めず、Checkout の metadata は `ki_plan` / `ki_email` / `ki_price_id` だけで、
  購入が「登録直後の新規・無料会員・期限切れの元会員・退会者」のどこから来たかを Stripe 側で集計できなかった。
- 顧客集計: 186 件・pending 34・有料の閲覧権あり 8・期限切れの元会員 7・inactive 5。

## 2. 変更

- `src/lib/billing/checkoutEntry.js`: 顧客レコード（PlanType / Status / ExpirationDate（有効期限）/ CancelledAt / CreatedAt）から固定の列挙値
  | 値 | 条件 |
  |---|---|
  | `new` | 無料会員（Status active）で CreatedAt から 24 時間以内 |
  | `free` | 無料会員（上記以外・CreatedAt 不明を含む） |
  | `pending` | Status=pending（銀行振込の入金確認前など） |
  | `lapsed` | 有料 PlanType・Status active / payment_failed のまま有効期限が過去 |
  | `withdrawn` | Status=inactive または CancelledAt あり |
  有料の閲覧権がある人（`customerSessionTier` が light 以上＝プラン変更）・未知の Status・読めないときは **付けない**。
- `stripe-create-checkout`: 署名付きセッションの email で Customers を 1 件読み（読み取りのみ・2 秒で打ち切り）、
  Checkout Session と subscription の metadata に `ki_entry` を足す。失敗しても Checkout は止めない。本文の申告は使わない。
- `start-purchase` は Checkout を作らない（未ログインの購入意図をマジックリンクへ持ち越すだけ）。
  認証後の自動再開は同じ `stripe-create-checkout` を通るので、購入導線の申込はすべて分類される。

## 3. 集計方法（新しい secret・workflow なし）

Stripe ダッシュボード（Checkout Sessions / Subscriptions の metadata）で `ki_entry` ごとの件数・金額を月次で数える
（`scripts/revenueMonthly.mjs` への集計追加は別 task。本 PR では行わない）。値は列挙値だけなので、集計結果に個人情報は含まれない。

## 4. 検証

- `src/lib/billing/checkoutEntry.test.mjs`（`test:billing`）: 列挙値 5 つ・全組合せ 1,764 組で列挙値か null・有料の閲覧権がある人は必ず null・読み取り。
- `src/lib/billing/stripeCheckout.test.mjs`（`test:stripe`・実ハンドラ・plain node）: 5 状態の値・session / subscription の両方・
  他の顧客値が metadata に入らない・本文の申告を使わない・失敗 / 有料 / 未知で付けず Checkout は 200。
- `npm run build` green。

## 5. rollback

本 PR の revert（データ・設定の変更なし。既存の metadata キーは不変）。

---

## 6. 最初の流入元 `ki_source`（2026-12-27・AI SALES ENGINE ase-20261216-359db675）

### 6.1 問題

- 28 日の購入 3 件のうち 2 件、決済画面 6 件のうち 3 件の流入元が分からなかった（12-16 時点）。
- GA4 側の主因（ログイン後のイベント引数 `source` を GA4 が流入元として読み「Unassigned」になっていた）は
  `TRAFFIC_GROWTH_2026_10.md` §5.3 で 12-17 に修正済み。ただし Stripe には流入元が無く、
  登録 → メール（別ブラウザ・メールアプリ内で開くことが多い）→ 購入で GA4 の最初の流入も途切れるため、
  検索・YouTube・AI 検索・メールのどれが契約を生んだかを Stripe の売上で数えられなかった。

### 6.2 変更

- `src/lib/analytics/firstSource.js`: 最初の訪問の URL（utm_* / 広告クリック ID）と参照元から、固定の列挙値を決める。
  | 値 | 主な条件 |
  |---|---|
  | `search` | Google・Yahoo!・Bing などの検索、広告クリック ID |
  | `youtube` | youtube.com / youtu.be、`utm_source=youtube` |
  | `ai` | ChatGPT・Perplexity・Gemini・Copilot・Claude など、`utm_source=chatgpt.com` |
  | `email` | `utm_medium=email`・`utm_source=newsletter` / `ase*`・Web メール |
  | `referral` | 上記以外の他サイト・SNS（X は `referral`） |
  | `direct` | 参照元も utm も無い |
  自サイト内の遷移・`/auth/` への `fs` なしの着地・解釈できない値では決めない。
- `BaseLayout.astro`: Cookie `ki_fsrc`（列挙値だけ・180 日・SameSite=Lax・Secure）が無いときだけ保存する。最初の値を上書きしない。
- `register-free` / `send-magic-link`: Cookie の列挙値をマジックリンクに `&fs=<値>` で付け、別のブラウザで開いても `/auth/verify` で同じ値を保存する
  （`fs` は GA4 の page_location の許可リストに無いので送られない）。
- `stripe-create-checkout`: Cookie の列挙値を `ki_entry` と並べて `ki_source` として session / subscription の metadata に足す。
  列挙値でなければ付けない。本文の申告は使わない。失敗しても Checkout は止めない。決済・権限・価格の判定には使わない。
- `verify-magic-link`: 検証に成功した応答でも `fs` の値を Cookie に入れ直す（#288）。
- ONE DAY（`/oneday/checkout`・単発決済）: 同じ Cookie の列挙値を `ki_source` として session / payment_intent の metadata に足す（2026-12-29）。
- YouTube（MKD-0070）の登録・契約もこの分類（`youtube`）で数える。

### 6.3 集計

Stripe の Checkout Sessions / Subscriptions（ONE DAY は Checkout Sessions / PaymentIntents・`ki_product=ki_oneday`）の metadata `ki_source` ごとの件数・金額を数える。値は列挙値だけで個人情報を含まない。
指標: 流入元が分かる購入の割合（baseline 3 件中 1 件・判定 2027-01-27）と、`ki_source` 別の新規有料契約数。
集計口 `platform-sales?month=YYYY-MM` が `new_paid_by_source`（新規有料）と `oneday_by_source`（ONE DAY）を件数だけで返す（値が無いものは `unknown`）。

### 6.4 検証・rollback

- `src/lib/analytics/firstSource.test.mjs`（`test:billing`）: 分類・決めない条件・列挙値以外を返さない・Cookie の読み取り・inline スクリプトの実行（上書きしない）。
- `stripeCheckout.test.mjs`（`test:stripe`）: 6 値が session / subscription の両方に入る・不正値 / 無し / 本文の申告では付かず 200。
- rollback: PR の revert（データ・設定の変更なし。既存の metadata キーは不変。残った Cookie は読まれなくなるだけ）。
