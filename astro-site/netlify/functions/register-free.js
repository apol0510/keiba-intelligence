/**
 * 無料会員登録 Netlify Function
 *
 * 処理フロー:
 * 1. Airtableに登録 (plan: free-registered, status: pending)
 * 2. SendGrid Marketing Campaignsに登録 (カスタムフィールド: registered_intelligence)
 * 3. マジックリンク送信 (既存のsend-magic-link.js流用)
 */

const https = require('https');
const crypto = require('crypto');
// 🔴 メールアドレスはログへ平文で出さない（src/lib/log/maskEmail.cjs）
const { maskEmail, redactEmails } = require('../../src/lib/log/maskEmail.cjs');

// SendGrid APIでメール送信 (nankan-analytics方式: fetchを使用)
async function sendEmail(to, subject, body) {
  const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
  // Use Domain Authenticated subdomain instead of root domain
  const FROM_EMAIL = process.env.SENDGRID_FROM_EMAIL || 'noreply@em8410.keiba-intelligence.jp';

  if (!SENDGRID_API_KEY) {
    console.error('❌ SENDGRID_API_KEY is not set');
    throw new Error('SendGrid API key is not configured');
  }

  console.log('📧 Sending email to:', maskEmail(to));
  console.log('📧 From:', FROM_EMAIL);
  console.log('📧 Subject:', subject);

  // SendGrid requires from email to be a verified sender
  // SendGrid API v3 format (nankan-analytics compatible)
  const payload = {
    personalizations: [
      {
        to: [
          {
            email: to
          }
        ],
        subject: subject
      }
    ],
    from: {
      email: FROM_EMAIL,
      name: 'KEIBA Intelligence'
    },
    content: [
      {
        type: 'text/html',
        value: body
      }
    ]
  };

  console.log('📧 SendGrid payload (partial):', JSON.stringify({
    to: maskEmail(to),
    from: FROM_EMAIL,
    subject: subject,
    contentType: 'text/html',
    bodyLength: body.length
  }));

  // Debug: Full payload (without body content for readability)
  console.log('📧 SendGrid full payload structure:', JSON.stringify({
    personalizations: payload.personalizations.map((p) => ({
      ...p,
      to: (p.to || []).map((t) => ({ ...t, email: maskEmail(t.email) }))
    })),
    from: payload.from,
    content: [{ type: payload.content[0].type, valueLength: payload.content[0].value.length }]
  }, null, 2));

  // Use fetch instead of https.request (nankan-analytics方式)
  const response = await fetch('https://api.sendgrid.com/v3/mail/send', {
    method: 'POST',
    headers: {
      'Authorization': `Bearer ${SENDGRID_API_KEY}`,
      'Content-Type': 'application/json'
    },
    body: JSON.stringify(payload)
  });

  if (!response.ok) {
    const errorText = await response.text();
    console.error('❌ SendGrid error:', response.status, redactEmails(errorText));
    throw new Error(`SendGrid error: ${response.status} ${errorText}`);
  }

  console.log('✅ SendGrid email sent successfully (status:', response.status, ')');
}

