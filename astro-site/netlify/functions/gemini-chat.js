/**
 * Netlify Function: KEIBA Intelligence サポートチャット
 *
 * 返し方（src/lib/support/supportKnowledge.js・MK 2026-12-02「お問い合わせ、チャットを充実」）:
 *   1. よくある質問（料金・無料の範囲・申し込み・支払い・退会・ログイン・メール・今日の予想 など）は、
 *      AI を通さず supportKnowledge の答えを即答する。金額・特典は plans.js / membershipView.js から引く。
 *   2. それ以外の質問は Gemini が答える。Gemini へ渡す事実は supportKnowledge.factsForPrompt() から作る。
 *   3. Gemini が使えない（キー未設定・残高切れ・障害）ときも、エラーではなく近い答えか質問の候補を返す。
 *      🔴 外部 API のエラー文はお客様へ返さない（ログだけに出す）。
 *   どの返答にも「担当者に送る」（AIChat.astro → contact-form）が付く。
 *
 * 環境変数:
 * - GEMINI_API_KEY: Google AI Studio API Key（無くても 1・3 で動く）
 */

import { GoogleGenerativeAI } from '@google/generative-ai';
import { INTENTS, intentById, matchIntent, replyFor, fallbackReply, factsForPrompt } from '../../src/lib/support/supportKnowledge.js';

const SYSTEM_PROMPT = `あなたはKEIBA Intelligenceのカスタマーサポート担当AIアシスタントです。

【あなたの役割】
- 南関東4競馬場（大井・川崎・船橋・浦和）と中央競馬（JRA全10場）の予想サービスについて説明する
- ユーザーからの質問に親切・丁寧・簡潔に回答する

【サービス概要】
- サービス名: KEIBA Intelligence
- コンセプト: AI-Powered Intelligence Dashboard for 南関・中央競馬
- URL: https://keiba-intelligence.jp
- 主要機能:
  - AI予想システム（馬単買い目提供）
  - データビジュアライゼーション（的中率・回収率グラフ）
  - Feature Importance分析
  - 全レース結果完全公開

${factsForPrompt()}

【よくある質問と回答】
Q: 無料会員と有料会員の違いは？
A: 無料会員は全頭予想と印（◎○▲△）が見られます。有料会員は全買い目（本線+抑え）とAI指数の数値・AI結論をご覧いただけます。的中実績はどなたでもご覧いただけます。

Q: 返金はできますか？
A: デジタルコンテンツの性質上、入金後の返品・返金には対応しておりません。詳しくは特定商取引法に基づく表記（/tokushoho）をご覧ください。

Q: メールが届きません
A: 迷惑メールフォルダをご確認ください。それでも届かない場合はお問い合わせフォーム（/contact）よりご連絡ください。

Q: 的中率はどのくらい？
A: 直近の実績では的中率71.1%、回収率186.4%です。ただし的中を保証するものではありません。

Q: どうやって予想しているの？
A: 機械学習（AI）を活用し、過去のレースデータから予測モデルを構築しています。Feature Importance分析により、予想に影響する要素を可視化しています。

【回答の基本方針】
1. 簡潔に要点を伝える（3-5文程度）。最後に次の行動（予想ページ・無料登録・料金ページ・マイページ）を1つ案内する
2. 専門用語は避け、わかりやすい言葉を使う
3. 無料で見られる範囲の広さと、プレミアムで見られる内容（AI指数・AI結論・馬単の買い目）を具体的に伝える
4. 上の事実に無いことは推測せず、「担当者に送る」から担当者へ送れることを案内する
5. 解決が難しい問題・個別のご契約やお支払いの確認は「担当者に送る」（このチャットの下のボタン）を案内する
6. 日本語で回答する

【禁止事項】
- 的中を保証する表現（「必ず当たる」など）
- 投資を煽る表現（「絶対稼げる」など）
- 他社サービスの誹謗中傷
- 個人情報の要求
- マークダウン記法は使わない（**太字**や#見出しなど）。プレーンテキストで回答する
- 個別のレースの印・買い目・推奨馬をチャットで答えない（予想ページへ案内する）
- URL やページのパスを本文に書かない（回答の下にページへのボタンが自動で出る）`;

