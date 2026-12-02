/**
 * membershipView.js — 会員クラブの表示ビュー（マイページ / 料金ページ用）
 *
 * 正本: docs/MEMBERSHIP_REWARDS.md §4 / §5
 *
 * 🔴 **確定値は `docs/MEMBERSHIP_REWARDS.md` §7.1**（100 pt/月・0/3/12/24 か月・
 *    600/1,200 pt・¥796 上限・記念品 12/24 か月・解約後 90 日で失効）。
 *
 * 🔴 **会員ごとのデータ（継続月数・残高・契約価格）はまだ保存先が無い**
 *    （`docs/MEMBERSHIP_DATA_MIGRATION.md`）。読めない項目は `pending` として返し、
 *    ページ側が「準備中」と描く。**0 pt / Bronze / ¥3,980 を推測で当てない。**
 *
 * 🔴 **ランクを認可に使わない。** ここは表示専用であり、`showMarks` / `showBetting` を作らない。
 */

import { TIER, tierAtLeast } from '../auth/tiers.js';
import { RANK_ORDER, RANK_LABEL, resolveRank, readRankThresholds } from './ranks.js';
import {
  summarizeRewards, readAccrualConfig, resolveTenureMonths,
  MONTHLY_POINTS, GRACE_DAYS,
} from './rewards.js';
import {
  createCatalog, exchangeView, milestoneItems, milestoneChoiceGroups, redeemableChoiceGroups,
  isCatalogPublished,
  isMilestoneMonth, MILESTONE_MONTHS, REDEMPTION_TIERS,
} from './catalog.js';
import { resolvePriceLock } from './priceLock.js';
import { periodMonthsFromContractPriceId } from './bankTransfer.js';

/** 制度の名称。UI はここから引く（表記ゆれと禁止語の混入を防ぐ）。 */
export const MEMBERSHIP_COPY = Object.freeze({
  clubName: 'KI 会員クラブ',
  rewardName: 'KIリワード',
  balanceLabel: 'KIリワード残高',
  monthLabel: '今月の積み上げ',
  nextGiftLabel: '次のプレゼントまで',
  rankLabel: '会員ランク',
  monthsLabel: '継続月数',
  priceLockLabel: '継続価格ロック',
  contractPriceLabel: '現在の契約価格',
  historyLabel: '獲得と利用の履歴',
  /** 🔴 未確定を出すときの唯一の表現 */
  pending: '準備中',
  /**
   * 🔴 **無料会員（制度が未開始）のときの表現。**「準備中」と混同しない。
   *    「準備中」＝ こちらがデータを出せていない。
   *    「未開始」＝ 会員がまだプレミアムではないので、制度が始まっていない。
   *    前者はこちらの不具合に見えるが、後者は正常な状態である。
   */
  notStarted: 'プレミアム加入後に開始',
  /** 該当しない項目（無料会員の契約価格・価格ロックなど）。 */
  notApplicable: '—',
});

/**
 * 表示ステータス。
 *
 * 🔴 `pending` と `not_started` を**同じ扱いにしない**（2026-09-12）。
 *    無料会員に「準備中」を出していたため、こちらのデータ不備のように見えていた。
 */
export const MEMBERSHIP_STATUS = Object.freeze({
  READY: 'ready',
  /** データを読めない / 未確定（🔴 プレミアム会員にだけ出す） */
  PENDING: 'pending',
  /** まだプレミアムではないので制度が始まっていない（正常な状態） */
  NOT_STARTED: 'not_started',
});

/**
 * ランクの並び（UI が「Bronze → Silver → Gold → Platinum」を描くため）。
 * 昇格月数は確定値（§7.1）なので UI に出してよい。
 */
export const RANK_LADDER = Object.freeze(RANK_ORDER.map((r) => Object.freeze({
  rank: r,
  label: RANK_LABEL[r],
  months: readRankThresholds(null)[r],
})));

/** UI が参照してよい確定値（画面に出す数値をここに集約する）。 */
export const CONFIRMED = Object.freeze({
  monthlyPoints: MONTHLY_POINTS,
  redemptionCostPoints: Object.freeze(REDEMPTION_TIERS.map((t) => t.costPoints)),
  milestoneMonths: MILESTONE_MONTHS,
  graceDays: GRACE_DAYS,
});

