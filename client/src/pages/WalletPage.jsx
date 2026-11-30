import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import WalletPocket from '../components/WalletPocket.jsx';
import { EmptyState } from '../components/StateViews.jsx';
import {
  ArrowDownIcon,
  CategoryBadgeGlyph,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  LedgerIcon,
  PlusIcon,
  TransferIcon
} from '../components/Icons.jsx';
import {
  CircularGoalRing,
  ExpensesDonutChart,
  TransactionReportsBarChart
} from '../components/ModernCharts.jsx';
import AnimatedNumber from '../components/AnimatedNumber.jsx';
import { formatCompactRp, formatDateIndo, formatRp, formatTimeShort } from '../lib/formatters.js';

function formatTxAccountBadge(name, owner) {
  if (!name) return '';
  if (!owner) return name;
  return name.toLowerCase().includes(owner.toLowerCase()) ? name : `${name} (${owner})`;
}

export default function WalletPage({
  accounts,
  accountSummary,
  transactions,
  dailyBudget,
  insights,
  goalsData,
  settings,
  hideBalances,
  onToggleHide,
  onAddAccount,
  onEditAccount,
  onSetupCoupleWallets,
  onOpenQuickLog,
  onOpenImport,
  onEditTransaction,
  onNavigate,
  onTestAlarm
}) {
  const [activeOwner, setActiveOwner] = useState('all');
  const [searchQuery, setSearchQuery] = useState('');

  const filteredRecentTx = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    const ownerLower = activeOwner.toLowerCase();
    return transactions
      .filter((tx) => {
        if (activeOwner !== 'all') {
          const srcMatch = (tx.account_owner || '').toLowerCase() === ownerLower;
          const dstMatch = (tx.to_account_owner || '').toLowerCase() === ownerLower;
          if (!srcMatch && !dstMatch) return false;
        }
        if (q) {
          const hay = `${tx.category} ${tx.note} ${tx.account_name} ${tx.account_owner || ''}`.toLowerCase();
          if (!hay.includes(q)) return false;
        }
        return true;
      })
      .slice(0, 6);
  }, [transactions, activeOwner, searchQuery]);

  const groupedRecentTx = useMemo(() => {
    const map = new Map();
    for (const tx of filteredRecentTx) {
      const key = tx.occurred_date || 'Lainnya';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(tx);
    }
    return Array.from(map.entries());
  }, [filteredRecentTx]);

  const cashTotal = useMemo(
    () =>
      accounts
        .filter((a) => a.type === 'cash')
        .reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [accounts]
  );

  // Real Financial Health Score (0-100) computed from real savings rate, net worth, and daily limit
  const healthScore = useMemo(() => {
    let score = 50;
    const sr = Number(insights?.savingsRate || 0);
    if (sr >= 20) score += 25;
    else if (sr > 0) score += 15;
    else if (sr < 0) score -= 20;
    if (Number(accountSummary.netWorth || 0) > 0) score += 15;
    const dp = Number(dailyBudget?.percent || 0);
    if (dailyBudget?.limit > 0 && dp <= 100) score += 10;
    else if (dailyBudget?.limit > 0 && dp > 100) score -= 15;
    return Math.min(100, Math.max(0, score));
  }, [insights, accountSummary.netWorth, dailyBudget]);

  const activeGoals = (goalsData?.goals || []).filter((g) => g.status === 'active').slice(0, 2);
  const dailyPercent = Math.min(100, Math.max(0, Number(dailyBudget?.percent || 0)));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-4"
    >
      {/* Compact Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-xl sm:text-2xl tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Ringkasan Keuangan
          </h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {settings?.profile_name || 'Taka & Salsa'} | Saldo, arus kas, dan mutasi harian
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <div className="relative w-44 sm:w-56">
            <label htmlFor="dash-search" className="sr-only">Cari transaksi</label>
            <input
              id="dash-search"
              type="search"
              placeholder="Cari transaksi..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-9 px-3 rounded-xl border text-xs"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            />
          </div>

          <button
            type="button"
            onClick={onToggleHide}
            aria-label={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
            className="min-w-9 min-h-9 px-2.5 rounded-xl border flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)'
            }}
          >
            {hideBalances ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
          </button>

          <button
            type="button"
            onClick={() => onOpenQuickLog('expense')}
            className="min-h-9 px-3.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--sage-btn)' }}
          >
            <PlusIcon size={14} />
            <span>Scan Struk / Catat</span>
          </button>
        </div>
      </div>

      {/* Compact 6-Card KPI Strip (Clean Matte FinanceFlow Style) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
        <div
          className="rounded-2xl p-3.5 border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>TOTAL SALDO</p>
          <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-1 truncate" style={{ color: 'var(--text-primary)' }}>
            <AnimatedNumber value={accountSummary.netWorth} masked={hideBalances} />
          </p>
        </div>

        <div
          className="rounded-2xl p-3.5 border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>PEMASUKAN</p>
          <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-1 truncate" style={{ color: 'var(--income)' }}>
            <AnimatedNumber value={insights?.monthIncome || 0} masked={hideBalances} />
          </p>
        </div>

        <div
          className="rounded-2xl p-3.5 border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>PENGELUARAN</p>
          <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-1 truncate" style={{ color: 'var(--danger-ink)' }}>
            <AnimatedNumber value={insights?.monthExpense || 0} masked={hideBalances} />
          </p>
        </div>

        <div
          className="rounded-2xl p-3.5 border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>RASIO TABUNGAN</p>
          <p
            className="font-display font-bold text-base sm:text-lg tabular-nums mt-1"
            style={{ color: (insights?.savingsRate || 0) >= 0 ? 'var(--income)' : 'var(--danger-ink)' }}
          >
            {insights?.savingsRate || 0}%
          </p>
        </div>

        <div
          className="rounded-2xl p-3.5 border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>CASH DIPEGANG</p>
          <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-1 truncate" style={{ color: 'var(--text-primary)' }}>
            {formatCompactRp(cashTotal, { masked: hideBalances })}
          </p>
        </div>

        <div
          className="rounded-2xl p-3.5 border flex items-center justify-between gap-2"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div>
            <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>STATUS</p>
            <p
              className="text-xs font-bold mt-1"
              style={{ color: healthScore >= 70 ? 'var(--income)' : healthScore >= 45 ? 'var(--warning-ink)' : 'var(--danger-ink)' }}
            >
              {healthScore >= 70 ? 'Sehat' : healthScore >= 45 ? 'Waspada' : 'Kritis'}
            </p>
          </div>
          <CircularGoalRing
            percent={healthScore}
            size={40}
            color={healthScore >= 70 ? '#10B981' : healthScore >= 45 ? '#F59E0B' : '#F43F5E'}
          />
        </div>
      </div>

      {/* Main Clean 12-Column Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
        {/* LEFT 8 COLUMNS: Cashflow Chart + Donut + Target + Grouped Transactions */}
        <div className="xl:col-span-8 space-y-4">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4">
            {/* Arus Kas Chart */}
            <section
              aria-label="Tren arus kas bulanan"
              className="lg:col-span-7 rounded-2xl p-4 sm:p-5 border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-2 mb-2">
                <h2 className="font-display font-bold text-sm sm:text-base" style={{ color: 'var(--text-primary)' }}>
                  Arus Kas Bulanan
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('insights')}
                  className="text-xs font-semibold"
                  style={{ color: 'var(--sage-600)' }}
                >
                  Lihat Semua
                </button>
              </div>
              <TransactionReportsBarChart data={insights?.cashflow6m || []} hideBalances={hideBalances} />
            </section>

            {/* Rincian Pengeluaran + Progres Target */}
            <div className="lg:col-span-5 space-y-4">
              <section
                aria-label="Rincian pengeluaran"
                className="rounded-2xl p-4 sm:p-5 border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2 mb-3">
                  <h2 className="font-display font-bold text-sm sm:text-base" style={{ color: 'var(--text-primary)' }}>
                    Rincian Pengeluaran
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('insights')}
                    className="text-xs font-semibold"
                    style={{ color: 'var(--sage-600)' }}
                  >
                    Detail
                  </button>
                </div>
                <ExpensesDonutChart
                  categories={insights?.categoryBreakdown || []}
                  totalExpense={insights?.monthExpense || 0}
                  hideBalances={hideBalances}
                />
              </section>

              <section
                aria-label="Progres target tabungan"
                className="rounded-2xl p-4 border space-y-2.5"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                    Progres Target
                  </h2>
                  <button
                    type="button"
                    onClick={() => onNavigate('goals')}
                    className="text-xs font-semibold"
                    style={{ color: 'var(--sage-600)' }}
                  >
                    Lihat Semua
                  </button>
                </div>

                {activeGoals.length === 0 ? (
                  <p className="text-xs py-1" style={{ color: 'var(--text-secondary)' }}>
                    Belum ada target tabungan aktif.
                  </p>
                ) : (
                  <div className="space-y-2">
                    {activeGoals.map((g) => (
                      <div key={g.id} className="space-y-1">
                        <div className="flex items-center justify-between text-xs font-semibold">
                          <span className="truncate" style={{ color: 'var(--text-primary)' }}>{g.name}</span>
                          <span className="tabular-nums" style={{ color: 'var(--sage-600)' }}>{g.percent}%</span>
                        </div>
                        <div className="h-1.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--gauge-track)' }}>
                          <div
                            className="h-full rounded-full"
                            style={{ width: `${Math.min(100, g.percent)}%`, backgroundColor: 'var(--sage-btn)' }}
                          />
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </section>
            </div>
          </div>

          {/* Clean Grouped Transactions List (Screenshot 2 Mobile Style) */}
          <section
            aria-label="Transaksi terakhir"
            className="rounded-2xl p-4 sm:p-5 border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display font-bold text-sm sm:text-base" style={{ color: 'var(--text-primary)' }}>
                Transaksi Terakhir
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="text-xs font-semibold flex items-center gap-1"
                style={{ color: 'var(--sage-600)' }}
              >
                <span>Semua</span>
                <ChevronRightIcon size={14} />
              </button>
            </div>

            {groupedRecentTx.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--text-secondary)' }}>
                Belum ada transaksi. Klik "Scan Struk / Catat" untuk mulai mencatat.
              </p>
            ) : (
              <div className="space-y-3.5">
                {groupedRecentTx.map(([dateKey, items]) => {
                  const dayTotal = items.reduce(
                    (sum, t) => sum + (t.type === 'expense' ? Number(t.amount || 0) : 0),
                    0
                  );
                  return (
                    <div key={dateKey} className="space-y-2">
                      <div className="flex items-center justify-between text-xs px-1" style={{ color: 'var(--text-secondary)' }}>
                        <span className="font-semibold">{formatDateIndo(dateKey)}</span>
                        {dayTotal > 0 && (
                          <span className="tabular-nums">Total {formatRp(dayTotal, { masked: hideBalances })}</span>
                        )}
                      </div>
                      <div className="space-y-1.5">
                        {items.map((tx) => {
                          const isIncome = tx.type === 'income';
                          const isTransfer = tx.type === 'transfer';
                          const srcLabel = formatTxAccountBadge(tx.account_name, tx.account_owner);
                          return (
                            <button
                              key={tx.id}
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              className="w-full rounded-xl p-2.5 border flex items-center justify-between gap-3 text-left transition-colors hover:opacity-90"
                              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                            >
                              <div className="flex items-center gap-3 min-w-0">
                                <span
                                  className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                                  style={{
                                    backgroundColor: isIncome ? 'var(--income-bg)' : 'var(--bg-surface)',
                                    color: isIncome ? 'var(--income)' : 'var(--sage-600)'
                                  }}
                                >
                                  <CategoryBadgeGlyph category={tx.category} type={tx.type} />
                                </span>
                                <div className="min-w-0">
                                  <p className="text-xs sm:text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                    {tx.note || tx.category}
                                  </p>
                                  <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                                    {srcLabel} | {tx.category}
                                  </p>
                                </div>
                              </div>

                              <div className="text-right shrink-0">
                                <p
                                  className="font-display font-bold text-xs sm:text-sm tabular-nums"
                                  style={{ color: isIncome ? 'var(--income)' : isTransfer ? 'var(--sage-600)' : 'var(--danger-ink)' }}
                                >
                                  {isIncome ? '+ ' : isTransfer ? '' : '- '}
                                  {formatRp(tx.amount, { masked: hideBalances })}
                                </p>
                                <p className="text-[10px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                                  {formatTimeShort(tx.occurred_at) || dateKey}
                                </p>
                              </div>
                            </button>
                          );
                        })}
                      </div>
                    </div>
                  );
                })}
              </div>
            )}
          </section>
        </div>

        {/* RIGHT 4 COLUMNS: Wallet Cards + 4 Quick Actions + Daily Limit */}
        <div className="xl:col-span-4 space-y-4">
          {accounts.length === 0 ? (
            <EmptyState
              title="Buat Dompet Pasangan"
              description="Klik tombol di bawah untuk membuat paket dompet Taka & Salsa (BCA, SeaBank, GoPay, DANA, & Cash Tunai)."
              actionLabel="Buat Paket Dompet Taka & Salsa"
              onAction={onSetupCoupleWallets}
              secondaryLabel="Tambah Manual"
              onSecondary={() => onAddAccount('Taka')}
            />
          ) : (
            <div className="space-y-3">
              <WalletPocket
                accounts={accounts}
                summary={accountSummary}
                settings={settings}
                activeOwner={activeOwner}
                onChangeOwner={setActiveOwner}
                hideBalances={hideBalances}
                onToggleHide={onToggleHide}
                onAddAccount={onAddAccount}
                onEditAccount={onEditAccount}
                onSetupCoupleWallets={onSetupCoupleWallets}
              />

              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Scan Struk', Icon: PlusIcon, onClick: () => onOpenQuickLog('expense'), color: 'var(--sage-600)' },
                  { label: 'Transfer', Icon: TransferIcon, onClick: () => onOpenQuickLog('transfer'), color: 'var(--text-primary)' },
                  { label: 'Masuk', Icon: ArrowDownIcon, onClick: () => onOpenQuickLog('income'), color: 'var(--income)' },
                  { label: 'Mutasi', Icon: LedgerIcon, onClick: onOpenImport, color: 'var(--warning-ink)' }
                ].map((act) => (
                  <button
                    key={act.label}
                    type="button"
                    onClick={act.onClick}
                    className="rounded-xl py-2.5 px-1.5 border flex flex-col items-center justify-center gap-1 transition-opacity hover:opacity-90"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)'
                    }}
                  >
                    <act.Icon size={16} style={{ color: act.color }} />
                    <span className="text-[11px] font-semibold truncate max-w-full">{act.label}</span>
                  </button>
                ))}
              </div>
            </div>
          )}

          <section
            aria-label="Batas belanja harian"
            className="rounded-2xl p-4 border space-y-2"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-xs sm:text-sm" style={{ color: 'var(--text-primary)' }}>
                Batas Belanja Harian
              </span>
              <button
                type="button"
                onClick={onTestAlarm}
                className="text-[11px] font-semibold px-2.5 py-1 rounded-lg border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--sage-600)' }}
              >
                Tes Alarm
              </button>
            </div>

            <div className="h-2 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--gauge-track)' }}>
              <div
                className="h-full rounded-full transition-all duration-300"
                style={{
                  width: `${dailyPercent}%`,
                  backgroundColor: dailyPercent >= 100 ? 'var(--danger)' : dailyPercent >= 80 ? 'var(--warning)' : 'var(--sage-btn)'
                }}
              />
            </div>

            <div className="flex items-center justify-between text-xs tabular-nums">
              <span style={{ color: 'var(--text-secondary)' }}>
                {formatRp(dailyBudget?.spent || 0, { masked: hideBalances })} / {formatRp(dailyBudget?.limit || 0, { masked: hideBalances })}
              </span>
              <span className="font-bold" style={{ color: dailyPercent >= 100 ? 'var(--danger-ink)' : 'var(--text-primary)' }}>
                {dailyPercent}%
              </span>
            </div>
          </section>
        </div>
      </div>
    </motion.div>
  );
}
