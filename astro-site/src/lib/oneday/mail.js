/** mail.js — ワンデイ購入後のお届けメール。正本: docs/ONEDAY.md §6 */
import { fromMetadata, ONEDAY, MARKETS, marketOf } from './product.js';
import { STYLES } from './engine.js';
import transactionalSettings from '../mail/transactionalSettings.cjs';

const { TRANSACTIONAL_MAIL_SETTINGS } = transactionalSettings;

export function onedayMail(session, base) {
  const got = fromMetadata(session?.metadata); const to = session?.customer_details?.email;
  if (!got || !to || session.payment_status !== 'paid') return null;
  const [, m, d] = got.slug.split('-').map(Number); const area = MARKETS[marketOf(got.slug)].label;
  const url = `${base}/oneday/report?sid=${encodeURIComponent(session.id)}`;
  const line = `${STYLES[got.order.style].label}・予算${got.order.budget.toLocaleString('ja-JP')}円`;
  return {
    to, subject: `【ONE DAY】${m}月${d}日 ${area}のあなた専用プランができました`,
    text: `ONE DAY をお申し込みいただき、ありがとうございます。\n\n${m}月${d}日 ${area}の専用プラン（${line}）をご用意しました。\n\n▼ プランを開く\n${url}\n\n対象レースの買い目と金額、レースの見立て、全頭の評価をまとめています。\nこのメールから、スマートフォンでもパソコンでも開けます。\n\nご利用金額: ${ONEDAY.priceYen.toLocaleString('ja-JP')}円（1回払い）\n\nKEIBA Intelligence\nsupport@keiba-intelligence.jp\n`,
    html: `<div style="font-family:sans-serif;line-height:1.9;color:#1a202c;max-width:560px;margin:auto"><p>ONE DAY をお申し込みいただき、ありがとうございます。</p><p><b>${m}月${d}日 ${area}の専用プラン</b>（${line}）をご用意しました。</p><p style="margin:28px 0"><a href="${url}" style="background:#0f2a5f;color:#ffffff;padding:14px 28px;border-radius:8px;text-decoration:none;font-weight:bold">プランを開く</a></p><p>対象レースの買い目と金額、レースの見立て、全頭の評価をまとめています。このメールから、スマートフォンでもパソコンでも開けます。</p><p>ご利用金額: ${ONEDAY.priceYen.toLocaleString('ja-JP')}円（1回払い）</p><p style="color:#4a5568;font-size:13px">KEIBA Intelligence<br>support@keiba-intelligence.jp</p></div>`,
  };
}

export async function sendOnedayMail(session, { base, env, fetchImpl = fetch }) {
  const mail = onedayMail(session, base);
  if (!mail) return 'skipped';
  const res = await fetchImpl('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST', headers: { Authorization: `Bearer ${env.SENDGRID_API_KEY}`, 'Content-Type': 'application/json' },
    body: JSON.stringify({
      mail_settings: TRANSACTIONAL_MAIL_SETTINGS,
      personalizations: [{ to: [{ email: mail.to }] }], from: { email: env.SENDGRID_FROM_EMAIL || 'noreply@em8410.keiba-intelligence.jp', name: 'KEIBA Intelligence' }, reply_to: { email: 'support@keiba-intelligence.jp' },
      subject: mail.subject, content: [{ type: 'text/plain', value: mail.text }, { type: 'text/html', value: mail.html }],
      tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } },
    }),
  });
  if (!res.ok) throw new Error('oneday_mail_failed');
  return 'sent';
}
