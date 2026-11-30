/**
 * Mesin Analisa Otomatis SakuRapi:
 * 1. Deteksi Pengeluaran Bocor (kecil tapi sering / kategori jajan, ngopi, rokok, parkir, atau over-budget)
 * 2. Deteksi Transaksi Terindikasi Double (tanggal, nominal, & tipe sama; atau pasangan keluar-masuk di hari sama)
 * 3. Deteksi Transfer ke Akun Lain (transfer resmi & pengeluaran yang sebenarnya top-up/transfer ke pasangan/cash)
 */

import { detectOwnerByPhoneInText } from './formatters.js';

const LEAK_CATEGORIES = new Set(['Ngopi & Jajan', 'Rokok & Vape', 'Parkir & Tol', 'Hiburan']);

export function suggestTransferTarget(tx, accounts = [], settings = {}) {
  const noteUpper = `${tx.note || ''} ${tx.category || ''}`.toUpperCase();
  const srcAcc = accounts.find((a) => a.id === tx.account_id);
  const srcOwner = String(srcAcc?.owner || 'Taka').toUpperCase();

  // 1. Tarik Tunai ATM -> Cash Tunai milik pemilik yang sama
  if (/(TARIKAN\s*ATM|TARIK\s*TUNAI|ATM\s*WITHDRAW)/i.test(noteUpper)) {
    return (
      accounts.find((a) => a.id !== tx.account_id && a.type === 'cash' && String(a.owner || '').toUpperCase() === srcOwner) ||
      accounts.find((a) => a.id !== tx.account_id && a.type === 'cash') ||
      null
    );
  }

  // Pembayaran rumah/tagihan/belanja bukan transfer antar dompet pribadi
  if (/\b(RUMAH|KONTRAKAN|SEWA|KOST|CICILAN|KPR|ANGSURAN|LISTRIK|PLN|PDAM|WIFI|INTERNET|BPJS|PAJAK|QRIS|MERCHANT|INDOMARET|ALFAMART|GOFOOD|GRABFOOD|TAGIHAN)\b/i.test(noteUpper)) {
    return null;
  }

  // Phone-number routing: Taka (0895378113246) vs Salsa (+62 821-3862-4952)
  const phoneOwner = detectOwnerByPhoneInText(noteUpper, settings);
  const hasAnyPhoneNumber = /\b(?:0?8\d{8,12}|628\d{8,12})\b/.test(noteUpper.replace(/[\s\-+]/g, ''));
  if (hasAnyPhoneNumber && !phoneOwner) {
    return null;
  }
  const targetOwnerUpper = (phoneOwner || srcOwner).toUpperCase();

  // 2. Top Up E-Wallet / Bank lain (GoPay, DANA, SeaBank, OVO, ShopeePay, Mandiri)
  const providers = ['GOPAY', 'DANA', 'SEABANK', 'OVO', 'SHOPEEPAY', 'MANDIRI'];
  for (const prov of providers) {
    const hasProv = noteUpper.includes(prov) || (prov === 'GOPAY' && noteUpper.includes('70001')) || (prov === 'DANA' && noteUpper.includes('39010'));
    if (hasProv && /(TOPUP|TOP\s*UP|TRSF|TRANSFER|ISI\s*SALDO|E-BANKING|SWITCHING|BI-FAST|70001|39010)/i.test(noteUpper)) {
      const ownerMatch = accounts.find(
        (a) =>
          a.id !== tx.account_id &&
          String(a.owner || '').toUpperCase() === targetOwnerUpper &&
          (String(a.provider || '').toUpperCase().includes(prov) || String(a.name || '').toUpperCase().includes(prov))
      );
      if (ownerMatch) return ownerMatch;
      if (!phoneOwner) {
        const anyOwnerMatch = accounts.find(
          (a) =>
            a.id !== tx.account_id &&
            (String(a.provider || '').toUpperCase().includes(prov) || String(a.name || '').toUpperCase().includes(prov))
        );
        if (anyOwnerMatch) return anyOwnerMatch;
      }
    }
  }

  // 3. Hanya transfer ke nama Taka atau Salsa/Salsabila (selain itu tetap Pengeluaran!)
  if (/\b(TAKA|IMAM TAKA|SALSA|SALSABILA)\b/i.test(noteUpper)) {
    const targetName = /\b(SALSA|SALSABILA)\b/i.test(noteUpper) ? 'SALSA' : 'TAKA';
    return (
      accounts.find((a) => a.id !== tx.account_id && String(a.owner || '').toUpperCase() === targetName && a.type === 'bank') ||
      accounts.find((a) => a.id !== tx.account_id && String(a.owner || '').toUpperCase() === targetName) ||
      null
    );
  }

  return null;
}

