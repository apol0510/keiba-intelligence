/**
 * ASE 向けプラットフォーム売上の集計（識別子・個人情報を返さない）。
 * Stripe と Airtable の取得結果を、日別の件数・金額へ縮約する純関数を持つ。
 */

import { FIRST_SOURCE_VALUES } from './firstSource.js';

export const PLATFORM_SALES_SCHEMA = 'ase.platform-sales/v1';

const JST_OFFSET_MS = 9 * 60 * 60 * 1000;

export function monthRangeJst(month) {
  const match = /^(20\d{2})-(0[1-9]|1[0-2])$/.exec(month);
  if (!match) throw new Error('month must be YYYY-MM');
  const year = Number(match[1]);
  const monthIndex = Number(match[2]) - 1;
  const start = Date.UTC(year, monthIndex, 1) - JST_OFFSET_MS;
  const end = Date.UTC(year, monthIndex + 1, 1) - JST_OFFSET_MS;
  return { startMs: start, endMs: end, gte: Math.floor(start / 1000), lt: Math.floor(end / 1000) };
}

function dayOf(timestamp, month) {
  const date = new Date(Number(timestamp) * 1000 + JST_OFFSET_MS);
  const value = date.toISOString().slice(0, 10);
  return value.startsWith(`${month}-`) ? value : null;
}

function amount(value) {
  const n = Number(value);
  return Number.isFinite(n) ? n : 0;
}

function emptyDay(day) {
  return { day, revenue_jpy: 0, new_paid: 0, new_trials: 0, new_leads: 0, churned: 0 };
}

function daysInMonth(month) {
  const { startMs, endMs } = monthRangeJst(month);
  const out = [];
  for (let ms = startMs; ms < endMs; ms += 24 * 60 * 60 * 1000) {
    out.push(new Date(ms + JST_OFFSET_MS).toISOString().slice(0, 10));
  }
  return out;
}

function addUniqueCount(setByDay, record, timestamp, month) {
  const day = dayOf(timestamp, month);
  if (!day) return;
  if (!setByDay.has(day)) setByDay.set(day, new Set());
  const id = record.id || record.customer || record.subscription || `${timestamp}:${setByDay.get(day).size}`;
  setByDay.get(day).add(id);
}

function monthlyAmount(items) {
  let total = 0;
  for (const item of items || []) {
    const price = item?.price;
    const unit = amount(price?.unit_amount);
    const quantity = amount(item?.quantity) || 1;
    const recurring = price?.recurring;
    if (!recurring || recurring.usage_type === 'metered') continue;
    if (String(price?.currency).toLowerCase() !== 'jpy') throw new Error('non-JPY subscription found');
    const count = amount(recurring.interval_count) || 1;
    const divisor = recurring.interval === 'year' ? 12 * count
      : recurring.interval === 'week' ? (52 * count) / 12
        : recurring.interval === 'day' ? (365 * count) / 12 : count;
    total += Math.round((unit * quantity) / divisor);
  }
  return total;
}

/** 最初の流入元（metadata `ki_source` の固定の列挙値）。無い・列挙値でなければ unknown。 */
function sourceOf(record) {
  const v = record?.metadata?.ki_source;
  return FIRST_SOURCE_VALUES.includes(v) ? v : 'unknown';
}

export function summarizePlatformSales({ month, charges = [], refunds = [], subscriptions = [], leads = [] }) {
  const days = new Map(daysInMonth(month).map((day) => [day, emptyDay(day)]));
  const paidByDay = new Map();
  const trialsByDay = new Map();
  const churnedByDay = new Map();
  const bySource = () => Object.fromEntries([...FIRST_SOURCE_VALUES, 'unknown'].map((v) => [v, 0]));
  const newPaidBySource = bySource();
  const onedayBySource = bySource();

  for (const charge of charges) {
    if (charge?.status !== 'succeeded' || charge?.paid !== true) continue;
    if (String(charge.currency).toLowerCase() !== 'jpy') throw new Error('non-JPY charge found');
    const day = dayOf(charge.created, month);
    if (day) days.get(day).revenue_jpy += amount(charge.amount_captured ?? charge.amount);
    // ONE DAY（単発）は PaymentIntent の metadata が charge に写る
    if (day && charge.metadata?.ki_product === 'ki_oneday') onedayBySource[sourceOf(charge)] += 1;
  }
  for (const refund of refunds) {
    if (!['succeeded', 'pending'].includes(refund?.status)) continue;
    if (String(refund.currency).toLowerCase() !== 'jpy') throw new Error('non-JPY refund found');
    const day = dayOf(refund.created, month);
    if (day) days.get(day).revenue_jpy -= amount(refund.amount);
  }
  for (const lead of leads) {
    const timestamp = Date.parse(lead.createdTime || lead.fields?.CreatedAt || '');
    const day = Number.isFinite(timestamp) ? dayOf(timestamp / 1000, month) : null;
    if (day) days.get(day).new_leads += 1;
  }
  for (const subscription of subscriptions) {
    const id = subscription.id || subscription.customer;
    if (subscription.trial_start) addUniqueCount(trialsByDay, { id }, subscription.trial_start, month);
    if (subscription.canceled_at) addUniqueCount(churnedByDay, { id }, subscription.canceled_at, month);
    if (subscription.status === 'active' && (subscription.trial_end || subscription.start_date)) {
      const startedAt = subscription.trial_end || subscription.start_date;
      addUniqueCount(paidByDay, { id }, startedAt, month);
      if (dayOf(startedAt, month)) newPaidBySource[sourceOf(subscription)] += 1;
    }
  }
  for (const [day, set] of paidByDay) days.get(day).new_paid = set.size;
  for (const [day, set] of trialsByDay) days.get(day).new_trials = set.size;
  for (const [day, set] of churnedByDay) days.get(day).churned = set.size;

  const activeCustomerIds = new Set();
  let mrr = 0;
  for (const subscription of subscriptions) {
    if (subscription.status !== 'active') continue;
    if (subscription.customer) activeCustomerIds.add(subscription.customer);
    mrr += monthlyAmount(subscription.items?.data);
  }
  return {
    schema: PLATFORM_SALES_SCHEMA,
    month,
    currency: 'JPY',
    daily: [...days.values()],
    mrr_jpy: mrr,
    active_paid: activeCustomerIds.size,
    new_paid_by_source: newPaidBySource,
    oneday_by_source: onedayBySource,
  };
}
