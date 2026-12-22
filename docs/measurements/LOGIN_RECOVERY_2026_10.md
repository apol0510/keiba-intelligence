# ログインの行き止まり解消（2026-10）— 正本

作成: 2026-10-19 / 対象: 無料登録の確認リンク → ログイン → マイページ・再契約（`/login`・`/auth/verify`・`send-magic-link`・`verify-magic-link`・`register-free`）

🔴 本書に個人を特定できる情報（氏名・email・顧客 ID・token）を書かない。数値は集計値だけ。
🔴 的中率・回収率・実績表示、価格・商品内容・会員権利・販売条件は扱わない（MK 2026-10-19 決定）。

---

## 1. 本番の導線監査（2026-10-19・実ブラウザ 375px / 1280px）

Playwright（Chromium）で本番 `keiba-intelligence.jp` を開き、アクセス解析の通信は遮断した。
登録・ログイン・申し込みの関数は **応答を差し替えて** 画面の挙動だけを確かめた（実登録・実メール・Stripe セッションは作っていない）。
会員ページ（マイページ・買い目）は localhost でテスト用の署名鍵とセッションを作って確認した。

### 1.1 行き止まり（コードと画面で確認した事実）

| # | 誰が | 何が起きる | 原因 |
|---|---|---|---|
| A | 無料登録したが確認リンク（15 分）を期限後に開いた人 | `/auth/verify`「トークンの有効期限が切れています。もう一度ログインしてください」→ `/login` で送信 →「アカウントが無効です。サポートまでお問い合わせください。」 | `send-magic-link` が `Status !== 'active'` を 403 にする。未確認の登録者は `pending` |
| B | 有料契約が終わった・退会した人 | ログインできない（同上の 403）。料金ページから申し込むと `start-purchase` が 502「送信に失敗」 | 契約終了で `stripe-webhook` が `Status: inactive` を書く。正本（WITHDRAWAL_2026_10.md）は「退会後も無料会員として印まで見られる・再利用は改めて申し込む」 |
| C | カード決済に失敗した会員 | セッション（7 日）が切れると再ログインできず、カードを直す「お支払い管理ページ」にも入れない | `Status: payment_failed`。webhook のコメントは「アクセスは即時停止しない」 |
| D | 同じログインリンクを 2 回開いた人（メールアプリ内で開いた後に「Safari で開く」等） | 2 回目は「このリンクは既に使用されています。もう一度ログインしてください。」— **すでにログインできている端末でも**失敗表示で止まる | リンクは 1 回だけ有効（仕様）。画面がログイン済みかを確かめていなかった |

- B は 2026-10-07 時点の解約予約 4 件（終了日 10/15・10/19・10/27・10/28）と、それ以前に終了した 1 件が順に該当する。
  RETENTION_2026_10.md §1.3 の「B は短時間に連続発行」「D は 7 日ごとに再ログイン」も、D の型（アプリ内ブラウザと通常ブラウザでログイン状態が共有されない）と整合する。
- 確認メールのリンクに `&email=` が載っていた（`register-free`）。`/auth/verify` も `verify-magic-link` も email を読んでいない（認証は token だけ）。
  ログイン用リンク（`send-magic-link`）は既に token だけだった。登録用 token が `Math.random` である件は PR #161（registry 7a7522ac）が扱う。

### 1.2 そのほかの観察（本 PR の範囲外・KAO registry に登録）

- 無料予想ページの HTML: 南関 約 1.4MB / 中央 約 3.5MB（375px の初回表示で最大 8 秒）。
- `/free-prediction/nankan` の 375px 横スクロール: 2026-10-19 は **再現しない**（scrollWidth = 375）。
- robots.txt の Sitemap が旧ホスト（`*.netlify.app`）。
- ゲスト表示の帯（無料予想ページ）に「登録済みの方はログイン」が無く、セッション切れの有料会員には「無料会員に登録して印を見る」しか出ない。
- `/login` で未登録のアドレスを入れると「料金プランからご登録ください」（無料登録 `/register` ではなく有料プランへ案内）。

## 2. 変更（本 PR）