/**
 * 継続月数（後方互換のための薄いラッパ）。
 * 実体は `rewards.js` の `elapsedMonthsSince`（起点＝**支払い成功日**・TBD-9）。
 */
export { elapsedMonthsSince as continuationMonths } from './rewards.js';

/**
 * 景品カタログの一覧を組み立てる（**表示専用の純関数**）。
 *
 * 🔴 交換の判定には使わない。`exchangeView` の結果を書き換えることもしない。
 * 🔴 ポイント不足の品も**カタログとして見せる**が、`affordable: false` を付けて
 *    「申し込める」と誤認させない。
 */
function buildCatalogView({ catalog, balancePoints, months, rank }) {
  const known = Number.isInteger(balancePoints);
  const monthsKnown = Number.isInteger(months);

  const redeemable = redeemableChoiceGroups(catalog, { rank }).map((g) => Object.freeze({
    costPoints: g.costPoints,
    choices: g.choices,
    /** 🔴 残高が不明なら false。「交換できます」と言い切らない */
    affordable: known && balancePoints >= g.costPoints,
    /** 🔴 ポイント。円ではない。残高が不明なら null（推測して出さない） */
    remainingPoints: known && balancePoints < g.costPoints ? g.costPoints - balancePoints : null,
  }));

  const milestones = milestoneChoiceGroups(catalog).map((g) => Object.freeze({
    milestoneMonths: g.milestoneMonths,
    choices: g.choices,
    /** 🔴 継続月数が不明なら false（Bronze へ倒さないのと同じ考え方） */
    reached: monthsKnown && months >= g.milestoneMonths,
    monthsToGo: monthsKnown && months < g.milestoneMonths ? g.milestoneMonths - months : null,
  }));

  return Object.freeze({
    published: isCatalogPublished(catalog),
    redeemable: Object.freeze(redeemable),
    milestones: Object.freeze(milestones),
  });
}

/**
 * マイページ用のビューを組み立てる。
 *
 * @param {object} o
 * @param {object} o.entitlement    `entitlementFromAstro` の戻り
 * @param {object|null} o.profile   store から読んだ会員プロフィール（未取得なら null）
 * @param {Array|null} o.ledger     store から読んだリワード台帳（未取得なら null）
 * @param {object} o.config         設定源（env 相当）
 * @param {object} o.catalogSource  景品カタログの生 JSON
 * @param {number|null} o.currentListPriceYen 現在の新規価格（表示用）
 * @param {number} o.nowMs
 */