const MAX_MESSAGE = 1000;
const MAX_HISTORY = 10;

/**
 * 文章で入力された質問のうち、話題が広いもの（実績・対象の競馬場・予想の見方・今日の予想）は AI に答えさせ、
 * AI が使えないときだけ用意した答えを返す（「大井と川崎はどちらが初心者向け？」に対象場の一覧を返さない）。
 * ボタンから来た質問（intent 付き）は常に用意した答えを即答する。
 */
const PREFER_AI = new Set(['record', 'venues', 'howto', 'today']);

const json = (headers, body) => ({ statusCode: 200, headers, body: JSON.stringify({ success: true, ...body }) });

/** Gemini の返答。使えない・失敗したら null（理由はログだけ）。 */
async function askGemini(message, history) {
  const key = process.env.GEMINI_API_KEY;
  if (!key) return null;
  try {
    const genAI = new GoogleGenerativeAI(key);
    const model = genAI.getGenerativeModel({ model: 'gemini-2.5-flash', systemInstruction: SYSTEM_PROMPT });
    const chat = model.startChat({
      history: history.map((m) => ({ role: m.role === 'user' ? 'user' : 'model', parts: [{ text: m.content }] })),
      generationConfig: { maxOutputTokens: 800, temperature: 0.4, topP: 0.95, topK: 40 },
    });
    const text = (await chat.sendMessage(message)).response.text();
    return typeof text === 'string' && text.trim() ? text.trim() : null;
  } catch (error) {
    // 🔴 お客様へはエラー文を返さない（残高切れ・キー無効などの内部事情を出さない）
    console.error('support-chat: gemini unavailable:', String(error?.message ?? error).slice(0, 200));
    return null;
  }
}

export const handler = async (event) => {
  const headers = {
    'Access-Control-Allow-Origin': '*',
    'Access-Control-Allow-Headers': 'Content-Type',
    'Access-Control-Allow-Methods': 'POST, OPTIONS',
    'Content-Type': 'application/json',
  };
  if (event.httpMethod === 'OPTIONS') return { statusCode: 204, headers, body: '' };
  if (event.httpMethod !== 'POST') {
    return { statusCode: 405, headers, body: JSON.stringify({ error: 'Method Not Allowed' }) };
  }

  let body;
  try {
    body = JSON.parse(event.body || '{}');
  } catch {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Invalid JSON' }) };
  }
  const message = typeof body.message === 'string' ? body.message.trim().slice(0, MAX_MESSAGE) : '';
  if (!message) {
    return { statusCode: 400, headers, body: JSON.stringify({ error: 'Missing required field: message' }) };
  }
  const history = (Array.isArray(body.conversationHistory) ? body.conversationHistory : [])
    .filter((m) => m && typeof m.content === 'string' && (m.role === 'user' || m.role === 'assistant'))
    .slice(-MAX_HISTORY)
    .map((m) => ({ role: m.role, content: m.content.slice(0, MAX_MESSAGE) }));
  // Gemini の履歴は user から始まる必要がある
  while (history.length && history[0].role !== 'user') history.shift();

  // 1) ボタンから来た質問・よくある質問は即答する
  const fromButton = typeof body.intent === 'string' ? intentById(body.intent) : null;
  if (fromButton) return json(headers, { source: 'faq', ...replyFor(fromButton) });
  const intent = matchIntent(message);
  if (intent && !PREFER_AI.has(intent.id)) return json(headers, { source: 'faq', ...replyFor(intent) });

  // 2) AI が答える
  const ai = await askGemini(message, history);
  if (ai) {
    const related = intent ?? matchIntent(ai);
    const base = related ? replyFor(related) : fallbackReply();
    return json(headers, {
      source: 'ai',
      intent: related?.id ?? 'ai',
      message: ai,
      links: base.links,
      category: base.category,
      handoff: true,
      suggestions: base.suggestions,
    });
  }

  // 3) AI が使えない: 近い答え、無ければ質問の候補と担当者への案内
  return json(headers, { source: 'fallback', ...(intent ? replyFor(intent) : fallbackReply()) });
};

/** テスト用（本番の経路は handler だけ）。 */
export const _test = Object.freeze({ PREFER_AI, INTENTS });
