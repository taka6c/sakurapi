import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import BillsCard from '../components/BillsCard.jsx';
import SmartAuditCard from '../components/SmartAuditCard.jsx';
import BankCardVisual from '../components/BankCardVisual.jsx';
import { EmptyState } from '../components/StateViews.jsx';
import {
  BellAlarmIcon,
  BudgetIcon,
  ChevronRightIcon,
  EyeIcon,
  EyeOffIcon,
  InsightsIcon,
  LedgerIcon,
  PlusIcon,
  SettingsIcon,
  SyncIcon,
  TransferIcon
} from '../components/Icons.jsx';
import {
  computeMonthlyWalletStats,
  formatMonthLabel,
  formatPlainAmount,
  getAccountOwner,
  getWalletOwners
} from '../lib/formatters.js';
import InsightsPage from './InsightsPage.jsx';
import BudgetsPage from './BudgetsPage.jsx';
import GoalsPage from './GoalsPage.jsx';
import TransactionsPage from './TransactionsPage.jsx';

function ChevronDownIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M6 9.5L12 15.5L18 9.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

function FlameIcon({ size = 15 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
      <path d="M12 3c.5 3.2 4 5.1 4 9a4 4 0 1 1-8 0c0-1.6.7-3.1 1.7-4.4.4 1.3 1.4 2.1 2.3 2.4-.5-2.3-.5-4.7 0-7z" />
    </svg>
  );
}

