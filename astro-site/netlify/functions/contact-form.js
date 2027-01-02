/**
 * お問い合わせフォーム処理
 * SendGrid経由で管理者にメール通知
 */

// 🔴 メールアドレスはログへ平文で出さない（src/lib/log/maskEmail.cjs）
import maskEmailLib from '../../src/lib/log/maskEmail.cjs';
import transactionalSettings from '../../src/lib/mail/transactionalSettings.cjs';

const { TRANSACTIONAL_MAIL_SETTINGS } = transactionalSettings;
const { maskEmail, redactEmails } = maskEmailLib;
// AI SALES ENGINE（ASE）の受け口へ控えを 1 通（ASE-029・MK 2026-12-05）
import { sendAseInquiryCopy } from '../../src/lib/support/aseInquiryCopy.js';

export const handler = async (event, context) => {
  const allowedOrigins = [
    'https://keiba-intelligence.netlify.app',
    'https://keiba-intelligence.jp',
    'http://localhost:4321',
    'http://localhost:3000'
  ];

  const origin = event.headers.origin || '';
  const allowOrigin = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];

  const headers = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json'
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  /*
   * 🔴 **本番以外のホストからはメールを送らない**（`docs/decisions.md` 2026-09-11）。
   *
   *    `SENDGRID_API_KEY` は `all` スコープで、Deploy Preview / ブランチデプロイにも
   *    **production の値**が入る。QA からの送信は本番アカウントの実送信になり、
   *    受信できないアドレス宛のバウンスが**本番の送信者評価に付く**。
   *
   * 🔴 送信だけでなく、**送信に付随する書き込みより前**で止める。
   */
  {
    const { isMailSendBlocked, PREVIEW_MAIL_BLOCKED, PREVIEW_MAIL_BLOCKED_STATUS } =
      await import('../../src/lib/mail/previewMailGuard.js');
    if (isMailSendBlocked(event.headers)) {
      console.warn('⚠️ mail blocked on preview host');
      return {
        statusCode: PREVIEW_MAIL_BLOCKED_STATUS,
        headers,
        body: JSON.stringify(PREVIEW_MAIL_BLOCKED),
      };
    }
  }

  try {
    const input = JSON.parse(event.body || '{}');
    const fromChat = input.source === 'chat';
    // 🔴 メールの本文は HTML。お客様の入力はすべてエスケープしてから差し込む（任意の宛先へ任意の HTML を送らせない）
    const clean = (v, max) => (typeof v === 'string' ? v.trim().slice(0, max) : '');
    const name = clean(input.name, 100) || (fromChat ? 'チャットのお客様' : '');
    const email = clean(input.email, 254);
    const category = clean(input.category, 50);
    const message = clean(input.message, 5000);

    if (!name || !email || !category || !message) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: '必須項目が入力されていません' })
      };
    }
    if (!/^[^\s@<>"']+@[^\s@<>"']+\.[^\s@<>"']+$/.test(email)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'メールアドレスの形式をご確認ください' })
      };
    }
    // 🔴 受信を拒否する差出人（MK 2026-12-19）: 受け付けたように返すだけで、自動返信・運営への通知・ASE への控えを出さない
    {
      const { isBlockedSender } = await import('../../src/lib/support/blockedSenders.js');
      if (isBlockedSender(email)) {
        console.log('🚫 Contact form: blocked sender (no mail sent)');
        return { statusCode: 200, headers, body: JSON.stringify({ success: true, message: 'お問い合わせを受け付けました。' }) };
      }
    }
    const esc = (v) => String(v).replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
    const h = { name: esc(name), email: esc(email), category: esc(category), message: esc(message) };
    const viaLabel = fromChat ? 'サイト内チャット' : 'お問い合わせフォーム';

    const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
    const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || 'noreply@em8410.keiba-intelligence.jp';
    const ADMIN_EMAIL = process.env.ADMIN_EMAIL || process.env.ALERT_EMAIL;

    if (!SENDGRID_API_KEY) {
      throw new Error('SendGrid API key not configured');
    }

    const japanTime = new Date().toLocaleString('ja-JP', {
      timeZone: 'Asia/Tokyo',
      year: 'numeric', month: '2-digit', day: '2-digit',
      hour: '2-digit', minute: '2-digit', second: '2-digit'
    });

    // 管理者向けメール
    const adminEmailData = {
      personalizations: [{
        to: [{ email: ADMIN_EMAIL }],
        subject: `【お問い合わせ${fromChat ? '・チャット' : ''}】${category} - ${name}`
      }],
      from: { email: FROM_EMAIL, name: 'KEIBA Intelligence' },
      reply_to: { email: email, name: name },
      content: [{
        type: 'text/html',
        value: `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family: 'Hiragino Sans', sans-serif; line-height: 1.8; color: #333;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #2563eb; background: linear-gradient(135deg, #3b82f6, #2563eb); color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px;">
      <h2 style="margin: 0;">📩 お問い合わせ通知</h2>
    </div>
    <div style="background: #f8fafc; padding: 20px; border-radius: 8px; border-left: 4px solid #3b82f6;">
      <div style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
        <strong>受信日時:</strong> ${japanTime}
      </div>
      <div style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
        <strong>受付経路:</strong> ${viaLabel}
      </div>
      <div style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
        <strong>お名前:</strong> ${h.name}
      </div>
      <div style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
        <strong>メールアドレス:</strong> <a href="mailto:${h.email}">${h.email}</a>
      </div>
      <div style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
        <strong>種別:</strong> ${h.category}
      </div>
      <div style="padding: 10px 0;">
        <strong>お問い合わせ内容:</strong>
        <div style="margin-top: 10px; white-space: pre-wrap; background: white; padding: 15px; border-radius: 6px; border: 1px solid #e2e8f0;">${h.message}</div>
      </div>
    </div>
    <p style="color: #64748b; font-size: 0.9rem; text-align: center; margin-top: 20px;">このメールに返信すると ${h.email} に送信されます</p>
  </div>
</body>
</html>`
      }],
      tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } }
    };

    const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SENDGRID_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(adminEmailData)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('SendGrid admin email error:', redactEmails(errorText));
      throw new Error(`SendGrid error: ${response.status}`);
    }

    // ユーザー向け控えメール
    const userEmailData = {
      mail_settings: TRANSACTIONAL_MAIL_SETTINGS,
      personalizations: [{
        to: [{ email: email }],
        subject: `【お問い合わせ受付】KEIBA Intelligence`
      }],
      from: { email: FROM_EMAIL, name: 'KEIBA Intelligence' },
      reply_to: { email: FROM_EMAIL, name: 'KEIBA Intelligence' },
      content: [{
        type: 'text/html',
        value: `
<!DOCTYPE html>
<html>
<head><meta charset="UTF-8"></head>
<body style="font-family: 'Hiragino Sans', sans-serif; line-height: 1.8; color: #333;">
  <div style="max-width: 600px; margin: 0 auto; padding: 20px;">
    <div style="background-color: #2563eb; background: linear-gradient(135deg, #3b82f6, #2563eb); color: white; padding: 20px; border-radius: 8px; margin-bottom: 20px; text-align: center;">
      <h2 style="margin: 0;">お問い合わせを受け付けました</h2>
    </div>
    <p>${h.name} 様</p>
    <p>この度はお問い合わせいただき、ありがとうございます。<br>以下の内容で受け付けいたしました。内容を確認のうえ、折り返しご連絡いたします。</p>
    <div style="background: #f8fafc; padding: 20px; border-radius: 8px; border-left: 4px solid #10b981; margin: 20px 0;">
      <div style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
        <strong>受付日時:</strong> ${japanTime}
      </div>
      <div style="padding: 10px 0; border-bottom: 1px solid #e2e8f0;">
        <strong>お問い合わせ種別:</strong> ${h.category}
      </div>
      <div style="padding: 10px 0;">
        <strong>お問い合わせ内容:</strong>
        <div style="margin-top: 10px; white-space: pre-wrap; background: white; padding: 15px; border-radius: 6px; border: 1px solid #e2e8f0;">${h.message}</div>
      </div>
    </div>
    <p>追加でお伝えいただきたいことがあれば、このメールにそのままご返信ください。</p>
    <p style="margin: 20px 0;">
      <a href="https://keiba-intelligence.jp/free-prediction/nankan" style="color: #3b82f6;">南関の無料予想</a> ・
      <a href="https://keiba-intelligence.jp/free-prediction/jra" style="color: #3b82f6;">中央の無料予想</a> ・
      <a href="https://keiba-intelligence.jp/mypage" style="color: #3b82f6;">マイページ</a>
    </p>
    <div style="text-align: center; color: #64748b; font-size: 0.9rem; margin-top: 30px; padding-top: 20px; border-top: 1px solid #e2e8f0;">
      <p><strong>KEIBA Intelligence</strong></p>
      <p><a href="https://keiba-intelligence.jp" style="color: #3b82f6; text-decoration: none;">https://keiba-intelligence.jp</a></p>
    </div>
  </div>
</body>
</html>`
      }],
      tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } }
    };

    const userResponse = await fetch('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${SENDGRID_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(userEmailData)
    });

    if (!userResponse.ok) {
      console.error('SendGrid user email error:', redactEmails(await userResponse.text()));
      // ユーザー控えメール失敗は致命的ではないので続行
    }

    // ASE への控え（失敗してもお客様の送信は成功のまま・約 3 秒で打ち切る・例外は投げない）
    await sendAseInquiryCopy({
      apiKey: SENDGRID_API_KEY,
      fromEmail: FROM_EMAIL,
      email,
      name,
      topic: category,
      message,
      form: fromChat ? 'chat' : 'contact',
    });

    // 🔴 氏名・アドレスは平文で出さない（アドレスはマスク、氏名は出さない）
    console.log('✅ Contact form submitted:', { email: maskEmail(email), category, via: fromChat ? 'chat' : 'form' });

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({ success: true, message: 'お問い合わせを受け付けました。' })
    };

  } catch (error) {
    console.error('Contact form error:', redactEmails(error));
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({ error: 'サーバーエラーが発生しました。時間をおいて再度お試しください。' })
    };
  }
};
