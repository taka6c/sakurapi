import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import WalletPocket from '../components/WalletPocket.jsx';
import BillsCard from '../components/BillsCard.jsx';
import SmartAuditCard from '../components/SmartAuditCard.jsx';
import { EmptyState } from '../components/StateViews.jsx';
import {
  ArrowDownIcon,
  EyeIcon,
  EyeOffIcon,
  LedgerIcon,
  PlusIcon,
  TransferIcon
} from '../components/Icons.jsx';
import { CircularGoalRing } from '../components/ModernCharts.jsx';
import AnimatedNumber from '../components/AnimatedNumber.jsx';
import { formatCompactRp, formatDateIndo, formatRp } from '../lib/formatters.js';
import { computeFinancialHealthScore } from '../lib/smartAudit.js';
import InsightsPage from './InsightsPage.jsx';
import BudgetsPage from './BudgetsPage.jsx';
import GoalsPage from './GoalsPage.jsx';
import TransactionsPage from './TransactionsPage.jsx';

export default function WalletPage({
  accounts,
  accountSummary,
  transactions,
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
  onEditAccount,
  onViewWalletHistory,
  onSetupCoupleWallets,
  onOpenQuickLog,
  onOpenImport,
  onEditTransaction,
  onDeleteTransaction,
  onCleanupAudit,
  onConvertToTransfer,
  onReconcilePartnerCash,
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
  onTestAlarm,
  onMuteToday,
  onUnmute,
  onLoadDemo,
  onRequestResetAll
}) {
  const [activeOwner, setActiveOwner] = useState('all');
  const [activeView, setActiveView] = useState('overview');

  const recentTransactions = useMemo(
    () => (transactions || []).slice(0, 5),
    [transactions]
  );

  const cashTotal = useMemo(
    () =>
      accounts
        .filter((a) => a.type === 'cash')
        .reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [accounts]
  );

  const healthResult = useMemo(
    () =>
      computeFinancialHealthScore({
        savingsRate: insights?.savingsRate || 0,
        debtRatio: insights?.debtRatio || 0,
        totalAssets: accountSummary?.totalAssets || 0,
        monthExpense: insights?.monthExpense || 0,
        dailyBudgetPercent: dailyBudget?.percent || 0,
        hasData: accounts.length > 0 || transactions.length > 0
      }),
    [insights, accountSummary?.totalAssets, dailyBudget?.percent, accounts.length, transactions.length]
  );
  const healthScore = healthResult.score;

  const dailyPercent = Math.min(100, Math.max(0, Number(dailyBudget?.percent || 0)));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      {/* Compact Header */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-xl sm:text-2xl tracking-tight" style={{ color: 'var(--text-primary)' }}>
            RUMY WALLET
          </h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {settings?.profile_name || 'Taka & Salsa'} | Sinkron otomatis dengan Google Sheets
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onToggleHide}
            aria-label={hideBalances ? 'Tampilkan saldo' : 'Sembunyikan saldo'}
            className="min-w-9 min-h-9 px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)'
            }}
          >
            {hideBalances ? <EyeOffIcon size={15} /> : <EyeIcon size={15} />}
            <span className="hidden sm:inline">{hideBalances ? 'Tampilkan' : 'Sembunyikan'}</span>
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

      {/* Simple 4-Pill View Switcher */}
      <nav aria-label="Menu utama" className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
        {[
          { id: 'overview', label: 'Ringkasan' },
          { id: 'transactions', label: `Transaksi (${transactions.length})` },
          { id: 'planning', label: 'Anggaran & Target' },
          { id: 'analytics', label: 'Analisa & Audit' }
        ].map((tab) => {
          const isActive = activeView === tab.id;
          return (
            <button
              key={tab.id}
              type="button"
              onClick={() => setActiveView(tab.id)}
              className="relative px-3.5 py-2 rounded-xl text-xs font-bold border whitespace-nowrap transition-colors focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
              style={{
                backgroundColor: isActive ? 'var(--sage-btn)' : 'var(--bg-surface)',
                borderColor: isActive ? 'var(--sage-btn)' : 'var(--border-subtle)',
                color: isActive ? '#FFFFFF' : 'var(--text-secondary)'
              }}
            >
              {tab.label}
            </button>
          );
        })}
      </nav>

      {/* VIEW 1: RINGKASAN (CLEAN & COMPACT) */}
      {activeView === 'overview' && (
        <div className="space-y-4">
          {/* Compact 4-Card KPI Strip */}
          <div className="grid grid-cols-2 lg:grid-cols-4 gap-3">
            <div
              className="rounded-2xl p-3.5 border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>TOTAL SALDO</p>
              <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-1 truncate" style={{ color: 'var(--text-primary)' }}>
                <AnimatedNumber value={accountSummary.netWorth} masked={hideBalances} />
              </p>
              <p className="text-[10px] mt-0.5 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                Cash: {formatCompactRp(cashTotal, { masked: hideBalances })}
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
              <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                Rasio Tabungan: {insights?.savingsRate || 0}%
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
              <p className="text-[10px] mt-0.5 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                {formatCompactRp(insights?.avgDailyExpense || 0, { masked: hideBalances })}/hari
              </p>
            </div>

            <div
              className="rounded-2xl p-3.5 border flex items-center justify-between gap-2"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="min-w-0">
                <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>STATUS</p>
                <p
                  className="text-xs font-bold mt-1"
                  style={{ color: healthScore >= 70 ? 'var(--income)' : healthScore >= 45 ? 'var(--warning-ink)' : 'var(--danger-ink)' }}
                >
                  {healthResult.label}
                </p>
                <p className="text-[10px] mt-0.5 truncate" style={{ color: 'var(--text-secondary)' }}>
                  Harian {dailyPercent}%
                </p>
              </div>
              <CircularGoalRing
                percent={healthScore}
                size={40}
                color={healthScore >= 70 ? '#10B981' : healthScore >= 45 ? '#F59E0B' : '#F43F5E'}
              />
            </div>
          </div>

          {/* Main 2-Column Overview: Dompet + Tenggat Tagihan + 5 Transaksi Terakhir */}
          <section id="section-dompet" className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start">
            <div className="xl:col-span-5 space-y-3">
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
                <>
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
                    onViewWalletHistory={onViewWalletHistory}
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
                </>
              )}
            </div>

            <div className="xl:col-span-7 space-y-3">
              <BillsCard
                billsData={billsData}
                accounts={accounts}
                settings={settings}
                hideBalances={hideBalances}
                onCreateBill={onCreateBill}
                onPayBill={onPayBill}
                onDeleteBill={onDeleteBill}
              />

              {/* Compact 5 Recent Transactions Preview */}
              <div
                className="rounded-2xl p-4 border space-y-3"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-center justify-between gap-2">
                  <h2 className="font-display font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                    Transaksi Terakhir
                  </h2>
                  <button
                    type="button"
                    onClick={() => setActiveView('transactions')}
                    className="text-xs font-semibold hover:underline"
                    style={{ color: 'var(--sage-600)' }}
                  >
                    Lihat Semua ({transactions.length})
                  </button>
                </div>

                {recentTransactions.length === 0 ? (
                  <p className="text-xs py-3 text-center" style={{ color: 'var(--text-secondary)' }}>
                    Belum ada transaksi tercatat. Klik tombol Scan Struk / Catat di atas.
                  </p>
                ) : (
                  <ul className="space-y-1.5">
                    {recentTransactions.map((tx) => {
                      const isIncome = tx.type === 'income';
                      const isTransfer = tx.type === 'transfer';
                      return (
                        <li
                          key={tx.id}
                          onClick={() => onEditTransaction && onEditTransaction(tx)}
                          className="cursor-pointer rounded-xl px-3 py-2 border flex items-center justify-between gap-3 transition-opacity hover:opacity-90"
                          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                        >
                          <div className="min-w-0">
                            <p className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                              {tx.note || tx.category}
                            </p>
                            <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                              {formatDateIndo(tx.occurred_date)} | {tx.account_name}
                              {isTransfer && tx.to_account_name ? ` -> ${tx.to_account_name}` : ` | ${tx.category}`}
                            </p>
                          </div>
                          <span
                            className="font-display font-bold text-xs tabular-nums shrink-0"
                            style={{
                              color: isTransfer ? 'var(--sage-600)' : isIncome ? 'var(--income)' : 'var(--danger-ink)'
                            }}
                          >
                            {hideBalances
                              ? 'Rp ••••••'
                              : `${isIncome ? '+' : isTransfer ? '' : '-'}${formatRp(tx.amount)}`}
                          </span>
                        </li>
                      );
                    })}
                  </ul>
                )}
              </div>

              {/* Compact Daily Budget Bar */}
              <div
                className="rounded-2xl p-3.5 border space-y-2"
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
              </div>
            </div>
          </section>
        </div>
      )}

      {/* VIEW 2: RIWAYAT TRANSAKSI LENGKAP */}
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

      {/* VIEW 3: ANGGARAN & TARGET TABUNGAN */}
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
            onOpenSettings={() => onNavigate('settings')}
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

      {/* VIEW 4: ANALISA & AUDIT MATEMATIKA */}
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
            onReconcilePartnerCash={onReconcilePartnerCash}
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
