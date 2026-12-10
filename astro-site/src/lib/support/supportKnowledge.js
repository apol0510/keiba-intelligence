/**
 * supportKnowledge.js — チャット（AIChat）とお問い合わせページ（/contact）が使う、サポートの知識の正本。
 *
 * 背景（MK 2026-12-02「KI のお問い合わせ、チャットを充実させてください」）:
 *   - チャットの AI は料金・支払方法を文章で固定して持っていたため、廃止済みのプラン（買い切り・ライト・月払い南関 等）と
 *     PayPay 銀行振込を案内していた。AI の API が使えないと、どの質問にもエラーしか返さなかった。
 *   - お問い合わせページはフォームとよくある質問 3 件だけで、ログイン・お支払い・退会の答えが無かった。
 *
 * 方針:
 *   - 金額・特典は表示の正本（plans.js・membershipView.js）から引く。ここに金額を直接書かない。
 *   - よくある質問は AI を通さずにこのモジュールが即答する（AI が止まってもチャットは答える）。
 *     AI には、ここから作った事実（factsForPrompt）だけを渡す。
 *   - 🔒 実績（的中率・回収率）の数値はここに持たない。数値は保護仕様の表示（BaseLayout・gemini-chat.js の固定行）が正本。
 *     実績の質問には実績ページへの案内だけを返す。
 *   - 🛑 買い目・印の中身はチャットで答えない（予想ページへ案内する）。
 */
import { PLANS, MONTHLY_PRICE_YEN, MONTHLY_LIST_PRICE_YEN, BANK_YEARLY_PRICE_YEN } from '../billing/plans.js';
import { PRICING_BENEFITS, MEMBERSHIP_COPY } from '../membership/membershipView.js';

const yen = (n) => `¥${Number(n).toLocaleString('ja-JP')}`;
const premium = PLANS.find((p) => p.id === 'premium') ?? PLANS[0];
const benefit = (id) => PRICING_BENEFITS.find((b) => b.id === id)?.body ?? '';

/** チャット・お問い合わせページで使うリンク（すべてサイト内のパス）。 */
export const LINKS = Object.freeze({
  nankanFree: Object.freeze({ text: '南関の無料予想を見る', href: '/free-prediction/nankan' }),
  jraFree: Object.freeze({ text: '中央の無料予想を見る', href: '/free-prediction/jra' }),
  nankanPro: Object.freeze({ text: '南関のPRO予想', href: '/prediction/nankan' }),
  jraPro: Object.freeze({ text: '中央のPRO予想', href: '/prediction/jra' }),
  pricing: Object.freeze({ text: '料金プランを見る', href: '/pricing' }),
  apply: Object.freeze({ text: '銀行振込（年払い）で申し込む', href: '/apply' }),
  register: Object.freeze({ text: '無料会員に登録', href: '/register' }),
  login: Object.freeze({ text: 'ログインページへ', href: '/login' }),
  mypage: Object.freeze({ text: 'マイページを開く', href: '/mypage' }),
  archiveNankan: Object.freeze({ text: '南関の実績を見る', href: '/archive/nankan/' }),
  archiveJra: Object.freeze({ text: '中央の実績を見る', href: '/archive/jra/' }),
  faq: Object.freeze({ text: 'よくある質問', href: '/faq' }),
  tokushoho: Object.freeze({ text: '特定商取引法に基づく表記', href: '/tokushoho' }),
  contact: Object.freeze({ text: 'お問い合わせページ', href: '/contact' }),
});

/**
 * 質問の種類。keywords のどれかが質問に含まれると、その答えを AI を通さずに返す。
 *   label     … ボタン・見出しに出す短い名前
 *   question  … ボタンを押したときに送る文
 *   answer    … 答え（プレーンテキスト・改行は段落）
 *   links     … 答えの下に出すボタン
 *   category  … 担当者へ送るときのお問い合わせ種別（contact.astro の選択肢と同じ文字列）
 *   weight    … 手続きの質問（退会・ログイン・支払い・振込・返金）は 2。話題が混ざった質問で手続きの答えを優先する
 */