export function analyzeTransactionsAudit({
  transactions = [],
  accounts = [],
  budgets = [],
  settings = {},
  periodMode = 'month',
  month = '',
  year = ''
}) {
  const scoped = transactions.filter((tx) => {
    const d = tx.occurred_date || '';
    if (periodMode === 'month' && month) return d.slice(0, 7) === month;
    if (periodMode === 'year' && year) return d.slice(0, 4) === year;
    return true;
  });

  // 1. ANALISA KEBOCORAN (LEAKS)
  const expenses = scoped.filter((tx) => tx.type === 'expense');
  const totalExpense = expenses.reduce((s, t) => s + Number(t.amount || 0), 0);

  // Group small frequent expenses (<= 50.000) and leak-prone categories
  const smallFrequentMap = new Map();
  for (const tx of expenses) {
    const amt = Number(tx.amount || 0);
    const isSmall = amt > 0 && amt <= 50000;
    const isLeakCat = LEAK_CATEGORIES.has(tx.category);
    if (!isSmall && !isLeakCat) continue;

    const key = tx.category || 'Lainnya';
    if (!smallFrequentMap.has(key)) {
      smallFrequentMap.set(key, { category: key, count: 0, total: 0, items: [] });
    }
    const g = smallFrequentMap.get(key);
    g.count += 1;
    g.total += amt;
    g.items.push(tx);
  }

  const leakGroups = Array.from(smallFrequentMap.values())
    .filter((g) => g.count >= 2 || LEAK_CATEGORIES.has(g.category))
    .sort((a, b) => b.total - a.total)
    .map((g) => ({
      ...g,
      percentOfExpense: totalExpense > 0 ? Math.round((g.total / totalExpense) * 100) : 0,
      reason: LEAK_CATEGORIES.has(g.category)
        ? `Kebiasaan harian (${g.count}x transaksi)`
        : `${g.count}x pengeluaran kecil (<= Rp 50rb) yang menumpuk`
    }));

  // Also check over-budget categories
  const overBudgetLeaks = [];
  if (Array.isArray(budgets) && budgets.length > 0) {
    for (const b of budgets) {
      if (Number(b.spent || 0) > Number(b.amount_limit || 0)) {
        overBudgetLeaks.push({
          category: b.category,
          spent: Number(b.spent),
          limit: Number(b.amount_limit),
          excess: Number(b.spent) - Number(b.amount_limit)
        });
      }
    }
  }

  const totalLeakAmount = leakGroups.reduce((s, g) => s + g.total, 0);

  // 2. ANALISA DOUBLE / DUPLIKAT
  const duplicatePairs = [];
  const seenMap = new Map();
  for (const tx of scoped) {
    const key = `${tx.occurred_date}|${tx.type}|${Math.round(Number(tx.amount || 0))}|${tx.account_id}`;
    if (seenMap.has(key)) {
      const first = seenMap.get(key);
      duplicatePairs.push({
        id: `dup-${first.id}-${tx.id}`,
        original: first,
        duplicate: tx,
        reason: `Tanggal, tipe, dompet, & nominal sama (${tx.occurred_date})`
      });
    } else {
      seenMap.set(key, tx);
    }
  }

  // Also detect cross-wallet double count (expense on A + income on B on same date & same amount)
  // AND same-wallet bolak-balik reversal pairs (expense + income on same wallet & same date & same amount)
  const crossDoublePairs = [];
  const reversalPairs = [];
  const incomes = scoped.filter((t) => t.type === 'income');
  const usedIncomeIds = new Set();

  for (const exp of expenses) {
    const expAmt = Math.round(Number(exp.amount || 0));
    const sameWalletRev = incomes.find(
      (inc) =>
        !usedIncomeIds.has(inc.id) &&
        inc.account_id === exp.account_id &&
        inc.occurred_date === exp.occurred_date &&
        Math.round(Number(inc.amount || 0)) === expAmt
    );
    if (sameWalletRev) {
      usedIncomeIds.add(sameWalletRev.id);
      reversalPairs.push({
        id: `rev-${exp.id}-${sameWalletRev.id}`,
        expenseTx: exp,
        incomeTx: sameWalletRev,
        amount: expAmt,
        date: exp.occurred_date
      });
      continue;
    }

    const matchInc = incomes.find(
      (inc) =>
        !usedIncomeIds.has(inc.id) &&
        inc.account_id !== exp.account_id &&
        inc.occurred_date === exp.occurred_date &&
        Math.round(Number(inc.amount || 0)) === expAmt
    );
    if (matchInc) {
      usedIncomeIds.add(matchInc.id);
      crossDoublePairs.push({
        id: `cross-${exp.id}-${matchInc.id}`,
        expenseTx: exp,
        incomeTx: matchInc,
        amount: expAmt,
        date: exp.occurred_date
      });
    }
  }

  // 3. ANALISA TRANSFER KE AKUN LAIN
  const recordedTransfers = scoped.filter((tx) => tx.type === 'transfer');
  const suspectedTransfers = [];
  for (const tx of expenses) {
    const target = suggestTransferTarget(tx, accounts, settings);
    if (target) {
      suspectedTransfers.push({
        tx,
        suggestedTarget: target,
        reason: target.type === 'cash'
          ? `Tarik tunai ATM -> ${target.name}`
          : String(target.owner || '').toLowerCase() !== String(tx.account_owner || '').toLowerCase()
            ? `Transfer ke ${target.owner} (${target.name})`
            : `Top-up ke ${target.name}`
      });
    }
  }

  const totalSuspectedTransferAmount = suspectedTransfers.reduce((s, item) => s + Number(item.tx.amount || 0), 0);
  const totalRecordedTransferAmount = recordedTransfers.reduce((s, t) => s + Number(t.amount || 0), 0);

  // Z-Score statistical spending anomaly detection (mean + standard deviation)
  const expAmounts = expenses.map((t) => Number(t.amount || 0)).filter((n) => n > 0);
  const meanExpense = expAmounts.length > 0
    ? expAmounts.reduce((s, v) => s + v, 0) / expAmounts.length
    : 0;
  const variance = expAmounts.length > 1
    ? expAmounts.reduce((s, v) => s + (v - meanExpense) ** 2, 0) / expAmounts.length
    : 0;
  const stdDevExpense = Math.sqrt(variance);
  const anomalies = expAmounts.length >= 3 && stdDevExpense > 0
    ? expenses
        .map((tx) => {
          const amt = Number(tx.amount || 0);
          const zScore = (amt - meanExpense) / stdDevExpense;
          return { tx, zScore: Math.round(zScore * 100) / 100 };
        })
        .filter((item) => item.zScore >= 2.0)
        .sort((a, b) => b.zScore - a.zScore)
        .slice(0, 5)
    : [];

  return {
    totalScopedCount: scoped.length,
    totalExpense,
    leaks: {
      groups: leakGroups,
      overBudget: overBudgetLeaks,
      anomalies,
      meanExpense: Math.round(meanExpense),
      stdDevExpense: Math.round(stdDevExpense),
      totalLeakAmount,
      leakPercent: totalExpense > 0 ? Math.round((totalLeakAmount / totalExpense) * 100) : 0
    },
    duplicates: {
      exactList: duplicatePairs,
      crossWalletList: crossDoublePairs,
      reversalList: reversalPairs,
      totalCount: duplicatePairs.length + crossDoublePairs.length + reversalPairs.length
    },
    transfers: {
      recorded: recordedTransfers,
      suspected: suspectedTransfers,
      totalRecordedAmount: totalRecordedTransferAmount,
      totalSuspectedAmount: totalSuspectedTransferAmount
    }
  };
}

