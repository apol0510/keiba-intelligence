/**
 * aseInquiryCopy.js — お問い合わせの控えを AI SALES ENGINE（ASE）の受け口へ 1 通送る
 *
 * 正本: ai-sales-engine `docs/DECISIONS.md` ASE-029（サポート連動型営業・MK 2026-12-05）
 *       受け口の形は ai-sales-engine `src/support/intake.ts`（件名・本文 JSON v1）。
 *
 * - 宛先・件名は固定（env を増やさない）。差出人は contact-form と同じ keiba-intelligence.jp のアドレス
 *   （ASE は送信元ドメインの DKIM が keiba-intelligence.jp で pass したものだけ受け取る）。
 * - 🔴 お客様の流れを止めない: 例外は投げない・約 3 秒で打ち切る・失敗のログは短い非 PII の 1 行だけ
 *   （アドレス・本文・API の応答本文は出さない）。
 */

export const ASE_INQUIRY_ADDRESS = 'inquiry@reply.ai-membership-cloud.com';
export const ASE_BUSINESS_ID = 'keiba-intelligence';
export const ASE_INQUIRY_SUBJECT = `[ASE-INQUIRY] ${ASE_BUSINESS_ID}`;
export const ASE_TIMEOUT_MS = 3000;

/** SendGrid v3 mail/send の本文（純関数・テスト用に分ける） */
export function buildAseInquiryMail({ fromEmail, email, name, topic, message, form, at = new Date() }) {
  const body = JSON.stringify({
    v: 1,
    business: ASE_BUSINESS_ID,
    email,
    name,
    topic,
    message,
    form: form === 'chat' ? 'chat' : 'contact',
    at: at.toISOString(),
  });
  return {
    personalizations: [{ to: [{ email: ASE_INQUIRY_ADDRESS }], subject: ASE_INQUIRY_SUBJECT }],
    from: { email: fromEmail, name: 'KEIBA Intelligence' },
    content: [{ type: 'text/plain', value: body }],
    tracking_settings: { click_tracking: { enable: false }, open_tracking: { enable: false } },
  };
}

/**
 * 控えを送る。成否を true / false で返し、例外は投げない。
 * @param {{ apiKey: string, fromEmail: string, email: string, name: string, topic: string, message: string, form: string, fetchImpl?: typeof fetch, timeoutMs?: number }} p
 */
export async function sendAseInquiryCopy({ apiKey, fetchImpl = globalThis.fetch, timeoutMs = ASE_TIMEOUT_MS, ...fields }) {
  // AbortSignal.timeout はタイマーがイベントループを保たない（Node 20）ため、打ち切りは setTimeout で行う
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), timeoutMs);
  try {
    const res = await fetchImpl('https://api.sendgrid.com/v3/mail/send', {
      method: 'POST',
      headers: { Authorization: `Bearer ${apiKey}`, 'Content-Type': 'application/json' },
      body: JSON.stringify(buildAseInquiryMail(fields)),
      signal: ac.signal,
    });
    if (!res.ok) {
      console.warn('ASE inquiry copy failed: status', res.status);
      return false;
    }
    return true;
  } catch (e) {
    console.warn('ASE inquiry copy failed:', e?.name === 'TimeoutError' || e?.name === 'AbortError' ? 'timeout' : 'error');
    return false;
  } finally {
    clearTimeout(timer);
  }
}
