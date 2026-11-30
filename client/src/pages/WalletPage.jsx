import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import WalletPocket from '../components/WalletPocket.jsx';
import { EmptyState } from '../components/StateViews.jsx';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  CategoryBadgeGlyph,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  LedgerIcon,
  PlusIcon,
  TransferIcon
} from '../components/Icons.jsx';
import { ExpensesDonutChart, TransactionReportsBarChart } from '../components/ModernCharts.jsx';
import AnimatedNumber from '../components/AnimatedNumber.jsx';
import { formatCompactRp, formatDateIndo, formatRp, formatTimeShort } from '../lib/formatters.js';

function formatTxAccountBadge(name, owner) {
  if (!name) return '';
  if (!owner) return name;
  return name.toLowerCase().includes(owner.toLowerCase()) ? name : `${name} (${owner})`;
}

const CONTAINER_VARIANTS = {
  hidden: { opacity: 0 },
  visible: {
    opacity: 1,
    transition: { staggerChildren: 0.05 }
  }
};

const ITEM_VARIANTS = {
  hidden: { opacity: 0, y: 12 },
  visible: {
    opacity: 1,
    y: 0,
    transition: { type: 'spring', stiffness: 320, damping: 26 }
  }
};

export default function WalletPage({
  accounts,
  accountSummary,
  transactions,
  dailyBudget,
  insights,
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

  const cashTotal = useMemo(
    () =>
      accounts
        .filter((a) => a.type === 'cash')
        .reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [accounts]
  );

  const dailyPercent = Math.min(100, Math.max(0, Number(dailyBudget?.percent || 0)));
  const dailySegments = 10;
  const filledSegments = Math.round((dailyPercent / 100) * dailySegments);

  return (
    <motion.div
      variants={CONTAINER_VARIANTS}
      initial="hidden"
      animate="visible"
      className="space-y-5"
    >
      {/* Top Header Bar: Title + Search Input + Quick Actions */}
      <motion.div variants={ITEM_VARIANTS} className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-2xl sm:text-3xl tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Beranda
          </h1>
          <p className="text-xs sm:text-sm" style={{ color: 'var(--text-secondary)' }}>
            Keuangan pribadi &amp; pasangan ({settings?.profile_name || 'Taka & Salsa'})
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 flex-1 sm:flex-initial justify-end">
          <div className="relative min-w-[200px] sm:w-64">
            <label htmlFor="dash-search" className="sr-only">Cari transaksi atau dompet</label>
            <input
              id="dash-search"
              type="search"
              placeholder="Cari di sini..."
              value={searchQuery}
              onChange={(e) => setSearchQuery(e.target.value)}
              className="w-full min-h-10 pl-3.5 pr-3 rounded-full border text-xs sm:text-sm"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            />
          </div>

          <motion.button
            type="button"
            whileHover={{ scale: 1.02 }}
            whileTap={{ scale: 0.96 }}
            onClick={onToggleHide}
            aria-label={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
            className="min-w-10 min-h-10 px-3 rounded-full border flex items-center justify-center"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)'
            }}
          >
            {hideBalances ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
          </motion.button>
        </div>
      </motion.div>

      {/* Paycent 12-Column Grid */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        {/* LEFT 8 COLUMNS: 3 KPI Cards + Transaction Reports Bar Chart + Recent Transactions */}
        <div className="xl:col-span-8 space-y-5">
          {/* Row 1: 3 KPI Cards (Total Balance, Debit/Pengeluaran, Credit/Pemasukan) */}
          <motion.div variants={ITEM_VARIANTS} className="grid grid-cols-1 sm:grid-cols-3 gap-4">
            {/* KPI 1: Total Balance (Electric Blue Glow) */}
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="relative overflow-hidden rounded-3xl p-4 sm:p-5 border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'rgba(56, 189, 248, 0.35)',
                boxShadow: 'var(--shadow-lift)'
              }}
            >
              <div
                className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full opacity-20 pointer-events-none"
                style={{ background: 'radial-gradient(circle, #38BDF8 0%, transparent 70%)' }}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Total Saldo
              </span>
              <p className="font-display font-bold text-xl sm:text-2xl tabular-nums mt-1.5 truncate" style={{ color: 'var(--text-primary)' }}>
                <AnimatedNumber value={accountSummary.netWorth} masked={hideBalances} />
              </p>
              <p className="text-[11px] font-semibold mt-1.5 tabular-nums" style={{ color: '#38BDF8' }}>
                Cash tunai: {formatCompactRp(cashTotal, { masked: hideBalances })}
              </p>
            </motion.div>

            {/* KPI 2: Debit / Pengeluaran (Rose Glow) */}
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="relative overflow-hidden rounded-3xl p-4 sm:p-5 border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'rgba(244, 63, 94, 0.28)',
                boxShadow: 'var(--shadow-lift)'
              }}
            >
              <div
                className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full opacity-20 pointer-events-none"
                style={{ background: 'radial-gradient(circle, #F43F5E 0%, transparent 70%)' }}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Pengeluaran (Debit)
              </span>
              <p className="font-display font-bold text-xl sm:text-2xl tabular-nums mt-1.5 truncate" style={{ color: 'var(--text-primary)' }}>
                <AnimatedNumber value={insights?.monthExpense || 0} masked={hideBalances} />
              </p>
              <p className="text-[11px] font-semibold mt-1.5 tabular-nums" style={{ color: 'var(--danger-ink)' }}>
                Rata-rata {formatCompactRp(insights?.avgDailyExpense || 0, { masked: hideBalances })}/hari
              </p>
            </motion.div>

            {/* KPI 3: Credit / Pemasukan (Emerald Glow) */}
            <motion.div
              whileHover={{ y: -3 }}
              transition={{ type: 'spring', stiffness: 360, damping: 24 }}
              className="relative overflow-hidden rounded-3xl p-4 sm:p-5 border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'rgba(16, 185, 129, 0.28)',
                boxShadow: 'var(--shadow-lift)'
              }}
            >
              <div
                className="absolute -right-6 -bottom-6 w-24 h-24 rounded-full opacity-20 pointer-events-none"
                style={{ background: 'radial-gradient(circle, #10B981 0%, transparent 70%)' }}
                aria-hidden="true"
              />
              <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Pemasukan (Credit)
              </span>
              <p className="font-display font-bold text-xl sm:text-2xl tabular-nums mt-1.5 truncate" style={{ color: 'var(--text-primary)' }}>
                <AnimatedNumber value={insights?.monthIncome || 0} masked={hideBalances} />
              </p>
              <p className="text-[11px] font-semibold mt-1.5 tabular-nums" style={{ color: 'var(--income)' }}>
                Rasio Tabung: {insights?.savingsRate || 0}%
              </p>
            </motion.div>
          </motion.div>

          {/* Row 2: Transaction Reports Striped Bar Chart */}
          <motion.section
            variants={ITEM_VARIANTS}
            aria-label="Laporan transaksi bulanan"
            className="rounded-3xl p-5 border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-lift)'
            }}
          >
            <div className="flex flex-wrap items-center justify-between gap-2 mb-2">
              <div>
                <h2 className="font-display font-bold text-base sm:text-lg" style={{ color: 'var(--text-primary)' }}>
                  Laporan Transaksi
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Grafik pergerakan transaksi 6 bulan terakhir (klik atau sentuh batang untuk detail)
                </p>
              </div>
              <button
                type="button"
                onClick={() => onNavigate('insights')}
                className="min-h-9 px-3 py-1 rounded-xl text-xs font-bold border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              >
                Analisa Tahunan
              </button>
            </div>

            <TransactionReportsBarChart data={insights?.cashflow6m || []} hideBalances={hideBalances} />
          </motion.section>

          {/* Row 3: Recent Transactions Table */}
          <motion.section
            variants={ITEM_VARIANTS}
            aria-label="Transaksi terbaru"
            className="rounded-3xl p-5 border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-lift)'
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-4">
              <h2 className="font-display font-bold text-base sm:text-lg" style={{ color: 'var(--text-primary)' }}>
                Transaksi Terbaru
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('transactions')}
                className="min-h-9 px-3 py-1 rounded-xl text-xs font-bold border flex items-center gap-1"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              >
                <span>Semua</span>
                <ChevronRightIcon size={14} />
              </button>
            </div>

            {filteredRecentTx.length === 0 ? (
              <p className="text-xs py-6 text-center" style={{ color: 'var(--text-secondary)' }}>
                Belum ada transaksi yang cocok. Catat transaksi baru atau impor mutasi rekening.
              </p>
            ) : (
              <div className="space-y-2">
                {filteredRecentTx.map((tx, idx) => {
                  const isIncome = tx.type === 'income';
                  const isTransfer = tx.type === 'transfer';
                  const srcLabel = formatTxAccountBadge(tx.account_name, tx.account_owner);

                  return (
                    <motion.button
                      key={tx.id}
                      type="button"
                      initial={{ opacity: 0, x: -8 }}
                      animate={{ opacity: 1, x: 0 }}
                      transition={{ delay: idx * 0.03 }}
                      whileHover={{ x: 3 }}
                      onClick={() => onEditTransaction(tx)}
                      className="w-full rounded-2xl p-3 border grid grid-cols-12 items-center gap-2 text-left transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-subtle)'
                      }}
                    >
                      <div className="col-span-6 sm:col-span-5 flex items-center gap-2.5 min-w-0">
                        <span
                          className="w-9 h-9 rounded-xl flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: isIncome ? 'var(--income-bg)' : 'var(--bg-surface)',
                            color: isIncome ? 'var(--income)' : '#38BDF8'
                          }}
                        >
                          <CategoryBadgeGlyph category={tx.category} type={tx.type} />
                        </span>
                        <div className="min-w-0">
                          <p className="text-xs sm:text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                            {tx.note || tx.category}
                          </p>
                          <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                            {srcLabel}
                          </p>
                        </div>
                      </div>

                      <div className="col-span-6 sm:col-span-3 text-right sm:text-left">
                        <span
                          className="font-display font-bold text-xs sm:text-sm tabular-nums"
                          style={{ color: isIncome ? 'var(--income)' : isTransfer ? '#38BDF8' : 'var(--danger-ink)' }}
                        >
                          {isIncome ? '+' : isTransfer ? '' : '-'}
                          {formatRp(tx.amount, { masked: hideBalances })}
                        </span>
                      </div>

                      <div className="hidden sm:block sm:col-span-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateIndo(tx.occurred_date)}
                      </div>

                      <div className="hidden sm:flex sm:col-span-2 items-center justify-end gap-1.5">
                        <span
                          className="px-2 py-0.5 rounded-lg text-[10px] font-bold"
                          style={{
                            backgroundColor: isIncome ? 'var(--income-bg)' : isTransfer ? 'var(--sage-soft)' : 'var(--danger-bg)',
                            color: isIncome ? 'var(--income)' : isTransfer ? '#38BDF8' : 'var(--danger-ink)'
                          }}
                        >
                          {isIncome ? 'Masuk' : isTransfer ? 'Transfer' : 'Keluar'}
                        </span>
                        <span className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>
                          {formatTimeShort(tx.occurred_at)}
                        </span>
                      </div>
                    </motion.button>
                  );
                })}
              </div>
            )}
          </motion.section>
        </div>

        {/* RIGHT 4 COLUMNS: My Cards + 4 Quick Action Buttons + Expenses Donut + Daily Limit */}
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
            <motion.div variants={ITEM_VARIANTS} className="space-y-4">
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

              {/* 4 Paycent Quick Action Buttons (Add, Send/Transfer, Receive/Income, Mutasi) */}
              <div className="grid grid-cols-4 gap-2">
                {[
                  { label: 'Catat', Icon: PlusIcon, onClick: () => onOpenQuickLog('expense'), accent: '#38BDF8' },
                  { label: 'Transfer', Icon: TransferIcon, onClick: () => onOpenQuickLog('transfer'), accent: '#2563EB' },
                  { label: 'Terima', Icon: ArrowDownIcon, onClick: () => onOpenQuickLog('income'), accent: '#10B981' },
                  { label: 'Mutasi', Icon: LedgerIcon, onClick: onOpenImport, accent: '#EC4899' }
                ].map((act) => (
                  <motion.button
                    key={act.label}
                    type="button"
                    whileHover={{ y: -2, scale: 1.02 }}
                    whileTap={{ scale: 0.94 }}
                    onClick={act.onClick}
                    className="rounded-2xl py-3 px-2 border flex flex-col items-center justify-center gap-1.5"
                    style={{
                      backgroundColor: 'var(--bg-surface)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)'
                    }}
                  >
                    <span
                      className="w-9 h-9 rounded-xl flex items-center justify-center"
                      style={{ backgroundColor: 'var(--bg-subtle)', color: act.accent }}
                    >
                      <act.Icon size={17} />
                    </span>
                    <span className="text-[11px] font-bold">{act.label}</span>
                  </motion.button>
                ))}
              </div>
            </motion.div>
          )}

          {/* Expenses Donut Card */}
          <motion.section
            variants={ITEM_VARIANTS}
            aria-label="Komposisi pengeluaran"
            className="rounded-3xl p-5 border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-lift)'
            }}
          >
            <div className="flex items-center justify-between gap-2 mb-3">
              <h2 className="font-display font-bold text-base" style={{ color: 'var(--text-primary)' }}>
                Pengeluaran
              </h2>
              <button
                type="button"
                onClick={() => onNavigate('insights')}
                className="px-2.5 py-1 rounded-lg border text-[11px] font-semibold"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
              >
                Bulanan
              </button>
            </div>

            <ExpensesDonutChart
              categories={insights?.categoryBreakdown || []}
              totalExpense={insights?.monthExpense || 0}
              hideBalances={hideBalances}
            />
          </motion.section>

          {/* Daily Limit Compact Card */}
          <motion.section
            variants={ITEM_VARIANTS}
            aria-label="Batas belanja harian"
            className="rounded-3xl p-4 border space-y-2.5"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-lift)'
            }}
          >
            <div className="flex items-center justify-between gap-2">
              <span className="font-display font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                Batas Belanja Harian
              </span>
              <button
                type="button"
                onClick={onTestAlarm}
                className="text-[11px] font-bold px-2.5 py-1 rounded-lg border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: '#38BDF8' }}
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
                  <motion.span
                    key={idx}
                    initial={{ scaleX: 0 }}
                    animate={{ scaleX: 1 }}
                    transition={{ delay: idx * 0.025 }}
                    className="h-2 rounded-full origin-left"
                    style={{ backgroundColor: active ? barColor : 'var(--gauge-track)' }}
                  />
                );
              })}
            </div>

            <div className="flex items-center justify-between text-xs tabular-nums">
              <span style={{ color: 'var(--text-secondary)' }}>
                {formatRp(dailyBudget?.spent || 0, { masked: hideBalances })} / {formatRp(dailyBudget?.limit || 0, { masked: hideBalances })}
              </span>
              <span className="font-bold" style={{ color: dailyPercent >= 100 ? 'var(--danger-ink)' : '#38BDF8' }}>
                {dailyPercent}%
              </span>
            </div>
          </motion.section>
        </div>
      </div>
    </motion.div>
  );
}
