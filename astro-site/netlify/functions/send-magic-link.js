/**
 * マジックリンク送信API
 *
 * SendGrid経由でマジックリンクを送信
 */

const { v4: uuidv4 } = require('uuid');
const Airtable = require('airtable');
const sgMail = require('@sendgrid/mail');
// 🔴 メールアドレスはログへ平文で出さない（src/lib/log/maskEmail.cjs）
const { maskEmail, redactEmails } = require('../../src/lib/log/maskEmail.cjs');
const { TRANSACTIONAL_MAIL_SETTINGS } = require('../../src/lib/mail/transactionalSettings.cjs');

const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY;
const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;
const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;

// SendGrid初期化
sgMail.setApiKey(SENDGRID_API_KEY);

const base = new Airtable({ apiKey: AIRTABLE_API_KEY }).base(AIRTABLE_BASE_ID);
const customersTable = base('Customers');
const authTokensTable = base('AuthTokens');

/**
 * メインハンドラー
 */
exports.handler = async (event) => {
  // CORS設定（セキュリティ強化：特定ドメインのみ許可）
  const allowedOrigins = [
    'https://keiba-intelligence.netlify.app',
    'http://localhost:4321',
    'http://localhost:3000'
  ];

  const origin = event.headers.origin || '';
  const allowOrigin = allowedOrigins.includes(origin) ? origin : allowedOrigins[0];

  const headers = {
    'Access-Control-Allow-Origin': allowOrigin,
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Access-Control-Allow-Credentials': 'true',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method Not Allowed' }),
    };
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
    // `intent` は任意。購入導線から来たときだけ入る（従来の /login は送らない）
    // `next` も任意。ログイン後に戻るページ（許可リストのパスだけ・src/lib/auth/returnTo.js）
    // `source` も任意。無料登録画面の「確認メールを再送」からだけ 'signup' が来る（GA4 の区別用・signupGuidance.js）
    const { email, intent, next, source } = JSON.parse(event.body);

    if (!email) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Email is required' }),
      };
    }

    // 🔴 形式が違う email は Airtable へ問い合わせずに 400（式インジェクション対策・registry 5a5dd591）
    const { escapeFormulaString, isValidEmail } = await import('../../src/lib/airtable/formula.js');
    if (!isValidEmail(email)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: 'Invalid email' }),
      };
    }

    console.log('📧 Sending magic link to:', maskEmail(email));

    // 1. Customersテーブル確認
    const customers = await customersTable
      .select({
        filterByFormula: `{Email} = "${escapeFormulaString(email)}"`,
        maxRecords: 1,
      })
      .firstPage();

    if (customers.length === 0) {
      console.error('❌ Customer not found:', maskEmail(email));
      return {
        statusCode: 404,
        headers,
        body: JSON.stringify({ error: 'Customer not found' }),
      };
    }

    const customer = customers[0].fields;

    // ステータス確認
    // 🔴 未確認（pending）・契約終了（inactive）・決済失敗（payment_failed）も本人のアドレスへは送る。
    //    以前は active 以外をすべて 403 にしていたため、確認リンクの期限切れ・退会後の無料利用・
    //    再契約・カード更新のためのログインが行き止まりになっていた。権限（tier）は変えない。
    //    正本: docs/measurements/LOGIN_RECOVERY_2026_10.md
    const { canRequestLoginLink } = await import('../../src/lib/auth/loginEligibility.js');
    if (!canRequestLoginLink(customer.Status)) {
      console.error('❌ Account is not active:', maskEmail(email));
      return {
        statusCode: 403,
        headers,
        body: JSON.stringify({ error: 'Account is not active' }),
      };
    }

    // 2. トークン生成
    const token = uuidv4();
    const expiresAt = new Date(Date.now() + 15 * 60 * 1000); // 15分後

    // 3. AuthTokensテーブルに挿入（Cloudflare D1 の写しへも送る。読み込めなくてもログインは止めない）
    await import('../../src/lib/ops/airtableMirror.js').then((m) => m.mirrorSdkBase(base)).catch(() => {});
    await authTokensTable.create([
      {
        fields: {
          Token: token,
          Email: email,
          CreatedAt: new Date().toISOString(),
          ExpiresAt: expiresAt.toISOString(),
          Used: false,
          Ip_Address: event.headers['x-forwarded-for'] || 'unknown',
          User_Agent: event.headers['user-agent'] || 'unknown',
        },
      },
    ]);

    // 🔴 token はワンタイムのログイン credential。値をログへ出さない
    console.log('✅ Token created: [redacted]');

    // 4. SendGrid経由でマジックリンク送信
    // 🔴 送信先は既定で本番（従来どおり）。`MAGIC_LINK_BASE_URL` が
    //    許可リストに載った origin のときだけ、そこへ向ける（Deploy Preview /
    //    ブランチデプロイで通常のログイン経路を通すため）。
    //    未設定・壊れた値・許可外ホストは **すべて本番へ倒す**（fail-closed）。
    //    認証の意味・有効期限・認可条件は変わらない。
    const { buildMagicLinkUrl } = await import('../../src/lib/auth/magicLinkBase.js');
    // 🔴 購入意図（プラン id）を持ち越す。URL は運ばない（open redirect を作らない）。
    //    受け付けるのは plans.js に定義のある id だけ。未知・空は意図なしとして無視する。
    const { intentQuery } = await import('../../src/lib/billing/purchaseIntent.js');
    // 🔴 戻り先（next）は許可リストの相対パスだけ運ぶ。購入意図があれば購入が優先なので付けない。
    const { returnToQuery } = await import('../../src/lib/auth/returnTo.js');
    // 🔴 登録画面からの再送だけ `&src=signup` を付ける（固定値。それ以外の source は無視）。認証の意味は変わらない
    const { signupSourceQuery } = await import('../../src/lib/auth/signupGuidance.js');
    // 最初の流入元（Cookie `ki_fsrc` の列挙値だけ）を持ち越す。メールを別のブラウザで開いても Checkout まで残す（firstSource.js）
    const { readFirstSourceCookie, firstSourceQuery } = await import('../../src/lib/analytics/firstSource.js');
    const magicLink = buildMagicLinkUrl(token, process.env) + (intentQuery(intent) || returnToQuery(next)) + signupSourceQuery(source) +
      firstSourceQuery(readFirstSourceCookie(event.headers?.cookie || event.headers?.Cookie || null));

    // 🔴 購入導線から来た場合は「ログインリンク」ではなく、お支払いへの案内にする
    const { emailCopyFor } = await import('../../src/lib/billing/purchaseEmailCopy.js');
    const copy = emailCopyFor(intent, 'login');

    const msg = {
      to: email,
      // 配信停止中の会員にもログインリンクは届ける（src/lib/mail/transactionalSettings.cjs）
      mailSettings: TRANSACTIONAL_MAIL_SETTINGS,
      from: process.env.SENDGRID_FROM_EMAIL || 'noreply@em8410.keiba-intelligence.jp',
      subject: copy.subject,
      html: `
<div style="font-family: 'Noto Sans JP', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8fafc;">
  <div style="background-color: #ffffff; border-radius: 12px; padding: 32px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
    <h2 style="color: #1e40af; margin-top: 0; font-size: 24px;">${copy.heading}</h2>

    <p style="color: #334155; font-size: 16px; line-height: 1.6;">${customer.Name || 'お客様'} 様</p>

    <p style="color: #334155; font-size: 16px; line-height: 1.6;">${copy.lead}</p>

    <div style="text-align: center; margin: 32px 0;">
      <a href="${magicLink}" style="display: inline-block; background-color: #3b82f6; color: #ffffff !important; padding: 14px 32px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; border: 2px solid #3b82f6;">
        ${copy.cta}
      </a>
    </div>
    ${copy.note ? `<p style="text-align: center; color: #64748b; font-size: 13px; margin: -16px 0 24px;">${copy.note}</p>` : ''}

    <div style="background-color: #f1f5f9; border-left: 4px solid #3b82f6; padding: 16px; margin: 24px 0; border-radius: 4px;">
      <p style="color: #475569; font-size: 14px; margin: 0; line-height: 1.6;">
        ボタンが動作しない場合は、以下のリンクをコピーしてブラウザに貼り付けてください。
      </p>
      <p style="margin: 8px 0 0 0;">
        <a href="${magicLink}" style="color: #3b82f6; word-break: break-all; font-size: 13px;">${magicLink}</a>
      </p>
    </div>

    <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 16px; margin: 24px 0; border-radius: 4px;">
      <p style="color: #991b1b; font-size: 14px; margin: 0; line-height: 1.6;">
        ⚠️ このリンクは15分間有効です。<br>
        心当たりがない場合は、このメールを無視してください。
      </p>
    </div>

    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 24px 0;">

    <p style="color: #64748b; font-size: 14px; margin: 0;">
      KEIBA Intelligence チーム
    </p>
  </div>
</div>
      `,
    };

    await sgMail.send(msg);

    console.log('✅ Magic link sent to:', maskEmail(email));

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        success: true,
        message: 'ログインリンクを送信しました。メールをご確認ください。',
      }),
    };
  } catch (error) {
    console.error('❌ Send magic link error:', redactEmails(error));
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: 'Internal Server Error',
        details: error.message,
      }),
    };
  }
};