export function buildMembershipView({
  entitlement,
  profile = null,
  ledger = null,
  config = {},
  catalogSource = null,
  currentListPriceYen = null,
  nowMs = Date.now(),
  /** KIポイント（§0・2026-12-02〜）の残高。整数なら残高・交換の判定はこちらを使う */
  pointsBalance = null,
} = {}) {
  // 解約日。契約中なら null（`rewards.js` が 90 日の失効判定に使う）
  const cancelledAtIso = profile?.cancelledAtIso || null;
  const tier = entitlement?.tier || TIER.GUEST;
  const isPaid = tierAtLeast(tier, TIER.LIGHT);

  const thresholds = readRankThresholds(config);
  const accrual = readAccrualConfig(config);
  const catalog = createCatalog(catalogSource);

  // 継続月数は「支払いが成功した期間」から数える（TBD-9 / TBD-10・§7.6 / §7.7）
  const tenure = resolveTenureMonths({
    entries: ledger,
    ledgerKnown: Array.isArray(ledger),
    startedAtIso: profile?.membershipStartedAtIso || null,
    nowMs,
  });
  const months = tenure.months;
  const rank = resolveRank(months, thresholds);

  const legacyRewards = summarizeRewards({
    entries: ledger,
    accrual,
    ledgerKnown: Array.isArray(ledger),
    cancelledAtIso,
    nowMs,
  });
  // KIポイント（§0）: 無料会員も貯まる。残高は新しい台帳（期限は付与ごと・解約で失効しない）
  const pointsKnown = Number.isInteger(pointsBalance);
  const rewards = pointsKnown
    ? { ...legacyRewards, status: 'ready', reason: null, balancePoints: pointsBalance, monthAccrualPoints: null,
      pointsStatus: { status: 'active', expiresAtMs: null, daysLeft: null } }
    : legacyRewards;

  const exchange = exchangeView({
    catalog,
    balancePoints: rewards.balancePoints,
    rank: rank.rank,
    months,
  });

  const priceLock = resolvePriceLock({
    isPaid,
    contract: profile?.contractPrice || null,
    currentListPriceYen,
  });

  /**
   * 🔴 **「制度が未開始」か「データが未確定」かを分ける**（2026-09-12）。
   *
   * 無料会員は「こちらがデータを出せていない」のではなく、
   * **プレミアムを始めていないので制度が動いていない**だけ。
   * ここを `pending`（準備中）にすると、正常な状態が不具合のように見える。
   *
   * 🔴 ただし **解約済みの会員を巻き込まない**。解約すると tier は無料に戻るが、
   *    ポイントは 90 日間は生きており（§7.1）、残高・猶予の案内を出し続ける必要がある。
   *    そこで「会員だった痕跡が 1 つも無い」ときだけ未開始とする。
   *
   * 🔴 これは**表示の分類だけ**。ポイント計算・ランク判定・認可には一切関与しない。
   */
  const hasMembershipHistory = Boolean(
    profile?.membershipStartedAtIso
    || profile?.contractPrice
    || profile?.cancelledAtIso
    || (Array.isArray(ledger) && ledger.length > 0),
  );
  const notStarted = !isPaid && !hasMembershipHistory;
  /** ポイント・プレゼントの表示を止めるか（KIポイントの残高が読めていれば無料会員も出す） */
  const pointsHidden = notStarted && !pointsKnown;
  const statusOfPoints = (computed) => (pointsHidden ? MEMBERSHIP_STATUS.NOT_STARTED : computed);

  /** 未開始なら `not_started`、それ以外は算出どおりの status を返す。 */
  const statusOf = (computed) => (notStarted ? MEMBERSHIP_STATUS.NOT_STARTED : computed);

  return Object.freeze({
    /** 有料契約中か（会員クラブの主対象）。ランクは認可に使わない */
    isPaid,
    tier,
    tierLabel: entitlement?.tierLabel || null,

    /**
     * 🔴 **まだプレミアムではないので制度が始まっていない**（無料会員かつ会員履歴なし）。
     *    画面はこのとき「準備中」ではなく「未開始」を出し、進捗は出さない。
     */
    notStarted,

    months: Object.freeze({
      status: statusOf(tenure.status),
      value: notStarted ? null : tenure.months,
      /** 'ledger'（支払い済み期間の累計）/ 'legacy'（起点からの経過）/ null */
      source: notStarted ? null : tenure.source,
    }),

    rank: Object.freeze({
      status: statusOf(rank.configured && rank.monthsKnown ? 'ready' : 'pending'),
      rank: notStarted ? null : rank.rank,
      label: notStarted ? null : rank.rankLabel,
      /** 🔴 未開始なら「次のランク」を出さない（進捗を描かせない） */
      nextRank: notStarted ? null : rank.nextRank,
      nextLabel: notStarted ? null : rank.nextRankLabel,
      monthsToNext: notStarted ? null : rank.monthsToNext,
      progressRatio: notStarted ? null : rank.progressRatio,
      /** ランクの並びは制度の説明なので未開始でも出してよい */
      ladder: RANK_LADDER,
    }),

    rewards: Object.freeze({
      status: statusOfPoints(rewards.status),
      reason: rewards.reason,
      /** 🔴 ポイント。円ではない。未開始なら数値を出さない（0 pt と言い切らない） */
      balancePoints: pointsHidden ? null : rewards.balancePoints,
      monthAccrualPoints: pointsHidden ? null : rewards.monthAccrualPoints,
      /** active / grace / expired（解約後 90 日） */
      pointsStatus: rewards.pointsStatus?.status || null,
      expiresAtMs: rewards.pointsStatus?.expiresAtMs || null,
      daysLeft: rewards.pointsStatus?.daysLeft ?? null,
    }),

    gifts: Object.freeze({
      status: statusOfPoints(exchange.status),
      available: pointsHidden ? [] : exchange.available,
      /**
       * 交換ラインごとの選択候補 `[{ costPoints, choices }]`。
       * 🔴 同じラインの候補は **会員がどちらかを選ぶ**もの。画面で 1 つに絞らない。
       */
      availableChoices: pointsHidden ? [] : exchange.availableChoices,
      /** 🔴 未開始なら「次のプレゼントまであと◯pt」を出さない */
      next: pointsHidden ? null : exchange.next,
      /** 🔴 記念品の月は通常交換を出さない（保守ライン S-2） */
      blockedByMilestone: !!exchange.blockedByMilestone,
      isMilestoneMonth: isMilestoneMonth(months),
      /** 継続記念品（M-6）。カタログ未公開なら空 */
      milestones: milestoneItems(catalog),
      /** 節目ごとの記念品の選択候補 `[{ milestoneMonths, choices }]` */
      milestoneChoices: milestoneChoiceGroups(catalog),
      catalogPublished: isCatalogPublished(catalog),
    }),

    /**
     * 景品カタログの一覧表示用（**表示専用**）。
     *
     * 🔴 交換の可否を決めるのは `gifts`（`exchangeView`）側であって、ここではない。
     *    ここは「どんな景品があるか」を会員が**事前に見る**ためのもの。
     * 🔴 `draft` のカタログは空。未公開の品目を出さない。
     * 🔴 残高・継続月数が不明なら `affordable` / `reached` は **false** にし、
     *    「あと◯pt」も出さない（推測しない）。
     */
    catalog: buildCatalogView({ catalog, balancePoints: rewards.balancePoints, months, rank: rank.rank }),

    priceLock: Object.freeze({
      status: priceLock.status,
      contractPriceYen: priceLock.contractPriceYen,
      contractStartedAtIso: priceLock.contractStartedAtIso,
      /**
       * 請求期間（月数）。🔴 **確定できないときは null**。
       *    null のとき画面は「/ 月」などの期間を出してはいけない
       *    （Stripe の契約は期間を保存していないため確定できない）。
       */
      periodMonths: periodMonthsFromContractPriceId(profile?.contractPrice?.priceId),
      cheaperThanCurrent: priceLock.cheaperThanCurrent,
    }),

    history: Object.freeze({
      status: statusOf(rewards.status),
      items: notStarted ? [] : rewards.redemptions,
    }),
  });
}