| 対象 | 変更 |
|---|---|
| `src/lib/auth/loginEligibility.js`（新規） | ログインリンクを送る Status を **active / pending / inactive / payment_failed** に固定。`suspended` / `cancelled` / 未知 / 空は従来どおり 403（fail-closed） |
| `send-magic-link.js` | 上の判定を使う（有効期限 15 分・token の作り方・応答形は不変） |
| `verify-magic-link.js` | 認証で書くのは本人確認の完了だけ（空 / pending / active → `Status: active`・`AccessEnabled: true`、従来どおり）。**inactive・payment_failed の記録は書き換えない**。🔴 pending / 空でも **PlanType が有料（銀行振込の入金確認前）なら active にしない**。tier は §2.1 の `customerSessionTier` で別に決める |
| `src/lib/auth/paidEntitlement.js`（新規） | §2.1。`verify-magic-link` と `refresh-session` が同じ関数で発行 tier を決める |
| `register-free.js` | 確認リンクから `&email=` を外し、ログインと同じ `buildMagicLinkUrl` に統一（token の作り方は PR #161 が扱うため本 PR では変えない） |
| `/auth/verify` | リンクが使えなかったら get-session（署名付き Cookie をサーバーが検証）で確認し、**ログイン済みならそのままマイページ（購入導線なら申し込みの続き）へ**。未ログインなら「使用済み / 期限切れ（15 分）/ 確認できない」を言い分け、「新しいログインリンクを受け取る」ボタンと、メールアプリ内ブラウザの補足を出す |
| GA4 | `ki_verify_fallback{result: signed_in \| relogin}` を追加（FUNNEL_2026_10.md と同じ契約。PII なし） |

🔴 権限は広げていない: inactive（PlanType=free）で認証しても free のセッション。退会記録が未反映なら有料は出ない（`tierForNewSession`）。

### 2.1 ログイン可否と有料権限の分離（MK 2026-10-19）

MK 指示: 「ログイン可能な状態と有料閲覧権限は厳密に分離する。inactive で PlanType=premium が残存し、失効・退会記録が不完全なケースでも有料権限が復活しないこと」。

**検証で見つかった漏れ（本 PR の修正前のコード）**: 発行 tier は `applyExpiry(planTypeToTier(PlanType), 有効期限)` だけで決まり、**Status を見ていなかった**。
以前は `send-magic-link` が active 以外を止めていたため表に出なかったが、ログイン可能な Status を広げると次が有料になる。

| レコード | 修正前 | 修正後 |
|---|---|---|
| inactive・PlanType=premium・有効期限なし or 未来 or 読めない・退会記録なし | 🔴 premium（ログイン・refresh・有料ページ） | free |
| pending・PlanType=premium（銀行振込の申込・入金確認前） | 🔴 認証で Status を active に書き換え＋premium（入金確認の自動処理も起動しうる） | Status は pending のまま・free |
| cancelled / suspended・PlanType=premium（ログイン後に Status が変わった・refresh） | 🔴 premium（refresh-session） | free |
| active・PlanType=premium・有効期限が読めない値 | premium（誤剥奪防止） | free（fail-closed。日付型の列では発生しない） |

**発行 tier の規則（`customerSessionTier`。ログインと refresh-session で共通）** — 有料（light / premium）はすべて満たすときだけ:

1. PlanType が有料（`planTypeToTier` が light 以上）
2. Status が **active / payment_failed**（payment_failed はアクセスを即時停止しない正本どおり: MEMBERSHIP_REWARDS.md §7.7・TBD-10）。inactive / pending / cancelled / suspended / 空 / 未知は free
3. 有効期限が **無い（Stripe 月額会員）か未来**。過去・読めない値は free
4. 退会記録（Blobs）が未反映でない（`tierForNewSession`。従来どおり）

ページ・API のゲート（`entitlement.js`）は、この規則で署名された Cookie の tier と退会記録だけを見る。クライアント保存値（`keiba_session` 等）は表示補助で、認可に使っていない。
🔴 正しく記録された active 会員（PlanType 有料・期限なし or 未来）の tier は変わらない。価格・プラン・会員権利・実績表示は触っていない。
🔴 認証の意味（1 回だけ・15 分）は変えていない。送り先は本人のアドレスだけで、`register-free` の再送と同じ。

## 3. 検証

