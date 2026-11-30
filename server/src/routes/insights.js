import { Router } from 'express';
import {
  db,
  getTodayDateString,
  getCurrentMonthString,
  getSettingsMap
} from '../db.js';
import { computeNetWorthSummary } from './accounts.js';

const router = Router();

const SHORT_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function shiftDays(dateStr, deltaDays) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function shiftMonths(monthStr, deltaMonths) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

function formatMonthShort(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  return `${SHORT_MONTHS_ID[m - 1] || m} ${String(y).slice(2)}`;
}

router.get('/', (req, res) => {
  const month = req.query.month && /^\d{4}-\d{2}$/.test(String(req.query.month))
    ? String(req.query.month)
    : getCurrentMonthString();

  const accounts = db.prepare('SELECT * FROM accounts ORDER BY balance DESC').all();
  const netWorthSummary = computeNetWorthSummary(accounts);

  const monthRow = db.prepare(`
    SELECT
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense,
      COALESCE(SUM(CASE WHEN type = 'savings' THEN amount ELSE 0 END), 0) AS savings
    FROM transactions
    WHERE substr(occurred_date, 1, 7) = ?
  `).get(month);

  const monthIncome = Number(monthRow?.income || 0);
  const monthExpense = Number(monthRow?.expense || 0);
  const monthSavings = Number(monthRow?.savings || 0);
  const monthNetDelta = monthIncome - monthExpense;

  const positiveAccounts = accounts.filter((a) => Number(a.balance) > 0);
  const positiveTotal = positiveAccounts.reduce((acc, a) => acc + Number(a.balance), 0);
  const assetAllocation = positiveAccounts.map((a) => {
    const amount = Number(a.balance);
    const percent = positiveTotal > 0 ? Math.round((amount / positiveTotal) * 1000) / 10 : 0;
    const owner = a.owner || 'Taka';
    const displayName = a.name.toLowerCase().includes(owner.toLowerCase()) ? a.name : `${a.name} (${owner})`;
    return {
      id: a.id,
      name: displayName,
      owner,
      provider: a.provider,
      type: a.type,
      color_theme: a.color_theme,
      amount,
      percent
    };
  });

  const ownerSummaryMap = new Map();
  for (const acc of accounts) {
    const owner = acc.owner || 'Taka';
    if (!ownerSummaryMap.has(owner)) {
      ownerSummaryMap.set(owner, { owner, assets: 0, liabilities: 0, cash: 0, count: 0 });
    }
    const entry = ownerSummaryMap.get(owner);
    const bal = Number(acc.balance || 0);
    if (bal >= 0) entry.assets += bal;
    else entry.liabilities += Math.abs(bal);
    if (acc.type === 'cash') entry.cash += bal;
    entry.count += 1;
  }
  const ownerBreakdown = Array.from(ownerSummaryMap.values()).map((o) => ({
    ...o,
    netWorth: o.assets - o.liabilities
  }));

  const categoryRows = db.prepare(`
    SELECT category, COALESCE(SUM(amount), 0) AS spent
    FROM transactions
    WHERE type = 'expense' AND substr(occurred_date, 1, 7) = ?
    GROUP BY category
    ORDER BY spent DESC
  `).all(month);

  const categoryBreakdown = categoryRows.map((r) => {
    const spent = Number(r.spent || 0);
    return {
      category: r.category,
      spent,
      percent: monthExpense > 0 ? Math.round((spent / monthExpense) * 100) : 0
    };
  });

  const today = getTodayDateString();
  const settings = getSettingsMap();
  const dailyLimit = Math.max(0, Number(settings.daily_budget_limit) || 0);
  const start14 = shiftDays(today, -13);

  const dailyRows = db.prepare(`
    SELECT occurred_date, COALESCE(SUM(amount), 0) AS spent
    FROM transactions
    WHERE type = 'expense' AND occurred_date >= ? AND occurred_date <= ?
    GROUP BY occurred_date
  `).all(start14, today);
  const dailyMap = new Map(dailyRows.map((r) => [r.occurred_date, Number(r.spent || 0)]));

  const dailyTrend14d = [];
  for (let i = -13; i <= 0; i++) {
    const d = shiftDays(today, i);
    const spent = dailyMap.get(d) || 0;
    dailyTrend14d.push({
      date: d,
      label: `${d.slice(8, 10)}/${d.slice(5, 7)}`,
      spent,
      limit: dailyLimit,
      exceeded: dailyLimit > 0 && spent >= dailyLimit
    });
  }

  const cashflow6m = [];
  const startMonth = shiftMonths(month, -5);
  const cfRows = db.prepare(`
    SELECT
      substr(occurred_date, 1, 7) AS m,
      COALESCE(SUM(CASE WHEN type = 'income' THEN amount ELSE 0 END), 0) AS income,
      COALESCE(SUM(CASE WHEN type = 'expense' THEN amount ELSE 0 END), 0) AS expense
    FROM transactions
    WHERE substr(occurred_date, 1, 7) >= ? AND substr(occurred_date, 1, 7) <= ?
    GROUP BY m
  `).all(startMonth, month);
  const cfMap = new Map(cfRows.map((r) => [r.m, r]));

  for (let i = -5; i <= 0; i++) {
    const m = shiftMonths(month, i);
    const r = cfMap.get(m);
    const inc = Number(r?.income || 0);
    const exp = Number(r?.expense || 0);
    cashflow6m.push({
      month: m,
      label: formatMonthShort(m),
      income: inc,
      expense: exp,
      net: inc - exp
    });
  }

  res.json({
    month,
    netWorth: netWorthSummary.netWorth,
    totalAssets: netWorthSummary.totalAssets,
    totalLiabilities: netWorthSummary.totalLiabilities,
    monthIncome,
    monthExpense,
    monthSavings,
    monthNetDelta,
    assetAllocation,
    ownerBreakdown,
    categoryBreakdown,
    dailyTrend14d,
    cashflow6m
  });
});

export default router;