// Airtableに登録 (重複チェック付き)
async function registerToAirtable(email) {
  const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY;
  const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;

  if (!AIRTABLE_API_KEY || !AIRTABLE_BASE_ID) {
    console.log('⚠️ Airtable環境変数未設定（スキップ）');
    return null;
  }

  try {
    // Step 1: 既存レコード確認（重複登録防止）
    // 🚨 重要: Sourceフィールドでフィルタリング（keiba-intelligence登録者のみ）
    const { escapeFormulaString } = await import('../../src/lib/airtable/formula.js');
    const filterFormula = `AND({Email} = "${escapeFormulaString(email)}", OR({Source} = "keiba-intelligence", {Source} = BLANK()))`;
    const searchUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/Customers?filterByFormula=${encodeURIComponent(filterFormula)}`;

    const searchResponse = await fetch(searchUrl, {
      method: 'GET',
      headers: {
        'Authorization': `Bearer ${AIRTABLE_API_KEY}`
      }
    });

    if (!searchResponse.ok) {
      throw new Error(`Airtable search failed: ${searchResponse.status}`);
    }

    const searchData = await searchResponse.json();

    if (searchData.records && searchData.records.length > 0) {
      console.log('ℹ️ Airtable customer already exists:', maskEmail(email));
      // 🔴 既存かどうかを呼び出し側へ伝える。
      //    以前は既存でも新規と同じ 200 を返し、
      //    **同じアドレスで何度でも「新規登録」できてしまっていた**（2026-09-03 指摘）。
      return { record: searchData.records[0], existed: true };
    }

    // Step 2: 新規レコード作成
    const createUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/Customers`;
    const createPayload = {
      records: [{
        fields: {
          Email: email,
          PlanType: 'free-registered',
          Status: 'pending',
          AccessEnabled: false,
          CreatedAt: new Date().toISOString(),
          Source: 'keiba-intelligence'
        }
      }]
    };

    const createResponse = await fetch(createUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AIRTABLE_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(createPayload)
    });

    if (!createResponse.ok) {
      const errorText = await createResponse.text();
      console.error('Airtable create error:', redactEmails(errorText));
      throw new Error(`Airtable create failed: ${createResponse.status}`);
    }

    const createData = await createResponse.json();
    console.log('✅ Airtable customer created:', maskEmail(email));
    return { record: (createData.records && createData.records[0]) || null, existed: false };

  } catch (error) {
    console.error('❌ Airtable error:', redactEmails(error));
    throw error;
  }
}