export const INTENTS = Object.freeze([
  {
    id: 'today',
    label: '今日の予想',
    question: '今日の予想はどこで見られますか？',
    keywords: ['今日', '本日', '明日', '今週', '予想', 'おすすめ', 'オススメ', '買い目', 'レース', '開催'],
    answer: [
      '今日の予想は、南関・中央とも予想ページで公開しています。',
      '全レースの馬柱・過去走・AI短評・展開予想は、登録なしでそのままご覧いただけます。印（◎○▲△）は無料会員登録で、AI指数の数値・AI結論・馬単の買い目はプレミアムでご覧いただけます。',
    ],
    links: [LINKS.nankanFree, LINKS.jraFree],
    category: 'サービスについて',
  },
  {
    id: 'pricing',
    label: '料金プラン',
    question: '料金プランを教えてください',
    keywords: ['料金', '値段', '価格', 'いくら', '月額', 'プラン', '有料', 'プレミアム', '費用', '円'],
    answer: [
      `プレミアムは月額${yen(MONTHLY_PRICE_YEN)}です（通常${yen(MONTHLY_LIST_PRICE_YEN)}のところ、いまは割引価格でお申し込みいただけます）。`,
      `${premium.features.join('、')}がすべてご覧いただけます。`,
      `クレジットカードでお申し込みいただけます。銀行振込をご希望の方には、年払い${yen(BANK_YEARLY_PRICE_YEN)}（内容は月額プレミアムと同じ）もご用意しています。`,
    ],
    links: [LINKS.pricing, LINKS.apply],
    category: '料金・プランについて',
  },
  {
    id: 'free',
    label: '無料でできること',
    question: '無料でどこまで見られますか？',
    keywords: ['無料', 'タダ', 'ただで', '登録なし', '会員の違い', '違い'],
    answer: [
      '登録なしで、全レースの馬柱・過去走・AI短評・AIレース展望・展開予想・特徴量6指標をご覧いただけます。',
      '無料会員に登録すると、印（◎○▲△）も見られるようになります。',
      'プレミアムでは、AI指数の数値・AI結論（推奨理由の解説）・南関東4場と中央競馬の馬単の買い目をご覧いただけます。',
    ],
    links: [LINKS.register, LINKS.nankanFree],
    category: 'サービスについて',
  },
  {
    id: 'signup',
    label: '申し込み方法',
    question: 'プレミアムの申し込み方法を教えてください',
    keywords: ['申し込', '申込', '購入', '入会', '加入', '始め', 'はじめ', '登録方法', '登録する', '会員登録', 'どうやって登録'],
    answer: [
      '料金ページの「このプランを申し込む」から、①メールアドレスの確認 → ②お支払い → ③すぐに利用開始、の3ステップです。',
      '確認メールのリンクを開くと、そのままお支払い画面へ進みます。確認メールだけでは課金されません。',
      '無料会員の登録は、登録ページからメールアドレスだけで行えます。',
    ],
    links: [LINKS.pricing, LINKS.register],
    category: '料金・プランについて',
  },
  {
    id: 'bank',
    weight: 2,
    label: '銀行振込',
    question: '銀行振込で申し込めますか？',
    keywords: ['振込', '振り込', '銀行', '年払い', '年額'],
    answer: [
      `はい。銀行振込は年払い${yen(BANK_YEARLY_PRICE_YEN)}でお申し込みいただけます。内容は月額プレミアムと同じ（南関東＋中央、全レースの馬単買い目）です。`,
      'お申し込み後、振込先をメールでご案内します。',
    ],
    links: [LINKS.apply, LINKS.pricing],
    category: '料金・プランについて',
  },
  {
    id: 'payment',
    weight: 2,
    label: 'お支払い方法',
    question: '支払い方法は何がありますか？',
    keywords: ['支払', '支払い', 'お支払', 'カード', 'クレジット', '決済', '請求', '領収'],
    answer: [
      `月額プレミアム（${yen(MONTHLY_PRICE_YEN)}）はクレジットカードでお支払いいただけます。お申し込みの流れの中で、そのままカード情報を入力できます。`,
      `カードをお使いにならない場合は、銀行振込の年払い（${yen(BANK_YEARLY_PRICE_YEN)}）をお選びいただけます。`,
      'お支払い状況の確認やカードの変更は、マイページから行えます。',
    ],
    links: [LINKS.pricing, LINKS.mypage],
    category: 'お支払い・退会について',
  },
  {
    id: 'cancel',
    weight: 2,
    label: '退会・解約',
    question: '退会（解約）の方法を教えてください',
    keywords: ['解約', '退会', 'やめ', '辞め', '止め', '停止', 'キャンセル', '更新しない'],
    answer: [
      '退会はマイページからいつでも行えます。',
      '退会後も無料会員として、印までは引き続きご覧いただけます。',
      `${MEMBERSHIP_COPY.balanceLabel}とご契約価格は、退会後90日以内に再度お申し込みいただくとそのまま戻ります。`,
    ],
    links: [LINKS.mypage],
    category: 'お支払い・退会について',
  },
  {
    id: 'login',
    weight: 2,
    label: 'ログインできない',
    question: 'ログインの方法を教えてください',
    keywords: ['ログイン', 'ログアウト', '入れない', 'パスワード', 'マイページ', 'アカウント', 'サインイン'],
    answer: [
      'パスワードは不要です。ログインページでご登録のメールアドレスを入力すると、ログインリンクをメールでお送りします。リンクを開くとそのままログインできます。',
      'メールが見当たらない場合は、迷惑メールフォルダもご確認ください。ご登録とは別のメールアドレスを入力していないかも、あわせてご確認ください。',
    ],
    links: [LINKS.login],
    category: 'アカウントについて',
  },
  {
    id: 'mail',
    label: 'メールが届かない',
    question: 'メールが届きません',
    keywords: ['メール', '届かない', '届きません', '来ない', '迷惑', 'メルマガ', '配信'],
    answer: [
      '迷惑メールフォルダ・プロモーションタブをご確認ください。keiba-intelligence.jp からのメールを受信できるよう設定いただくと確実です。',
      'それでも届かない場合は、このチャットから担当者へお送りいただければ、内容を確認してご連絡します。',
    ],
    links: [LINKS.login],
    category: 'アカウントについて',
  },
  {
    id: 'reward',
    label: 'KIリワード',
    question: 'KIリワードや会員ランクについて教えてください',
    keywords: ['リワード', 'ポイント', 'pt', 'KEIBA OWNER', 'オーナー', 'ランク', 'プレゼント', '特典', '記念品', '景品', '交換', 'ブロンズ', 'シルバー', 'ゴールド', 'プラチナ', 'bronze', 'silver', 'gold', 'platinum'],
    answer: [benefit('reward'), benefit('owner'), benefit('rank')].filter(Boolean),
    links: [LINKS.pricing, LINKS.mypage],
    category: 'サービスについて',
  },
  {
    id: 'pricelock',
    label: '継続価格ロック',
    question: '途中で値上がりしますか？',
    keywords: ['値上', '価格ロック', '価格が変', '料金が変', '上がる'],
    answer: [benefit('pricelock')].filter(Boolean),
    links: [LINKS.pricing],
    category: '料金・プランについて',
  },
  {
    id: 'howto',
    label: '予想の見方',
    question: '印やAI指数の見方を教えてください',
    keywords: ['見方', '読み方', '印', '◎', '○', '▲', '△', 'ai指数', '指数', 'ai結論', '短評', '展開', '特徴量', 'どうやって予想', '仕組み', 'ロジック'],
    answer: [
      'AIが過去のレースデータから各馬を評価し、印（◎本命・○対抗・▲単穴・△連下）とAI指数を付けています。AI短評と展開予想では、1頭ごとの評価とレースの流れを文章で解説しています。',
      'AI結論では、推奨の理由をレースごとに解説しています。',
    ],
    links: [LINKS.nankanFree, LINKS.jraFree],
    category: 'サービスについて',
  },
  {
    id: 'venues',
    label: '対象の競馬場',
    question: 'どの競馬場が対象ですか？',
    keywords: ['競馬場', '対象', '大井', '川崎', '船橋', '浦和', '南関', '中央', 'jra', '地方'],
    answer: [
      '南関東4場（大井・川崎・船橋・浦和）と、中央競馬（JRA）全10場（東京・中山・京都・阪神・小倉・新潟・中京・福島・札幌・函館）の全レースが対象です。',
      'プレミアムでは、南関・中央の両方の買い目をご覧いただけます。',
    ],
    links: [LINKS.nankanFree, LINKS.jraFree],
    category: 'サービスについて',
  },
  {
    id: 'record',
    label: '実績',
    question: 'これまでの実績はどこで見られますか？',
    keywords: ['的中', '実績', '回収', '成績', '当た'],
    answer: [
      '南関・中央とも、全レースの結果と的中を実績ページで公開しています。月ごと・開催日ごとにご覧いただけます。',
    ],
    links: [LINKS.archiveNankan, LINKS.archiveJra],
    category: 'サービスについて',
  },
  {
    id: 'refund',
    weight: 2,
    label: '返金',
    question: '返金はできますか？',
    keywords: ['返金', '返品', '払い戻し', '払戻し'],
    answer: ['デジタルコンテンツの性質上、入金後の返品・返金には対応しておりません。詳しくは特定商取引法に基づく表記をご覧ください。'],
    links: [LINKS.tokushoho],
    category: '料金・プランについて',
  },
  {
    id: 'human',
    label: '担当者に相談',
    question: '担当者に相談したいです',
    keywords: ['担当', '人と話', '問い合わせ', '問合せ', '相談', '連絡', '不具合', 'エラー', 'バグ', '表示されない', '見られない', '見れない'],
    answer: [
      'このチャットから、そのまま担当者へお送りいただけます。下の「担当者に送る」から、メールアドレスとご用件をお送りください。内容を確認して、メールでご連絡します。',
    ],
    links: [LINKS.contact],
    category: 'その他',
    handoff: true,
  },
].map((x) => Object.freeze({ ...x, keywords: Object.freeze(x.keywords), answer: Object.freeze(x.answer), links: Object.freeze(x.links) })));