- `src/lib/auth/loginEligibility.test.mjs`（14 件。`npm run test:login-eligibility` → `npm run build`）:
  Status の許可・拒否、認証時の書き込み、**verify-magic-link の実ハンドラ**で pending → active / inactive は free のまま書き換えない /
  退会記録が未反映なら有料を出さない / payment_failed は PlanType どおり / 使用済み・期限切れは従来どおり 403。
- `src/lib/auth/paidEntitlement.test.mjs`（33 件・同じ `npm run test:login-eligibility`）: Status 6 種 × PlanType（premium / free / 空）× 有効期限（未来 / 過去 / 無し / 読めない）×
  退会記録（無し / 反映済み＋CancelledAt / 未反映）の 216 組を、**verify-magic-link の実ハンドラ**（Cookie の tier・Status / PlanType を書き換えない）、
  **refresh-session の実ハンドラ**（free / premium の Cookie から）、**ゲート**（その Cookie → `resolveEntitlement` → `applyRevocation` → `showBetting` / `paidPageRedirect`）で検査。
  修正前のコードでは 26 件が失敗する（上の表の漏れを検出）ことを確認済み。
- `src/lib/auth/verifyRecovery.test.mjs`（5 件・`test:auth`）: 文言・ログイン済み判定・verify.astro の配線・認証判定の不変。
- `src/lib/auth/magicLinkBase.test.mjs`: 確認リンクに email が無い。
- ブラウザ（Playwright・localhost・関数応答と GA 通信は差し替え）375px / 1280px で 38 項目:
  使用済み / 期限切れ / 見つからない × 未ログイン → 再取得ボタン・横スクロールなし・`/login` へ遷移、
  使用済み × ログイン済み → `/mypage` へ、`ki_verify_fallback` の発火、イベントに email・token なし。

## 4. 実験として扱う

| 項目 | 内容 |
|---|---|
| 問題 | 確認リンクの期限切れ・契約終了・決済失敗の人がログインできず、自力で戻れない。2 回目に開いたリンクはログイン済みでも失敗表示 |
| baseline | `send-magic-link` の 403 件数・`/auth/verify` の失敗件数は **未計測**（2026-10-19 以前はイベントなし）。構造上の該当: 契約終了者は 10-28 までに最大 5 件、未確認の登録者は Airtable の pending 件数（下の §4.2 で 2026-11-24 に実測: pending 37 件） |
| 仮説 | 行き止まりを外すと、(1) 期限切れから無料会員になる人、(2) 退会者の無料利用と再契約、(3) 決済失敗者のカード更新 が自力で完了する |
| 介入 | §2（ログイン可能な Status の拡張・認証時の記録保持・verify 失敗時の分岐と案内）。価格・権利・実績表示は不変 |
| 期待結果 | `ki_login_verify_result{result:expired\|used}` の後に `ki_verify_fallback{relogin}` → 同一セッションでの `ki_login_verify_result{ok}` が出る。`ki_verify_fallback{signed_in}` の件数 = 以前は失敗表示で止まっていた件数。Netlify の `send-magic-link` 403 ログが 0 件近くになる（suspended のみ） |
| 評価期間 | 2026-10-20 〜 2026-11-16（FUNNEL_2026_10.md と同じ 28 日）。最初の 7 日でイベントの発火を確認 |
| 判断 | 有害（誤ログイン・権限の誤付与・苦情）が無ければ維持。suspended 等で 403 が増える・契約状態の記録が崩れる兆候があれば差し戻す |

🔴 母数が小さい（ログイン失敗は月数件〜数十件の見込み）ため統計的な判断はできない。件数と経路を記録して定性的に判断する。

### 4.1 評価に必要な運用（範囲外）

- GA4 の探索で `ki_login_verify_result` → `ki_verify_fallback` → `ki_login_verify_result{ok}` の経路を作る（FUNNEL_2026_10.md §3.1 の GA4 読み取り権限が前提）。
- Airtable の Status 別件数（pending / inactive / payment_failed）を月初に集計する（read-only・件数のみ）。

### 4.2 Airtable Customers の Status 別件数（2026-11-24 07:45 JST 実測・read-only・件数のみ）

Airtable REST API の GET だけで、`Status`・`PlanType`・`CancelledAt` の有無・`AccessEnabled` の 4 列を数えた（メールアドレス等の個人情報は読んでいない・書き込みなし）。全 240 件。