// SendGrid Marketing Campaignsに登録（upsert: 既存コンタクトは自動更新）
async function registerToSendGridMarketing(email) {
  const SENDGRID_API_KEY = process.env.SENDGRID_API_KEY;
  const CUSTOM_FIELD_INTELLIGENCE = process.env.SENDGRID_CUSTOM_FIELD_INTELLIGENCE || 'e2_T';  // デフォルト値

  if (!SENDGRID_API_KEY) {
    console.log('⚠️ SendGrid API key not configured, skipping Marketing Campaigns registration');
    return null;
  }

  try {
    // SendGrid Marketing Campaigns API v3: Add or Update Contact
    // PUT /v3/marketing/contacts (upsert: 既存コンタクトは自動更新)
    const url = 'https://api.sendgrid.com/v3/marketing/contacts';
    const payload = {
      contacts: [
        {
          email: email,
          custom_fields: {
            [CUSTOM_FIELD_INTELLIGENCE]: 'true'  // カスタムフィールド: registered_intelligence = 'true'
          }
        }
      ]
    };

    console.log('📧 SendGrid Marketing Campaigns: Registering contact:', maskEmail(email));
    console.log('📧 Custom field ID:', CUSTOM_FIELD_INTELLIGENCE);

    const response = await fetch(url, {
      method: 'PUT',
      headers: {
        'Authorization': `Bearer ${SENDGRID_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(payload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('❌ SendGrid Marketing Campaigns error:', response.status, redactEmails(errorText));
      throw new Error(`SendGrid Marketing Campaigns error: ${response.status} - ${errorText}`);
    }

    const result = await response.json();
    console.log('✅ SendGrid Marketing Campaigns registered:', maskEmail(email));
    console.log('✅ Result:', result);
    return result;

  } catch (error) {
    console.error('❌ SendGrid Marketing Campaigns registration error:', redactEmails(error));
    // SendGridエラーでも処理は続行（マジックリンク送信を優先）
    return null;
  }
}

/**
 * 登録確認リンクの有効期限（24 時間・registry a30c8ef6・2026-11-18）。
 * 登録直後にメールを開かない人（あとで受信箱を見る人）が期限切れで登録を完了できないため、
 * ログインリンク（send-magic-link・15 分）より長くする。token は従来どおり 1 回限り
 * （verify-magic-link が Used を立てる）で、期限の判定も verify 側の ExpiresAt のまま。
 * 表示用の値は src/lib/auth/signupGuidance.js の SIGNUP_LINK_VALID_HOURS（test で一致を固定）。
 */
const SIGNUP_LINK_VALID_HOURS = 24;
const SIGNUP_LINK_TTL_MS = SIGNUP_LINK_VALID_HOURS * 60 * 60 * 1000;

// トークンをAirtable AuthTokensテーブルに保存
async function saveAuthToken(email, token) {
  const AIRTABLE_API_KEY = process.env.AIRTABLE_API_KEY;
  const AIRTABLE_BASE_ID = process.env.AIRTABLE_BASE_ID;

  if (!AIRTABLE_API_KEY || !AIRTABLE_BASE_ID) {
    console.log('⚠️ Airtable環境変数未設定（トークン保存スキップ）');
    return null;
  }

  try {
    const expiresAt = new Date(Date.now() + SIGNUP_LINK_TTL_MS); // 24時間後
    const createUrl = `https://api.airtable.com/v0/${AIRTABLE_BASE_ID}/AuthTokens`;
    const createPayload = {
      records: [{
        fields: {
          Token: token,
          Email: email,
          ExpiresAt: expiresAt.toISOString(),
          Used: false,
          CreatedAt: new Date().toISOString()
        }
      }]
    };

    const response = await fetch(createUrl, {
      method: 'POST',
      headers: {
        'Authorization': `Bearer ${AIRTABLE_API_KEY}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify(createPayload)
    });

    if (!response.ok) {
      const errorText = await response.text();
      console.error('AuthTokens save error:', redactEmails(errorText));
      throw new Error(`AuthTokens save failed: ${response.status}`);
    }

    const data = await response.json();
    console.log('✅ AuthToken saved:', token.substring(0, 8) + '...');
    return data.records[0];

  } catch (error) {
    console.error('❌ AuthToken save error:', redactEmails(error));
    throw error;
  }
}

// マジックリンク生成とメール送信
async function sendMagicLink(email, intent) {
  // 🔴 ログイン用 token は暗号論的乱数で作る（registry 7a7522ac。従来は Math.random で推測可能だった）。
  //    形式は send-magic-link と同じ UUID v4（verify-magic-link がそのまま受け付ける形式）。
  const token = crypto.randomUUID();

  // 🔴 登録確認 URL の宛先は `magicLinkBase.js` の共有ポリシーで決める。
  //    ハードコードしていると Deploy Preview / ブランチデプロイで登録しても
  //    確認リンクだけ本番へ飛び、そのデプロイにセッションが付かない
  //    （send-magic-link.js と同型の問題。2026-09-02 修正）。
  //    未設定・許可外ホストは **本番へ倒す**（fail-closed）。
  //    🔴 token の宛先なので、許可リスト外のホストへは絶対に向けない。
  const { resolveMagicLinkBase, buildMagicLinkUrl } = await import('../../src/lib/auth/magicLinkBase.js');
  const base = resolveMagicLinkBase(process.env);
  // 🔴 購入意図（プラン id）を持ち越す。URL は運ばない（open redirect を作らない）
  const { intentQuery } = await import('../../src/lib/billing/purchaseIntent.js');
  // 🔴 リンクに email を載せない（2026-10-19）。認証は token だけで行い、`/auth/verify` も
  //    `verify-magic-link` も email を読まない。email 付きの URL はメールの転送・閲覧履歴・
  //    アクセス解析に残る（docs/measurements/FUNNEL_2026_10.md §1）。ログインと同じ組み立てにそろえる。
  // 🔴 登録からの確認であることを GA4 で区別するため固定の `&src=signup` を付ける（PII なし・signupGuidance.js）
  const { signupSourceQuery } = await import('../../src/lib/auth/signupGuidance.js');
  const magicLink = buildMagicLinkUrl(token, process.env) + intentQuery(intent) + signupSourceQuery('signup');

  /*
   * 🔴 購入導線から来た人に「無料会員登録ありがとうございます！」は出さない。
   *    受け取った人が知りたいのは「このリンクを開けばお支払いに進む」だけ。
   */
  const { emailCopyFor } = await import('../../src/lib/billing/purchaseEmailCopy.js');
  const copy = emailCopyFor(intent, 'register');
  const subject = copy.subject;
  const body = `
<!DOCTYPE html>
<html>
<head>
  <meta charset="UTF-8">
  <meta name="viewport" content="width=device-width, initial-scale=1.0">
</head>
<body style="font-family: 'Noto Sans JP', -apple-system, BlinkMacSystemFont, 'Segoe UI', sans-serif; line-height: 1.6; color: #333; max-width: 600px; margin: 0 auto; padding: 20px; background-color: #f8fafc;">
  <div style="background-color: #1e40af; background: linear-gradient(135deg, #1e40af 0%, #3b82f6 100%); padding: 30px; border-radius: 12px 12px 0 0; text-align: center;">
    <h1 style="color: #ffffff; margin: 0; font-size: 28px;">KEIBA Intelligence</h1>
    <p style="color: rgba(255,255,255,0.95); margin: 10px 0 0 0; font-size: 16px;">AI競馬予想サービス</p>
  </div>

  <div style="background: #ffffff; padding: 32px; border-radius: 0 0 12px 12px; box-shadow: 0 1px 3px rgba(0,0,0,0.1);">
    <h2 style="color: #1e40af; margin-top: 0; font-size: 22px;">${copy.heading}</h2>

    <p style="color: #334155; font-size: 16px; line-height: 1.6;">${copy.lead}</p>

    <div style="text-align: center; margin: 32px 0;">
      <a href="${magicLink}" style="display: inline-block; background-color: #3b82f6; color: #ffffff !important; padding: 16px 40px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 18px; border: 2px solid #3b82f6;">
        ${copy.cta}
      </a>
    </div>
    ${copy.note ? `<p style="text-align: center; color: #64748b; font-size: 13px; margin: -16px 0 24px;">${copy.note}</p>` : ''}

    <div style="background-color: #f1f5f9; border-left: 4px solid #3b82f6; padding: 16px; margin: 24px 0; border-radius: 4px;">
      <p style="color: #475569; font-size: 14px; margin: 0 0 8px 0; line-height: 1.6;">
        ボタンが機能しない場合は、以下のURLをコピーしてブラウザに貼り付けてください：
      </p>
      <p style="margin: 0;">
        <a href="${magicLink}" style="color: #3b82f6; word-break: break-all; font-size: 13px;">${magicLink}</a>
      </p>
    </div>

${copy.showBenefits ? `    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0;">

    <h3 style="color: #1e40af; margin-top: 0; font-size: 18px;">無料会員の特典</h3>
    <ul style="padding-left: 20px; color: #334155; line-height: 1.8;">
      <li style="margin-bottom: 8px;">✅ 全12レースの全頭予想が見られる</li>
      <li style="margin-bottom: 8px;">✅ 本命・対抗・単穴・連下最上位の買い目表示</li>
      <li style="margin-bottom: 8px;">✅ AI分析データが見られる</li>
      <li style="margin-bottom: 8px;">✅ メールマガジン配信</li>
    </ul>

    <h3 style="color: #1e40af; font-size: 18px;">有料会員になると...</h3>
    <ul style="padding-left: 20px; color: #334155; line-height: 1.8;">
      <li style="margin-bottom: 8px;">🎯 南関東4場・中央競馬の全レースの馬単買い目</li>
      <li style="margin-bottom: 8px;">🎯 AI指数の数値とAI結論</li>
    </ul>

    <div style="text-align: center; margin-top: 32px;">
      <a href="${base}/pricing" style="display: inline-block; background-color: #10b981; color: #ffffff !important; padding: 14px 28px; text-decoration: none; border-radius: 8px; font-weight: 600; font-size: 16px; border: 2px solid #10b981;">
        料金プランを見る →
      </a>
    </div>` : ''}

    <hr style="border: none; border-top: 1px solid #e2e8f0; margin: 32px 0;">

    <div style="background-color: #fef2f2; border-left: 4px solid #ef4444; padding: 16px; margin: 24px 0; border-radius: 4px;">
      <p style="color: #991b1b; font-size: 14px; margin: 0; line-height: 1.6;">
        このメールに心当たりがない場合は、このメールを無視してください。<br>
        リンクの有効期限は24時間です。
      </p>
    </div>

    <p style="font-size: 14px; color: #64748b; margin-top: 32px; line-height: 1.6;">
      KEIBA Intelligence<br>
      <a href="${base}" style="color: #3b82f6; text-decoration: none;">${base}</a>
    </p>
  </div>
</body>
</html>
  `;

  await sendEmail(email, subject, body);

  return token;
}

// メインハンドラー
exports.handler = async (event) => {
  // CORS headers
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
  };

  if (event.httpMethod === 'OPTIONS') {
    return { statusCode: 200, headers, body: '' };
  }

  if (event.httpMethod !== 'POST') {
    return {
      statusCode: 405,
      headers,
      body: JSON.stringify({ error: 'Method not allowed' }),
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
    // `intent` は任意。購入導線から来たときだけ入る（通常の /register は送らない）
    const { email, intent } = JSON.parse(event.body);

    // 🔴 形式検証（式インジェクション対策・registry 5a5dd591）。Airtable へ問い合わせる前に止める
    const { isValidEmail } = await import('../../src/lib/airtable/formula.js');
    if (!isValidEmail(email)) {
      return {
        statusCode: 400,
        headers,
        body: JSON.stringify({ error: '有効なメールアドレスを入力してください' }),
      };
    }

    console.log('📧 無料会員登録:', maskEmail(email));

    // 1. Airtableに登録（既存なら作らずに返る）
    let airtable = null;
    try {
      airtable = await registerToAirtable(email);
      console.log('✅ Airtable登録完了');
    } catch (error) {
      console.error('⚠️ Airtable登録エラー:', redactEmails(error.message));
      // Airtable失敗は警告のみ（登録は継続）
    }

    /**
     * 🔴 **認証済みの会員は「新規登録」させない**（2026-09-03 指摘）。
     *
     *    以前は同じアドレスで何度でも登録でき、そのたびにマジックリンクが飛んでいた。
     *    Airtable のレコードは重複しなかったが、画面には毎回「登録完了メールを送信しました」と
     *    出るため、**登録済みだと気づけず**、メールも無制限に送れてしまっていた。
     *
     *    🔴 未認証（Status が active でない）は**再送を許す**。
     *       本人にメールが届いていないだけの場合に詰むため。
     */
    const existedStatus = airtable && airtable.existed
      ? (airtable.record && airtable.record.fields && airtable.record.fields.Status) || null
      : null;

    if (existedStatus === 'active') {
      console.log('ℹ️ 認証済みの会員からの再登録 — メールは送らない:', maskEmail(email));
      return {
        statusCode: 200,
        headers,
        body: JSON.stringify({
          alreadyRegistered: true,
          message: 'このメールアドレスは既に登録済みです。ログインしてください。',
        }),
      };
    }

    const isResend = !!(airtable && airtable.existed);

    // 2. SendGrid Marketing Campaignsに登録
    try {
      await registerToSendGridMarketing(email);
      console.log('✅ SendGrid Marketing Campaigns登録完了');
    } catch (error) {
      console.error('⚠️ SendGrid Marketing Campaigns登録エラー:', redactEmails(error.message));
      // SendGridエラーは警告のみ（登録は継続）
    }

    // 3. マジックリンク送信
    const token = await sendMagicLink(email, intent);
    console.log('✅ マジックリンク送信完了');

    // 4. AuthTokensテーブルにトークン保存
    try {
      await saveAuthToken(email, token);
      console.log('✅ AuthToken保存完了');
    } catch (error) {
      console.error('⚠️ AuthToken保存エラー:', redactEmails(error.message));
      // トークン保存失敗は警告のみ（メールは既に送信済み）
    }

    // 5. KMA（keiba-marketing-automation）へ無料登録イベントを送る
    //    🔴 既定 disabled。KMA_ENROLL_ENABLED が 'true' でなければ何もしない。
    //    🔴 失敗しても登録処理は成功として返す（メールは既に送信済みのため）。
    //    正本: docs/RENEWAL_2026_08.md §8
    try {
      const kma = await import('../../src/lib/kma/client.js');
      await kma.notifyKma({
        kind: 'signup',
        identity: email,
        eventId: kma.buildEventId({
          kind: 'signup',
          identityKey: token,
          occurredAt: new Date().toISOString(),
        }),
        env: process.env,
      });
    } catch (error) {
      console.error('⚠️ KMA連携スキップ（登録は継続）');
    }

    return {
      statusCode: 200,
      headers,
      body: JSON.stringify({
        message: isResend ? '確認メールを再送しました' : '登録完了メールを送信しました',
        resent: isResend,
        email: email
      }),
    };
  } catch (error) {
    console.error('❌ エラー:', redactEmails(error));
    console.error('❌ エラースタック:', redactEmails(error && error.stack));
    return {
      statusCode: 500,
      headers,
      body: JSON.stringify({
        error: error.message || '登録処理に失敗しました',
        details: process.env.NODE_ENV === 'development' ? error.stack : undefined
      }),
    };
  }
};