/** チャットを開いたときに並べる質問（この順で出す）。 */
export const QUICK_INTENTS = Object.freeze(['today', 'pricing', 'free', 'login', 'cancel', 'human']);

/** お問い合わせページの「すぐに解決できるご案内」に出す質問（この順で出す）。 */
export const CONTACT_SELF_HELP = Object.freeze(['login', 'mail', 'payment', 'cancel', 'today', 'bank']);

export function intentById(id) {
  return INTENTS.find((x) => x.id === id) ?? null;
}

const norm = (s) => String(s ?? '').normalize('NFKC').toLowerCase();

/**
 * 質問 → 答える種類。当たったキーワードの長さ（最大 4）の合計 × weight が一番大きい種類を返す
 * （同点は INTENTS の並び順）。当たりが無ければ null。
 */
export function matchIntent(text) {
  const q = norm(text);
  if (!q.trim()) return null;
  let best = null;
  let bestScore = 0;
  for (const intent of INTENTS) {
    let score = 0;
    for (const k of intent.keywords) if (q.includes(norm(k))) score += Math.min(norm(k).length, 4);
    score *= intent.weight ?? 1;
    if (score > bestScore) { best = intent; bestScore = score; }
  }
  return best;
}

/** チャットの返答の形（サーバー・テスト・画面で共通）。 */
export function replyFor(intent) {
  return {
    intent: intent.id,
    message: intent.answer.join('\n'),
    links: intent.links.map((l) => ({ text: l.text, href: l.href })),
    category: intent.category,
    handoff: Boolean(intent.handoff),
    suggestions: suggestionsAfter(intent.id),
  };
}