| Status | 件数 | PlanType | CancelledAt | AccessEnabled | §2 後のログイン / tier |
|---|---:|---|---|---|---|
| active | 191 | free-registered 177・pro 8・premium 4・light 2 | なし | あり | ログイン可・PlanType どおり（有料 14 件） |
| pending | 37 | free-registered 37 | なし | なし | ログイン可（確認で active）・free（群 A の母数） |
| inactive | 11 | free 11 | 11 件すべてあり | なし | ログイン可・free（群 B の母数・退会記録は反映済み） |
| payment_failed | 1 | free 1 | あり | なし | ログイン可・free（PlanType が free なので有料は出ない） |
| cancelled | 0 | — | — | — | 403（該当者なし） |
| suspended | 0 | — | — | — | 403（該当者なし） |

**旧運用の `cancelled` の扱い（確定）**: Customers に `Status: cancelled` の記録は **0 件**。
退会・契約終了は `inactive`＋`CancelledAt`（11 件すべて PlanType=free）で記録されており、`cancelled` を退会の意味で使った旧データは残っていない。
したがって `loginEligibility` が `cancelled` を 403 のままにしていても、締め出される会員はいない（変更不要）。
`cancelled` は特典申込（RewardRedemptions）の取り消しの Status としてだけ使われる（MEMBERSHIP_REWARDS.md）。

**有料権限の確認**: inactive / payment_failed で PlanType が有料のまま残っている記録は 0 件。§3 の「退会記録が不完全で有料が復活する」組み合わせは現在のデータには無い。
PlanType の値（free-registered / free / light / premium / pro）は `planTypeToTier` がすべて既知の値として扱う。

## 5. 評価（2026-12-06 実測・判断: 維持）

読み方: GA4（529387840）は service account の Data API（analytics.readonly）で、イベント件数とページ遷移の集計値だけを読んだ。
`ki_*` の `result` は custom dimension に未登録（KAO registry e3b353db）のため、`signed_in` と `relogin` は**次に開いたページ**（`pageReferrer` が `/auth/verify` の page_view）で分けた。
Airtable は GET だけで件数を数えた（個人情報は表示・記録していない）。

### 5.1 リンクが使えなかった人がどう進んだか

| 期間 | `ki_login_verify_result` | `ki_verify_fallback`（使用済み・期限切れ） | `/auth/verify` の次に開いたページ |
|---|---:|---:|---|
| 2026-10-20〜11-16（評価期間 28 日） | 186 回・70 人 | 86 回・23 人 | マイページ・予想・料金へ 212 回／`/login` へ 18 回（9 人） |
| 2026-11-17〜12-05（19 日） | 150 回・49 人 | 89 回・19 人 | マイページ・予想へ 231 回／`/login` へ 14 回（8 人） |

- リンクが使えなかった 86 回のうち、`/login` へ進んだのは最大 18 回。残りの**約 68 回は「ログイン済み」としてそのままマイページ・予想へ進んだ**。§2 の前は、この全部が失敗の画面で止まっていた。11-17 以降も約 75 回が同じように進んでいる。
- `/login` へ戻った人は、そこで新しいリンクを受け取っている（`/auth/verify` から来た `/login` での `ki_login_link_result` が 11 回・8 人、11-17 以降 7 回・6 人）。
- 同じ人が古いメールのリンクを何度も開いている（`ki_verify_fallback` は 1 人あたり 4〜5 回）。この使い方でも止まらずに進めることが、§2 の効果の中心である。

### 5.2 `send-magic-link` の 403

- Netlify の関数ログは評価期間を遡れないため、403 になる記録の件数で確かめた。2026-12-06 の Customers 250 件: active 200・pending 37・inactive 12・payment_failed 1・**cancelled 0・suspended 0**。
  §2 の後に 403 になるのは cancelled / suspended だけなので、**403 になる会員は 0 人**（期待結果どおり）。

### 5.3 有害の有無

- 誤ログイン・権限の誤付与: inactive 12 件と payment_failed 1 件はすべて PlanType=free。有料の権限が戻る組み合わせは 0 件（11-24 の §4.2 と同じ）。

**判断: 維持。** リンクが使えなかった人の大半が、そのまま目的のページへ進めている。