export default function WalletPage({
  activeView = 'overview',
  onSelectView,
  accounts = [],
  transactions = [],
  dailyBudget,
  insights,
  insightsFilter,
  onChangeInsightsFilter,
  month,
  onChangeMonth,
  budgetData,
  goalsData,
  billsData,
  settings,
  theme,
  hideBalances,
  onToggleHide,
  onAddAccount,
  onViewWalletHistory,
  onSetupCoupleWallets,
  onOpenQuickLog,
  onOpenImport,
  onEditTransaction,
  onDeleteTransaction,
  onCleanupAudit,
  onConvertToTransfer,
  onReconcileWalletBalance,
  onAddCustomCategory,
  onSaveBudget,
  onDeleteBudget,
  onCreateGoal,
  onUpdateGoal,
  onContributeGoal,
  onDeleteGoal,
  onCreateBill,
  onPayBill,
  onDeleteBill,
  onNavigate,
  onSyncNow,
  syncing = false,
  isOnline = true,
  hasPendingSync = false,
  onTestAlarm,
  onMuteToday,
  onUnmute,
  onLoadDemo
}) {
  const [scopeFilter, setScopeFilter] = useState('all');
  const [scopeMenuOpen, setScopeMenuOpen] = useState(false);
  const [summaryCollapsed, setSummaryCollapsed] = useState(false);
  const [wideLayoutMode, setWideLayoutMode] = useState('grid');

  const walletOwners = useMemo(() => getWalletOwners(settings, accounts), [settings, accounts]);
  const fallbackOwner = walletOwners[0] || 'Taka';
  const sheetsActive = settings?.sheets_mode && settings.sheets_mode !== 'none';
  const dailyPercent = Math.max(0, Number(dailyBudget?.percent || 0));
  const unpaidBillsCount = Array.isArray(billsData?.bills)
    ? billsData.bills.filter((b) => !b.is_paid).length
    : 0;

  useEffect(() => {
    if (!scopeMenuOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setScopeMenuOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [scopeMenuOpen]);

  const scopeOptions = useMemo(() => {
    const base = [
      { id: 'all', label: 'Semua Dompet' },
      { id: 'debit', label: 'Debit & Bank' },
      { id: 'ewallet', label: 'E-Wallet & Tunai' },
      { id: 'credit', label: 'Kartu Kredit' }
    ];
    for (const owner of walletOwners) {
      base.push({ id: `owner:${owner}`, label: `Dompet ${owner}` });
    }
    return base;
  }, [walletOwners]);

  const activeScopeLabel = useMemo(
    () => scopeOptions.find((o) => o.id === scopeFilter)?.label || 'Semua Dompet',
    [scopeOptions, scopeFilter]
  );

  const filteredAccounts = useMemo(() => {
    if (scopeFilter === 'all') return accounts;
    if (scopeFilter === 'debit') {
      return accounts.filter((a) => a.type === 'bank' || a.type === 'savings');
    }
    if (scopeFilter === 'ewallet') {
      return accounts.filter((a) => a.type === 'ewallet' || a.type === 'cash');
    }
    if (scopeFilter === 'credit') {
      return accounts.filter((a) => a.type === 'credit');
    }
    if (scopeFilter.startsWith('owner:')) {
      const targetOwner = scopeFilter.slice(6).toLowerCase();
      return accounts.filter((a) => getAccountOwner(a, fallbackOwner).toLowerCase() === targetOwner);
    }
    return accounts;
  }, [accounts, scopeFilter, fallbackOwner]);

  const monthlyStats = useMemo(
    () => computeMonthlyWalletStats(filteredAccounts, transactions, month),
    [filteredAccounts, transactions, month]
  );

  const defaultOwnerForNew = scopeFilter.startsWith('owner:') ? scopeFilter.slice(6) : '';

  return (
    <motion.div
      initial={{ opacity: 0, y: 6 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.18 }}
      className="space-y-4 lg:space-y-5"
    >
      {/* VIEW 1: BERANDA RESPONSIF (ANDROID STACK -> TABLET 2-COL -> PC COCKPIT GRID) */}
      {activeView === 'overview' && (
        <div className="space-y-4 lg:space-y-5">
          {/* Reference Top Row: Bold Scope Dropdown Left + Status Capsule & Settings Right */}
          <div className="relative flex items-center justify-between gap-2 pt-0.5">
            <div className="relative min-w-0">
              <button
                type="button"
                onClick={() => setScopeMenuOpen((v) => !v)}
                aria-expanded={scopeMenuOpen}
                aria-label="Filter tampilan dompet"
                className="flex items-center gap-1.5 font-display font-bold text-[clamp(1.375rem,3.5vw,1.875rem)] tracking-tight text-left transition-opacity hover:opacity-85"
                style={{ color: 'var(--text-primary)' }}
              >
                <span className="truncate max-w-[210px] sm:max-w-[300px] lg:max-w-none">{activeScopeLabel}</span>
                <ChevronDownIcon
                  size={18}
                  className={`transition-transform duration-200 text-slate-400 shrink-0 ${scopeMenuOpen ? 'rotate-180' : ''}`}
                />
              </button>

              <AnimatePresence>
                {scopeMenuOpen && (
                  <>
                    <div
                      className="fixed inset-0 z-20"
                      onClick={() => setScopeMenuOpen(false)}
                      aria-hidden="true"
                    />
                    <motion.div
                      initial={{ opacity: 0, y: -6, scale: 0.96 }}
                      animate={{ opacity: 1, y: 0, scale: 1 }}
                      exit={{ opacity: 0, y: -6, scale: 0.96 }}
                      className="absolute left-0 top-11 z-30 w-56 rounded-2xl border p-1.5 shadow-2xl"
                      style={{ backgroundColor: '#161C26', borderColor: 'var(--border-subtle)' }}
                    >
                      {scopeOptions.map((opt) => {
                        const active = scopeFilter === opt.id;
                        return (
                          <button
                            key={opt.id}
                            type="button"
                            onClick={() => {
                              setScopeFilter(opt.id);
                              setScopeMenuOpen(false);
                            }}
                            className="w-full text-left px-3 py-2 rounded-xl text-xs font-bold flex items-center justify-between transition-colors"
                            style={{
                              backgroundColor: active ? 'var(--sage-soft)' : 'transparent',
                              color: active ? 'var(--sage-600)' : 'var(--text-primary)'
                            }}
                          >
                            <span>{opt.label}</span>
                            {active && <span className="w-2 h-2 rounded-full bg-blue-400" />}
                          </button>
                        );
                      })}
                    </motion.div>
                  </>
                )}
              </AnimatePresence>
            </div>

            {/* Top-Right Status Capsule (Daily Limit % + Sync Sheets) + Settings Button */}
            <div className="flex items-center gap-2 shrink-0">
              <div
                className="h-10 sm:h-11 px-3 rounded-full border flex items-center gap-2.5 shadow-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <button
                  type="button"
                  onClick={() => onSelectView?.('planning')}
                  title={`Batas belanja harian ${dailyPercent}% terpakai`}
                  aria-label={`Batas harian ${dailyPercent}%`}
                  className="flex items-center gap-1 text-xs font-bold tabular-nums hover:opacity-80"
                  style={{
                    color: dailyPercent >= 100
                      ? 'var(--danger-ink)'
                      : dailyPercent >= 80
                        ? 'var(--warning-ink)'
                        : 'var(--text-primary)'
                  }}
                >
                  <FlameIcon size={15} />
                  <span>{dailyPercent}%</span>
                </button>

                <span className="w-px h-4 bg-white/10" aria-hidden="true" />

                <button
                  type="button"
                  onClick={sheetsActive ? onSyncNow : () => onNavigate?.('settings')}
                  disabled={syncing}
                  title={
                    !isOnline
                      ? 'Offline (perubahan diantrekan)'
                      : hasPendingSync
                        ? 'Ada perubahan menunggu sinkronisasi'
                        : sheetsActive
                          ? 'Sinkronkan ke Google Sheets'
                          : 'Atur Google Sheets'
                  }
                  aria-label={sheetsActive ? 'Sinkronkan Google Sheets' : 'Atur Google Sheets'}
                  className="flex items-center gap-1.5 hover:opacity-80 text-xs font-semibold"
                  style={{
                    color: !isOnline
                      ? 'var(--warning-ink)'
                      : hasPendingSync
                        ? '#FBBF24'
                        : sheetsActive
                          ? 'var(--income)'
                          : 'var(--text-secondary)'
                  }}
                >
                  <SyncIcon size={15} className={syncing ? 'animate-spin' : ''} />
                  <span className="hidden md:inline">
                    {!isOnline ? 'Offline' : hasPendingSync ? 'Antre Sync' : sheetsActive ? 'Sheets' : 'Lokal'}
                  </span>
                </button>
              </div>

              <button
                type="button"
                onClick={() => onNavigate?.('settings')}
                aria-label="Pengaturan aplikasi"
                title="Pengaturan & Sync"
                className="min-w-10 h-10 sm:h-11 px-2.5 sm:px-3.5 rounded-full border flex items-center justify-center gap-1.5 shadow-sm hover:bg-white/10 transition-colors text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              >
                <SettingsIcon size={17} />
                <span className="hidden lg:inline">Pengaturan</span>
              </button>
            </div>
          </div>

          {/* 3-Tier Adaptive Body: Mobile 1-Col Stack -> Tablet 5/7 Cols -> PC 4/8 Sticky Split */}
          <div className="grid grid-cols-1 md:grid-cols-12 gap-4 lg:gap-6 items-start">
            {/* LEFT / TOP SUMMARY + QUICK CONTROLS */}
            <div className="md:col-span-5 lg:col-span-4 md:sticky md:top-5 space-y-3.5 min-w-0">
              {/* Remaining Monthly Summary Card (Collapsible -> Show Summary Bar) */}
              {summaryCollapsed ? (
                <button
                  type="button"
                  onClick={() => setSummaryCollapsed(false)}
                  className="w-full rounded-[20px] px-4 py-3 border flex items-center justify-between transition-colors hover:bg-white/[0.04]"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <span className="flex items-center gap-2.5 text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
                    <EyeIcon size={16} />
                    <span>Tampilkan ringkasan ({formatMonthLabel(month)})</span>
                  </span>
                  <ChevronDownIcon size={16} className="text-slate-400" />
                </button>
              ) : (
                <section
                  aria-label="Ringkasan saldo bulanan"
                  className="rounded-[24px] p-4 sm:p-5 border shadow-lg"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <button
                      type="button"
                      onClick={() => setSummaryCollapsed(true)}
                      className="text-xs font-medium flex items-center gap-1 hover:opacity-80"
                      style={{ color: 'var(--text-secondary)' }}
                      title="Ketuk untuk meringkas kartu"
                    >
                      <span>Sisa saldo</span>
                      <span>·</span>
                      <span>{formatMonthLabel(month)}</span>
                    </button>
                  </div>

                  <div className="flex items-center justify-between gap-2.5 mt-1.5">
                    <p
                      className="font-display font-bold text-[clamp(1.7rem,6vw,2.25rem)] md:text-[23px] lg:text-[28px] xl:text-[34px] leading-none tracking-tight tabular-nums min-w-0 truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {formatPlainAmount(monthlyStats.remaining, { masked: hideBalances })}
                    </p>

                    <button
                      type="button"
                      onClick={onToggleHide}
                      aria-label={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
                      className="w-10 h-10 rounded-full flex items-center justify-center border shrink-0 transition-colors hover:bg-white/10"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-secondary)'
                      }}
                    >
                      {hideBalances ? <EyeOffIcon size={16} /> : <EyeIcon size={16} />}
                    </button>
                  </div>

                  <div className="border-t my-4" style={{ borderColor: 'var(--border-subtle)' }} />

                  <div className="space-y-2 text-xs sm:text-[13px]">
                    <div className="flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--text-secondary)' }}>Awal bulan</span>
                      <span className="font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                        {formatPlainAmount(monthlyStats.startOfMonth, { masked: hideBalances })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--text-secondary)' }}>Uang masuk</span>
                      <span
                        className="font-bold tabular-nums"
                        style={{ color: monthlyStats.moneyIn > 0 ? 'var(--income)' : 'var(--text-primary)' }}
                      >
                        {formatPlainAmount(monthlyStats.moneyIn, { masked: hideBalances })}
                      </span>
                    </div>
                    <div className="flex items-center justify-between gap-2">
                      <span style={{ color: 'var(--text-secondary)' }}>Terpakai</span>
                      <span className="flex items-center gap-2 tabular-nums">
                        <span className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>
                          {monthlyStats.usedPercent}%
                        </span>
                        <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
                          {formatPlainAmount(monthlyStats.used, { masked: hideBalances })}
                        </span>
                      </span>
                    </div>
                  </div>
                </section>
              )}

              {/* Standalone Quick Transfer Row */}
              <button
                type="button"
                onClick={() => onOpenQuickLog?.('transfer', filteredAccounts[0]?.id || '')}
                className="w-full min-h-12 rounded-[20px] px-4 py-3 border flex items-center justify-between gap-3 transition-colors hover:bg-white/[0.04]"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <span className="flex items-center gap-2.5 text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                  <TransferIcon size={17} />
                  <span>Transfer</span>
                </span>
                <ChevronRightIcon size={17} className="text-slate-400" />
              </button>

              {/* Tablet & PC Quick Access Menu (Hidden on Android/Phone so mobile stays ultra-minimal) */}
              <div className="hidden md:grid grid-cols-2 gap-2.5 pt-1" aria-label="Pintasan menu Tablet dan PC">
                {[
                  {
                    id: 'transactions',
                    label: 'Transaksi',
                    meta: `${transactions.length} item`,
                    Icon: LedgerIcon,
                    color: '#60A5FA',
                    onClick: () => onSelectView?.('transactions')
                  },
                  {
                    id: 'bills',
                    label: 'Tagihan',
                    meta: unpaidBillsCount > 0 ? `${unpaidBillsCount} jatuh tempo` : 'Teratur',
                    Icon: BellAlarmIcon,
                    color: '#FBBF24',
                    onClick: () => onSelectView?.('bills')
                  },
                  {
                    id: 'planning',
                    label: 'Anggaran',
                    meta: `Harian ${dailyPercent}%`,
                    Icon: BudgetIcon,
                    color: '#10B981',
                    onClick: () => onSelectView?.('planning')
                  },
                  {
                    id: 'analytics',
                    label: 'Analisa',
                    meta: 'Audit & tren',
                    Icon: InsightsIcon,
                    color: '#A78BFA',
                    onClick: () => onSelectView?.('analytics')
                  }
                ].map((item) => {
                  const IconComp = item.Icon;
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className="rounded-2xl p-3 border text-left transition-colors hover:bg-white/[0.04]"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <IconComp size={15} style={{ color: item.color }} />
                        <ChevronRightIcon size={13} className="text-slate-500" />
                      </div>
                      <p className="text-xs font-bold mt-2 truncate" style={{ color: 'var(--text-primary)' }}>
                        {item.label}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                        {item.meta}
                      </p>
                    </button>
                  );
                })}
              </div>
            </div>

            {/* RIGHT / BOTTOM: CARDS SECTION (MOBILE STACK -> TABLET/PC ADAPTIVE GRID OR STACK) */}
            <section aria-label="Daftar dan tumpukan kartu dompet" className="md:col-span-7 lg:col-span-8 min-w-0 space-y-3">
              {filteredAccounts.length > 0 && (
                <div className="hidden md:flex flex-wrap items-center justify-between gap-2 px-0.5">
                  <p className="text-xs font-semibold whitespace-nowrap" style={{ color: 'var(--text-secondary)' }}>
                    {filteredAccounts.length} Kartu Aktif
                  </p>
                  <div className="flex items-center gap-2">
                    <div
                      className="inline-flex p-0.5 rounded-full border text-[11px] font-bold"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                    >
                      <button
                        type="button"
                        onClick={() => setWideLayoutMode('grid')}
                        className="px-3 py-1 rounded-full transition-colors"
                        style={{
                          backgroundColor: wideLayoutMode === 'grid' ? 'var(--sage-soft)' : 'transparent',
                          color: wideLayoutMode === 'grid' ? 'var(--sage-600)' : 'var(--text-secondary)'
                        }}
                      >
                        Grid Kartu
                      </button>
                      <button
                        type="button"
                        onClick={() => setWideLayoutMode('stack')}
                        className="px-3 py-1 rounded-full transition-colors"
                        style={{
                          backgroundColor: wideLayoutMode === 'stack' ? 'var(--sage-soft)' : 'transparent',
                          color: wideLayoutMode === 'stack' ? 'var(--sage-600)' : 'var(--text-secondary)'
                        }}
                      >
                        Tumpukan
                      </button>
                    </div>
                    <button
                      type="button"
                      onClick={() => onAddAccount?.(defaultOwnerForNew)}
                      className="h-8 px-3 rounded-full border text-xs font-bold flex items-center gap-1 hover:bg-white/10"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)'
                      }}
                    >
                      <PlusIcon size={13} />
                      <span>Tambah</span>
                    </button>
                  </div>
                </div>
              )}

              {filteredAccounts.length === 0 ? (
                <EmptyState
                  title={accounts.length === 0 ? 'Belum Ada Dompet' : 'Tidak Ada Kartu di Filter Ini'}
                  description={
                    accounts.length === 0
                      ? 'Buat paket dompet Taka & Salsa (BCA, SeaBank, GoPay, DANA, & Tunai) atau tambah manual.'
                      : 'Coba ubah filter di kiri atas atau tambahkan kartu baru ke kategori ini.'
                  }
                  actionLabel={accounts.length === 0 ? 'Buat Paket Taka & Salsa' : 'Tambah Dompet Baru'}
                  onAction={accounts.length === 0 ? onSetupCoupleWallets : () => onAddAccount?.(defaultOwnerForNew)}
                  secondaryLabel={accounts.length === 0 ? 'Tambah Manual' : 'Lihat Semua Dompet'}
                  onSecondary={accounts.length === 0 ? () => onAddAccount?.(defaultOwnerForNew) : () => setScopeFilter('all')}
                />
              ) : (
                <>
                  {/* MOBILE ALWAYS STACK, OR WIDE SCREEN WHEN MODE === 'stack' */}
                  <div className={wideLayoutMode === 'stack' ? 'block' : 'block md:hidden'}>
                    <div className="space-y-3">
                      <div className="flex flex-col">
                        {filteredAccounts.map((acc, index) => {
                          const isFrontCard = index === filteredAccounts.length - 1;
                          return (
                            <motion.button
                              key={acc.id}
                              type="button"
                              whileHover={{ y: isFrontCard ? -2 : -5 }}
                              whileTap={{ scale: 0.99 }}
                              transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                              onClick={() => onViewWalletHistory?.(acc)}
                              aria-label={`Buka detail kartu ${acc.name}`}
                              style={{ zIndex: index + 1 }}
                              className={`relative w-full text-left focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 rounded-[22px] ${
                                index === 0 ? '' : '-mt-5'
                              }`}
                            >
                              <BankCardVisual
                                account={acc}
                                variant={isFrontCard ? 'full' : 'strip'}
                                showBalanceBadge={true}
                                hideBalances={hideBalances}
                                fallbackOwner={fallbackOwner}
                                className={isFrontCard ? 'shadow-2xl' : 'shadow-lg'}
                              />
                            </motion.button>
                          );
                        })}
                      </div>

                      <div className="flex items-center justify-center gap-4 pt-1 md:hidden">
                        <button
                          type="button"
                          onClick={() => onAddAccount?.(defaultOwnerForNew)}
                          className="inline-flex items-center gap-1.5 min-h-10 px-4 py-1.5 rounded-full text-xs font-semibold border transition-colors hover:bg-white/10"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: 'var(--text-secondary)'
                          }}
                        >
                          <PlusIcon size={13} />
                          <span>Tambah Kartu / Dompet</span>
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* TABLET & PC CARD GRID (Visible md+ when wideLayoutMode === 'grid') */}
                  {wideLayoutMode === 'grid' && (
                    <div className="hidden md:grid md:grid-cols-1 lg:grid-cols-2 gap-4">
                      {filteredAccounts.map((acc) => (
                        <motion.button
                          key={acc.id}
                          type="button"
                          whileHover={{ y: -3 }}
                          whileTap={{ scale: 0.99 }}
                          transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                          onClick={() => onViewWalletHistory?.(acc)}
                          aria-label={`Buka detail kartu ${acc.name}`}
                          className="w-full text-left rounded-[22px] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <BankCardVisual
                            account={acc}
                            variant="full"
                            showBalanceBadge={true}
                            hideBalances={hideBalances}
                            fallbackOwner={fallbackOwner}
                            className="shadow-xl h-full"
                          />
                        </motion.button>
                      ))}
                    </div>
                  )}
                </>
              )}
            </section>
          </div>
        </div>
      )}

      {/* VIEW 2: RIWAYAT TRANSAKSI LENGKAP (VIA BENTO MENU) */}
      {activeView === 'transactions' && (
        <TransactionsPage
          transactions={transactions}
          accounts={accounts}
          settings={settings}
          hideBalances={hideBalances}
          onOpenQuickLog={onOpenQuickLog}
          onOpenImport={onOpenImport}
          onEditTransaction={onEditTransaction}
          onDeleteTransaction={onDeleteTransaction}
        />
      )}

      {/* VIEW 3: TENGGAT TAGIHAN & CICILAN (VIA BENTO MENU) */}
      {activeView === 'bills' && (
        <BillsCard
          billsData={billsData}
          accounts={accounts}
          settings={settings}
          hideBalances={hideBalances}
          onCreateBill={onCreateBill}
          onPayBill={onPayBill}
          onDeleteBill={onDeleteBill}
        />
      )}

      {/* VIEW 4: ANGGARAN & TARGET TABUNGAN (VIA BENTO MENU) */}
      {activeView === 'planning' && (
        <div className="space-y-6">
          <BudgetsPage
            month={month}
            onChangeMonth={onChangeMonth}
            budgetData={budgetData}
            settings={settings}
            onAddCustomCategory={onAddCustomCategory}
            hideBalances={hideBalances}
            onSaveBudget={onSaveBudget}
            onDeleteBudget={onDeleteBudget}
            onTestAlarm={onTestAlarm}
            onMuteToday={onMuteToday}
            onUnmute={onUnmute}
            onOpenSettings={() => onNavigate?.('settings')}
          />
          <div className="pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <GoalsPage
              goalsData={goalsData}
              accounts={accounts}
              settings={settings}
              hideBalances={hideBalances}
              onCreateGoal={onCreateGoal}
              onUpdateGoal={onUpdateGoal}
              onContributeGoal={onContributeGoal}
              onDeleteGoal={onDeleteGoal}
            />
          </div>
        </div>
      )}

      {/* VIEW 5: ANALISA & AUDIT MATEMATIKA (VIA BENTO MENU) */}
      {activeView === 'analytics' && (
        <div className="space-y-6">
          <SmartAuditCard
            transactions={transactions}
            accounts={accounts}
            budgets={budgetData?.categories || []}
            settings={settings}
            periodMode={insightsFilter?.mode || 'month'}
            month={insightsFilter?.month || month}
            year={insightsFilter?.year || month.slice(0, 4)}
            hideBalances={hideBalances}
            onDeleteTransaction={onDeleteTransaction}
            onCleanupAudit={onCleanupAudit}
            onConvertToTransfer={onConvertToTransfer}
            onReconcileWalletBalance={onReconcileWalletBalance}
          />
          <InsightsPage
            month={insightsFilter?.month || month}
            insightsFilter={insightsFilter}
            onChangeInsightsFilter={onChangeInsightsFilter}
            onChangeMonth={onChangeMonth}
            insights={insights}
            accounts={accounts}
            settings={settings}
            hideBalances={hideBalances}
            theme={theme}
            onOpenQuickLog={onOpenQuickLog}
            onLoadDemo={onLoadDemo}
          />
        </div>
      )}
    </motion.div>
  );
}