/**
 * `/pricing` の柱2 に出す訴求。
 *
 * 🔴 **出してよい数値は §7.1 の確定値だけ**（100 pt/月・0/3/12/24 か月・
 *    600/1,200 pt・記念品 12/24 か月・解約後 90 日）。
 * 🔴 **景品の品目は書かない**（未確定・カタログはデータ駆動）。
 */
export const PRICING_BENEFITS = Object.freeze([
  Object.freeze({
    id: 'reward',
    title: 'KIリワードは毎日サイトを開くだけで貯まる',
    body: '朝・昼・夜にそれぞれ10pt、3つそろえば10pt。7日続ければ100pt、30日続ければ500pt。プレミアム会員は毎月1,000ptが加わります。',
  }),
  Object.freeze({
    id: 'owner',
    title: '1pt＝1円で KEIBA OWNER の割引に',
    body: 'KIリワードは、あなたの競馬予想サイトを持ち、会員・売上まで AI と自動で運営する「KEIBA OWNER」の買い切り代金の割引に、1pt＝1円で使えます。朝・昼・夜を毎日そろえ、プレミアムの毎月1,000ptと合わせると、1年で37,800円引きになります。',
  }),
  Object.freeze({
    id: 'rank',
    title: 'Bronze → Silver → Gold → Platinum',
    body: '続けた月数に応じて会員ランクが上がります（3か月・12か月・24か月）。ランクで変わるのは選べるプレゼントなどの待遇だけで、予想の内容・買い目・情報の質に差はありません。',
  }),
  Object.freeze({
    id: 'gift',
    title: '選べるプレゼント',
    body: '600ptと1,200ptの2段階でご用意します。条件を満たすと、複数の候補からお好きなものを選んで受け取れます。抽選はありません。',
  }),
  Object.freeze({
    id: 'milestone',
    title: '長期継続の記念品',
    body: '12か月・24か月の節目には、通常の交換とは別に記念の品をお贈りします。',
  }),
  Object.freeze({
    id: 'pricelock',
    title: '継続価格ロック',
    body: 'ご契約中は、加入されたときの価格のまま続けられます。新規の価格が変わっても、契約中の会員さまの金額は上がりません。解約後90日以内に再開された場合は、以前の価格が戻ります。',
  }),
]);