/** 答えのあとに出す「次によく聞かれる質問」（2〜3 件）。 */
const NEXT = Object.freeze({
  today: ['free', 'pricing', 'howto'],
  pricing: ['signup', 'bank', 'cancel'],
  free: ['today', 'pricing', 'signup'],
  signup: ['payment', 'login', 'reward'],
  bank: ['pricing', 'signup'],
  payment: ['bank', 'cancel', 'signup'],
  cancel: ['reward', 'pricelock', 'human'],
  login: ['mail', 'human'],
  mail: ['login', 'human'],
  reward: ['pricelock', 'pricing'],
  pricelock: ['reward', 'cancel'],
  howto: ['today', 'pricing'],
  venues: ['today', 'pricing'],
  record: ['today', 'pricing'],
  refund: ['cancel', 'human'],
  human: ['login', 'payment'],
});
export function suggestionsAfter(id) {
  return (NEXT[id] ?? QUICK_INTENTS.slice(0, 3)).map(intentById).filter(Boolean).map((x) => ({ label: x.label, question: x.question }));
}

/** どの種類にも当たらず、AI も使えないときの返答（質問の候補と担当者への案内）。 */
export function fallbackReply() {
  return {
    intent: 'fallback',
    message: [
      'ご質問ありがとうございます。よくいただくご質問から、近いものをお選びください。',
      '解決しない場合は、下の「担当者に送る」からそのままお送りいただければ、内容を確認してメールでご連絡します。',
    ].join('\n'),
    links: [],
    category: 'その他',
    handoff: true,
    suggestions: QUICK_INTENTS.map(intentById).filter(Boolean).map((x) => ({ label: x.label, question: x.question })),
  };
}

