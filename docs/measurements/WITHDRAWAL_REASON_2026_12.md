# 退会の理由（2026-12）— 計測の正本

作成: 2026-12-23 / 対象: Stripe 月額プレミアム / KAO abc5c0f2（ASE ase-20261222-ef931425）

🔴 氏名・メールアドレス・顧客 ID・契約 ID を書かない。数値は件数だけ。画面と保存の仕様は `docs/WITHDRAWAL_2026_10.md` §3.5。

## 1. 目的

12 月は新規の有料契約 2 件に対して解約 2 件で、増えた分がそのまま減っている。退会がマイページからの手続きに変わってから、理由を受け取る場所が無かった。
理由を数え、次に直す箇所（買い目の使い方・ログイン・料金・内容）を 1 つに絞る。

## 2. 指標

| 名前 | 定義 |
|---|---|
| `churn_reason_count` | 理由を選んだ退会の件数（2026-12-23 から） |
| `withdrawals` | 同じ期間にマイページから退会した件数（答えた割合の分母） |
| `by_reason` | `usage` 買い目の使い方が分かりにくい / `login` ログインが手間 / `price` 料金 / `mismatch` 内容が思っていたものと違う / `break` 競馬をしばらく休む |
| `by_tenure` | 加入からの日数: `d0_2` 2 日以内 / `d3_14` / `d15_31` / `d32_90` / `d91_plus` |

## 3. 読み方

- `activation-stats` の `withdrawal_reasons`。週次の `docs/measurements/activation.json`（`activation-weekly.yml`・PR #261）に活性化率と並んで入る。
- GA4: `ki_withdraw_reason`（理由は標準の dimension `method`）。
- 保存先を直接読む: `netlify blobs:list ki-withdrawal-reasons`（KI のサイトを link した場所で）。

## 4. 判定（2027-02-05）

- 件数が 1 桁のうちは率にせず、件数のまま扱う。
- いちばん多い理由と `by_tenure` を活性化率（`ACTIVATION_2026_12.md`）と並べて読み、次に直す箇所を 1 つ選ぶ。
- 退会があったのに `churn_reason_count` が 0 なら、選択肢が見えているか（完了画面のスマホ表示）を先に確かめる。

## 5. rollback

本 PR の revert。Blobs `ki-withdrawal-reasons` は集計口のほかから読まれないので、残っても影響しない。