/**
 * Analisa Matematika & Rekonsiliasi Saldo Dompet:
 * Menghitung persamaan arus kas:
 *   NetTercatat = (Pemasukan + TransferMasuk) - (Pengeluaran + Tabungan + TransferKeluar)
 *   OffsetAwal = SaldoAplikasi - NetTercatat
 *   SelisihKebocoran = SaldoAplikasi - SaldoAsli
 * Serta mendeteksi bulan dengan mutasi pengeluaran tidak lengkap / surplus tak wajar.
 */
export function analyzeWalletDiscrepancy(account, transactions = [], actualBalance = 0) {
  if (!account) return null;

  let totalIncome = 0;
  let totalTransferIn = 0;
  let totalExpense = 0;
  let totalSavings = 0;
  let totalTransferOut = 0;
  let uncategorizedExpenseCount = 0;
  let uncategorizedExpenseAmount = 0;

  const monthlyMap = new Map();
  const getMonthBucket = (m) => {
    if (!monthlyMap.has(m)) {
      monthlyMap.set(m, {
        month: m,
        inflow: 0,
        outflow: 0,
        expenseCount: 0,
        incomeCount: 0,
        transferInCount: 0,
        transferOutCount: 0
      });
    }
    return monthlyMap.get(m);
  };

  for (const tx of transactions) {
    const amt = Math.round(Number(tx.amount || 0));
    if (amt <= 0) continue;
    const m = String(tx.occurred_date || '').slice(0, 7) || 'Lainnya';

    if (tx.account_id === account.id) {
      const bucket = getMonthBucket(m);
      if (tx.type === 'income') {
        totalIncome += amt;
        bucket.inflow += amt;
        bucket.incomeCount += 1;
      } else if (tx.type === 'expense') {
        totalExpense += amt;
        bucket.outflow += amt;
        bucket.expenseCount += 1;
        if (!tx.category || tx.category === 'Lainnya') {
          uncategorizedExpenseCount += 1;
          uncategorizedExpenseAmount += amt;
        }
      } else if (tx.type === 'savings') {
        totalSavings += amt;
        bucket.outflow += amt;
      } else if (tx.type === 'transfer') {
        totalTransferOut += amt;
        bucket.outflow += amt;
        bucket.transferOutCount += 1;
      }
    } else if (tx.type === 'transfer' && tx.to_account_id === account.id) {
      const bucket = getMonthBucket(m);
      totalTransferIn += amt;
      bucket.inflow += amt;
      bucket.transferInCount += 1;
    }
  }

  const totalInflow = totalIncome + totalTransferIn;
  const totalOutflow = totalExpense + totalSavings + totalTransferOut;
  const computedNetFlow = totalInflow - totalOutflow;
  const recordedBalance = Math.round(Number(account.balance || 0));
  const initialOffset = recordedBalance - computedNetFlow;
  const targetBalance = Math.round(Number(actualBalance || 0));
  const discrepancyGap = recordedBalance - targetBalance;

  const monthlyBreakdown = Array.from(monthlyMap.values())
    .sort((a, b) => b.month.localeCompare(a.month))
    .map((b) => {
      const net = b.inflow - b.outflow;
      const outflowRatio = b.inflow > 0 ? Math.round((b.outflow / b.inflow) * 100) : 100;
      const suspectMissingExpenses =
        b.inflow > 0 && (b.expenseCount <= 2 || (net > 500000 && outflowRatio < 40));
      return {
        ...b,
        net,
        outflowRatio,
        suspectMissingExpenses
      };
    });

  const suspectMonths = monthlyBreakdown.filter((m) => m.suspectMissingExpenses);

  return {
    accountId: account.id,
    accountName: account.name,
    totalIncome,
    totalTransferIn,
    totalInflow,
    totalExpense,
    totalSavings,
    totalTransferOut,
    totalOutflow,
    computedNetFlow,
    recordedBalance,
    initialOffset,
    targetBalance,
    discrepancyGap,
    uncategorizedExpenseCount,
    uncategorizedExpenseAmount,
    monthlyBreakdown,
    suspectMonths
  };
}

