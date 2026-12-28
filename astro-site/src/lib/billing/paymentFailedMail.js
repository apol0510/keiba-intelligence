/**
 * paymentFailedMail — 月額の更新の支払いに失敗した会員へ、カード更新の案内を 1 通送る
 *
 * 正本: docs/measurements/PAID_CHURN_2026_12.md
 * Stripe の失敗メールは使わない（docs/WITHDRAWAL_2026_10.md §1-10）。失敗しても利用は止まらない（MEMBERSHIP_REWARDS.md §7.7）ため、
 * 知らせないと会員は気づかないまま、2 週間の再試行が尽きて契約が終わる。
 *
 * - 更新の請求（billing_reason=subscription_cycle）だけ。初回の申し込みで断られたカードには送らない（画面で分かる）。
 * - 1 つの請求につき 1 通。再試行のたびには送らない（Blobs `ki-payment-failed-mail`・キーは請求書 ID・値は時刻だけ）。
 * - 印を書けないときは送らない（二重に送らない側へ倒す）。送信に失敗したら印を戻し、次の再試行の通知で送り直す。
 */
export const PAYMENT_FAILED_MAIL_STORE = 'ki-payment-failed-mail';

/** Stripe の設定（再試行は最大 8 回）で、これを超えた失敗は最後の 1 回＝契約が終わるので送らない。 */
export const MAX_ATTEMPT_TO_NOTIFY = 8;

export function shouldNotifyPaymentFailed(invoice) {
  if (typeof invoice?.id !== 'string' || invoice.billing_reason !== 'subscription_cycle') return false;
  return !(Number(invoice.attempt_count) > MAX_ATTEMPT_TO_NOTIFY);
}

export function paymentFailedMail(to, base) {
  const url = `${base}/mypage`;
  const lead = 'いつも KEIBA Intelligence をご利用いただきありがとうございます。';
  const body = 'プレミアムの今回のお支払いを、ご登録のカードで完了できませんでした。';
  const how = 'マイページの「カードを更新する」からカード情報を更新いただくと、これまでどおり南関・中央の全レースの買い目をご覧いただけます。';
  const help = 'ご不明な点は、このメールにご返信ください。';
  return {
    to,
    subject: '【KEIBA Intelligence】カード情報の更新をお願いします',
    text: `${lead}\n\n${body}\n${how}\n\n▼ マイページを開く\n${url}\n\n${help}\n\nKEIBA Intelligence\nsupport@keiba-intelligence.jp\n`,
    html: `<div style="font-family:sans-serif;line-height:1.9;color:#1a202c;max-width:560px;margin:auto"><p>${lead}</p><p>${body}<br>${how}</p><p style="margin:28px 0"><a href="${url}" style="background:#0f2a5f;color:#ffffff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold">マイページを開く</a></p><p>${help}</p><p style="color:#4a5568;font-size:13px">KEIBA Intelligence<br>support@keiba-intelligence.jp</p></div>`,
  };
}

/** @returns {Promise<'sent'|'skipped'|'already'|'failed'>} 例外を投げない（会員状態の反映を巻き込まない） */
export async function notifyPaymentFailed({ invoice, email, store, base, env, fetchImpl = fetch, nowMs = Date.now() }) {
  if (!email || !store || !shouldNotifyPaymentFailed(invoice)) return 'skipped';
  const key = `inv/${invoice.id}`;
  try {
    const marked = await store.setJSON(key, { at: nowMs }, { onlyIfNew: true });
    if (marked?.modified === false) return 'already';
  } catch {
    return 'failed';
  }
  try {
    const mail = paymentFailedMail(email, base);
    const res = await fetchImpl('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
      body: JSON.stringify({
        personalizations: [{ to: [{ email: mail.to }] }],
        from: { email: env.SENDGRID_FROM_EMAIL || 'noreply@em8410.keiba-intelligence.jp', name: 'KEIBA Intelligence' },
        reply_to: { email: 'support@keiba-intelligence.jp' },
        subject: mail.subject,
        content: [{ type: 'text/plain', value: mail.text }, { type: 'text/html', value: mail.html }],
        tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } },
      }),
      signal: AbortSignal.timeout(8000),
    });
    if (res.ok) return 'sent';
    // SendGrid が受け付けなかったことが確かなときだけ、次の通知で送り直す
    await store.delete(key);
    return 'failed';
  } catch {
    return 'failed'; // 届いたか分からない。印は残す（二重に送らない）
  }
}