/** AI へ渡す事実（金額・特典・手順）。🔒 実績の数値は含めない（gemini-chat.js の固定行が正本）。 */
export function factsForPrompt() {
  const pick = (id) => intentById(id).answer.join(' ');
  return [
    '【料金プラン（現在販売しているのはこれだけ）】',
    `- プレミアム: 月額${yen(MONTHLY_PRICE_YEN)}（通常${yen(MONTHLY_LIST_PRICE_YEN)}・割引中）。クレジットカード払い。内容: ${premium.features.join('、')}`,
    `- 年払い（銀行振込）: ${yen(BANK_YEARLY_PRICE_YEN)}。内容は月額プレミアムと同じ。申し込みは /apply、振込先はメールで案内`,
    '- 無料会員: ¥0（メールアドレスで登録）',
    '- 上記以外のプラン（買い切り・ライト・会場別の月払いなど）は販売していない。聞かれたら上のプランを案内する',
    '',
    '【見られる範囲】',
    `- ${pick('free')}`,
    '',
    '【申し込み・支払い・退会・ログイン】',
    `- 申し込み: ${pick('signup')}`,
    `- 支払い: ${pick('payment')}`,
    `- 退会: ${pick('cancel')}`,
    `- ログイン: ${pick('login')}`,
    `- メールが届かない: ${pick('mail')}`,
    '',
    '【KIリワード・会員ランク・継続価格ロック】',
    ...['reward', 'owner', 'rank', 'pricelock'].map((id) => `- ${benefit(id)}`),
    '- KIリワードの使い道は KEIBA OWNER のご購入代金（1pt＝1円・マイページの「KEIBA OWNER で使う」から）。景品・プレゼントとの交換は 2026-12-10 に終了。聞かれたら KEIBA OWNER のご購入代金に使えることを案内する',
    '',
    '【主なページ】',
    ...Object.values(LINKS).map((l) => `- ${l.text}: ${l.href}`),
  ].join('\n');
}

/** 担当者へ送るときの本文（チャットの質問だけ・最大 10 件）。 */
export function handoffTranscript(history) {
  return (Array.isArray(history) ? history : [])
    .filter((m) => m && m.role === 'user' && typeof m.content === 'string' && m.content.trim())
    .slice(-10)
    .map((m) => `・${m.content.trim().slice(0, 500)}`)
    .join('\n');
}