/**
 * Skor Kesehatan Finansial Multi-Faktor (0-100):
 * - 30% Rasio Tabungan (target >= 20%)
 * - 25% Rasio Hutang / DTI (target <= 30%, kritis >= 50%)
 * - 25% Runway Likuiditas (aset likuid / pengeluaran bulanan, target 6 bulan)
 * - 20% Disiplin Anggaran Harian
 */
export function computeFinancialHealthScore({
  savingsRate = 0,
  debtRatio = 0,
  totalAssets = 0,
  monthExpense = 0,
  dailyBudgetPercent = 0,
  hasData = false
} = {}) {
  if (!hasData) {
    return { score: 100, label: 'Siap' };
  }

  const srScore = Math.min(100, Math.max(0, (Number(savingsRate || 0) / 20) * 100));
  const dtiScore = Math.min(100, Math.max(0, 100 - (Number(debtRatio || 0) / 50) * 100));
  const monthlyBurn = Math.max(1, Number(monthExpense || 0));
  const runwayMonths = Number(totalAssets || 0) > 0
    ? Number(totalAssets) / monthlyBurn
    : 0;
  const runwayScore = monthExpense > 0
    ? Math.min(100, Math.max(0, (runwayMonths / 6) * 100))
    : (totalAssets > 0 ? 100 : 50);
  const dp = Math.max(0, Number(dailyBudgetPercent || 0));
  const disciplineScore = Math.min(100, Math.max(0, 100 - Math.max(0, dp - 100)));

  const weighted = Math.round(
    srScore * 0.3 +
    dtiScore * 0.25 +
    runwayScore * 0.25 +
    disciplineScore * 0.2
  );
  const score = Math.min(100, Math.max(0, weighted));
  const label = score >= 70 ? 'Sehat' : score >= 45 ? 'Waspada' : 'Kritis';
  return { score, label };
}

