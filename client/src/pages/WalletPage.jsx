import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import WalletPocket from '../components/WalletPocket.jsx';
import { EmptyState } from '../components/StateViews.jsx';
import {
  CategoryBadgeGlyph,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  PlusIcon,
  TransferIcon
} from '../components/Icons.jsx';
import { CircularGoalRing, ExpensesDonutChart, TransactionsAreaChart } from '../components/ModernCharts.jsx';
import AnimatedNumber from '../components/AnimatedNumber.jsx';
import { formatCompactRp, formatDateIndo, formatRp, formatTimeShort } from '../lib/formatters.js';

function formatTxAccountBadge(name, owner) {
  if (!name) return '';
  if (!owner) return name;
  return name.toLowerCase().includes(owner.toLowerCase()) ? name : `${name} (${owner})`;
}

const GOAL_RING_COLORS = ['#7C5CFC', '#48C9B0', '#D982E6', '#3B82F6'];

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
  onTestAlarm,
  onMuteToday,
  onUnmute
}) {
  const [activeOwner, setActiveOwner] = useState('all');

  const filteredRecentTx = useMemo(() => {
    if (activeOwner === 'all') return transactions.slice(0, 5);
    const ownerLower = activeOwner.toLowerCase();
    return transactions
      .filter(
        (tx) =>
          (tx.account_owner || '').toLowerCase() === ownerLower ||
          (tx.to_account_owner || '').toLowerCase() === ownerLower
      )
      .slice(0, 5);
  }, [transactions, activeOwner]);

  const cashTotal = useMemo(
    () =>
      accounts
        .filter((a) => a.type === 'cash')
        .reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [accounts]
  );

  const bankAndEwalletTotal = Math.max(0, Number(accountSummary.totalAssets || 0) - cashTotal);
  const activeGoals = (goalsData?.goals || []).filter((g) => g.status === 'active').slice(0, 3);
  const dailyPercent = Math.min(100, Math.max(0, Number(dailyBudget?.percent || 0)));
  const dailySegments = 10;
  const filledSegments = Math.round((dailyPercent / 100) * dailySegments);

  return (
    <div className="space-y-5">
      {/* Top Header Row */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Dashboard
          </h1>
          <p className="text-xs sm:text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Kelola rekening, cash tunai, &amp; transaksi pasangan dalam satu layar
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenImport}
            className="min-h-10 px-3.5 py-2 rounded-xl text-xs font-bold border transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)'
            }}
          >
            + Impor Mutasi PDF / Foto
          </button>
          <button
            type="button"
            onClick={() => onOpenQuickLog('expense')}
            className="min-h-10 px-4 py-2 rounded-xl text-xs font-bold text-white flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--sage-btn)' }}
          >
            <PlusIcon size={15} />
            <span>Catat Transaksi</span>
          </button>
        </div>
      </div>

      {/* Finity-Inspired 12-Column Bento Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT + CENTER MAIN BENTO (8 cols) */}
        <div className="xl:col-span-8 space-y-5">
          {/* Row 1: Total Balance + Transactions Overview Area Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Total Balance Card */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              aria-label="Total saldo gabungan"
              className="lg:col-span-5 rounded-3xl p-5 border flex flex-col justify-between gap-4"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-lift)'
              }}
            >
              <div>
                <div className="flex items-center justify-between gap-2">
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Total Kekayaan Bersih
                  </span>
                  <button
                    type="button"
                    onClick={onToggleHide}
                    aria-label={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
                    className="w-8 h-8 rounded-lg flex items-center justify-center"
                    style={{ backgroundColor: 'var(--bg-subtle)', color: 'var(--text-secondary)' }}
                  >
                    {hideBalances ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
                  </button>
                </div>

                <div className="flex items-baseline gap-2.5 mt-1">
                  <p className="font-display font-bold text-2xl sm:text-3xl tabular-nums truncate" style={{ color: 'var(--text-primary)' }}>
                    <AnimatedNumber value={accountSummary.netWorth} masked={hideBalances} />
                  </p>
                  {insights && (
                    <span
                      className="px-2 py-0.5 rounded-full text-[11px] font-bold tabular-nums shrink-0"
                      style={{
                        backgroundColor: insights.monthNetDelta >= 0 ? 'var(--income-bg)' : 'var(--danger-bg)',
                        color: insights.monthNetDelta >= 0 ? 'var(--income)' : 'var(--danger-ink)'
                      }}
                    >
                      {insights.savingsRate || 0}%
                    </span>
                  )}
                </div>

                {/* Quick Action Pills: Pemasukan & Transfer */}
                <div className="grid grid-cols-2 gap-2 mt-4">
                  <button
                    type="button"
                    onClick={() => onOpenQuickLog('income')}
                    className="min-h-10 px-3 rounded-full text-xs font-bold border transition-colors"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)'
                    }}
                  >
                    + Pemasukan
                  </button>
                  <button
                    type="button"
                    onClick={() => onOpenQuickLog('transfer')}
                    className="min-h-10 px-3 rounded-full text-xs font-bold text-white flex items-center justify-center gap-1.5"
                    style={{ backgroundColor: 'var(--sage-btn)' }}
                  >
                    <TransferIcon size={14} />
                    <span>Transfer</span>
                  </button>
                </div>
              </div>

              <div className="space-y-3 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div className="grid grid-cols-2 gap-3">
                  <div>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Saldo Bank &amp; E-Wallet</p>
                    <p className="font-display font-bold text-sm sm:text-base tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
                      {formatCompactRp(bankAndEwalletTotal, { masked: hideBalances })}
                    </p>
                  </div>
                  <div>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>Cash Tunai Dipegang</p>
                    <p className="font-display font-bold text-sm sm:text-base tabular-nums mt-0.5" style={{ color: 'var(--income)' }}>
                      {formatCompactRp(cashTotal, { masked: hideBalances })}
                    </p>
                  </div>
                </div>
              </div>
            </motion.section>

            {/* Transactions Overview Area Chart Card */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.05 }}
              aria-label="Ringkasan arus transaksi"
              className="lg:col-span-7 rounded-3xl p-5 border flex flex-col justify-between"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-lift)'
              }}
            >
              <div className="flex flex-wrap items-start justify-between gap-2 mb-2">
                <div>
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Ringkasan Transaksi
                  </span>
                  <p className="font-display font-bold text-xl sm:text-2xl tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
                    {formatRp((insights?.monthIncome || 0) + (insights?.monthExpense || 0), { masked: hideBalances })}
                  </p>
                </div>
                <div className="flex items-center gap-3 text-[11px] font-semibold">
                  <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#7C5CFC' }} />
                    Pemasukan
                  </span>
                  <span className="inline-flex items-center gap-1.5" style={{ color: 'var(--text-secondary)' }}>
                    <span className="w-2 h-2 rounded-full" style={{ backgroundColor: '#48C9B0' }} />
                    Pengeluaran
                  </span>
                  <button
                    type="button"
                    onClick={() => onNavigate('insights')}
                    className="px-2.5 py-1 rounded-lg border text-[11px] font-bold"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    Detail
                  </button>
                </div>
              </div>

              <TransactionsAreaChart data={insights?.cashflow6m || []} hideBalances={hideBalances} />
            </motion.section>
          </div>

          {/* Row 2: Financial Goals + All Expenses Donut Chart */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5">
            {/* Financial Goals Card */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.08 }}
              aria-label="Target tabungan"
              className="lg:col-span-7 rounded-3xl p-5 border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-lift)'
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-4">
                <h2 className="font-display font-bold text-base sm:text-lg" style={{ color: 'var(--text-primary)' }}>
                  Target Tabungan
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('goals')}
                  aria-label="Lihat semua target tabungan"
                  className="w-9 h-9 rounded-xl border flex items-center justify-center"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <ChevronRightIcon size={16} />
                </button>
              </div>

              {activeGoals.length === 0 ? (
                <div className="rounded-2xl p-5 text-center border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
                  <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Belum ada target tabungan aktif
                  </p>
                  <button
                    type="button"
                    onClick={() => onNavigate('goals')}
                    className="mt-2.5 min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white"
                    style={{ backgroundColor: 'var(--sage-btn)' }}
                  >
                    + Buat Target Baru
                  </button>
                </div>
              ) : (
                <ul className="space-y-3">
                  {activeGoals.map((g, idx) => (
                    <li
                      key={g.id}
                      className="rounded-2xl p-3 border flex items-center justify-between gap-3"
                      style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <CircularGoalRing
                          percent={g.percent}
                          color={GOAL_RING_COLORS[idx % GOAL_RING_COLORS.length]}
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                            {g.name}
                          </p>
                          <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                            {g.deadline ? `Tenggat: ${formatDateIndo(g.deadline)}` : 'Target aktif'}
                          </p>
                        </div>
                      </div>

                      <div className="grid grid-cols-2 gap-3 text-right shrink-0 tabular-nums">
                        <div>
                          <span className="block text-[10px]" style={{ color: 'var(--text-secondary)' }}>Terkumpul</span>
                          <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                            {formatCompactRp(g.saved_amount, { masked: hideBalances })}
                          </span>
                        </div>
                        <div>
                          <span className="block text-[10px]" style={{ color: 'var(--text-secondary)' }}>Target</span>
                          <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                            {formatCompactRp(g.target_amount, { masked: hideBalances })}
                          </span>
                        </div>
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </motion.section>

            {/* All Expenses Donut Chart Card */}
            <motion.section
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: 0.1 }}
              aria-label="Komposisi pengeluaran"
              className="lg:col-span-5 rounded-3xl p-5 border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-lift)'
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-3">
                <h2 className="font-display font-bold text-base sm:text-lg" style={{ color: 'var(--text-primary)' }}>
                  Semua Pengeluaran
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('insights')}
                  aria-label="Buka analisa pengeluaran"
                  className="text-xs font-bold"
                  style={{ color: 'var(--sage-600)' }}
                >
                  Analisa
                </button>
              </div>

              <ExpensesDonutChart
                categories={insights?.categoryBreakdown || []}
                totalExpense={insights?.monthExpense || 0}
                hideBalances={hideBalances}
              />
            </motion.section>
          </div>
        </div>

        {/* RIGHT SIDEBAR BENTO (4 cols): Your Cards + Daily Limit + Recent Transactions */}
        <div className="xl:col-span-4 space-y-5">
          {accounts.length === 0 ? (
            <EmptyState
              title="Buat Dompet Atas Nama Anda & Pasangan"
              description="Klik tombol di bawah untuk langsung membuat paket dompet Taka & Salsa (BCA, SeaBank, GoPay, DANA, dan Cash Tunai untuk masing-masing orang)."
              actionLabel="Buat Paket Dompet Taka & Salsa"
              onAction={onSetupCoupleWallets}
              secondaryLabel="Tambah Satu per Satu"
              onSecondary={() => onAddAccount('Taka')}
            />
          ) : (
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
          )}

          {/* Daily Transactions Limit (Segmented Bar like Finity) */}
          <section
            aria-label="Batas belanja harian"
            className="rounded-3xl p-5 border space-y-3"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-lift)'
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <h2 className="font-display font-bold text-sm sm:text-base" style={{ color: 'var(--text-primary)' }}>
                Batas Belanja Harian
              </h2>
              <button
                type="button"
                onClick={onTestAlarm}
                className="text-[11px] font-bold px-2.5 py-1 rounded-lg border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--sage-600)' }}
              >
                Tes Alarm
              </button>
            </div>

            <div className="grid grid-cols-10 gap-1.5" aria-hidden="true">
              {Array.from({ length: dailySegments }).map((_, idx) => {
                const active = idx < filledSegments;
                const barColor = dailyPercent >= 100
                  ? 'var(--danger)'
                  : dailyPercent >= 80
                    ? 'var(--warning)'
                    : 'var(--sage-btn)';
                return (
                  <span
                    key={idx}
                    className="h-2.5 rounded-full transition-colors"
                    style={{ backgroundColor: active ? barColor : 'var(--gauge-track)' }}
                  />
                );
              })}
            </div>

            <div className="flex items-center justify-between text-xs tabular-nums">
              <span style={{ color: 'var(--text-secondary)' }}>
                {formatRp(dailyBudget?.spent || 0, { masked: hideBalances })} dari {formatRp(dailyBudget?.limit || 0, { masked: hideBalances })}
              </span>
              <span className="font-bold" style={{ color: dailyPercent >= 100 ? 'var(--danger-ink)' : 'var(--text-primary)' }}>
                {dailyPercent}%
              </span>
            </div>
          </section>

          {/* Recent Transactions */}
          {accounts.length > 0 && (
            <section
              aria-label="Transaksi terbaru"
              className="rounded-3xl p-5 border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                boxShadow: 'var(--shadow-lift)'
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-3.5">
                <h2 className="font-display font-bold text-base" style={{ color: 'var(--text-primary)' }}>
                  Transaksi Terbaru
                </h2>
                <button
                  type="button"
                  onClick={() => onNavigate('transactions')}
                  aria-label="Lihat semua transaksi"
                  className="w-9 h-9 rounded-xl border flex items-center justify-center"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <ChevronRightIcon size={16} />
                </button>
              </div>

              {filteredRecentTx.length === 0 ? (
                <p className="text-xs py-4 text-center" style={{ color: 'var(--text-secondary)' }}>
                  Belum ada transaksi dicatat.
                </p>
              ) : (
                <ul className="space-y-2.5">
                  {filteredRecentTx.map((tx) => {
                    const isIncome = tx.type === 'income';
                    const isTransfer = tx.type === 'transfer';
                    const srcLabel = formatTxAccountBadge(tx.account_name, tx.account_owner);

                    return (
                      <li key={tx.id}>
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="w-full rounded-2xl p-2.5 border flex items-center justify-between gap-2.5 text-left transition-opacity hover:opacity-85"
                          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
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
                              <p className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                {tx.note || tx.category}
                              </p>
                              <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                                {srcLabel} | {formatDateIndo(tx.occurred_date)} {formatTimeShort(tx.occurred_at)}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p
                              className="font-display font-bold text-xs tabular-nums"
                              style={{ color: isIncome ? 'var(--income)' : isTransfer ? 'var(--text-primary)' : 'var(--danger-ink)' }}
                            >
                              {isIncome ? '+' : isTransfer ? '' : '-'}
                              {formatRp(tx.amount, { masked: hideBalances })}
                            </p>
                            <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                              {isIncome ? 'Masuk' : isTransfer ? 'Transfer' : 'Keluar'}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