/**
 * Proyeksi Arus Kas & Burn Rate Akhir Bulan
 */
export function computeCashflowForecast({
  month = '',
  monthExpense = 0,
  totalAssets = 0,
  unpaidBills = 0
} = {}) {
  const now = new Date();
  const y = Number((month || '').slice(0, 4)) || now.getFullYear();
  const m = Number((month || '').slice(5, 7)) || (now.getMonth() + 1);
  const daysInMonth = new Date(y, m, 0).getDate();
  const isCurrentMonth = y === now.getFullYear() && m === (now.getMonth() + 1);
  const elapsedDays = isCurrentMonth ? Math.max(1, now.getDate()) : daysInMonth;
  const remainingDays = isCurrentMonth ? Math.max(1, daysInMonth - now.getDate() + 1) : 1;

  const exp = Math.max(0, Number(monthExpense || 0));
  const assets = Math.max(0, Number(totalAssets || 0));
  const bills = Math.max(0, Number(unpaidBills || 0));

  const dailyBurnRate = Math.round(exp / elapsedDays);
  const projectedMonthExpense = Math.round(dailyBurnRate * daysInMonth);
  const runwayDays = dailyBurnRate > 0 ? Math.floor(assets / dailyBurnRate) : 0;
  const safeDailySpend = Math.round(Math.max(0, assets - bills) / remainingDays);

  return {
    dailyBurnRate,
    projectedMonthExpense,
    runwayDays,
    safeDailySpend
  };
}
