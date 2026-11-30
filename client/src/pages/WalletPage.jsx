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
import { formatCompactRp, formatRp } from '../lib/formatters.js';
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

  const cashTotal = useMemo(
    () =>
      accounts
        .filter((a) => a.type === 'cash')
        .reduce((sum, a) => sum + Number(a.balance || 0), 0),
    [accounts]
  );

  const healthScore = useMemo(() => {
    let score = 50;
    const sr = Number(insights?.savingsRate || 0);
    const dr = Number(insights?.debtRatio || 0);
    if (sr >= 20) score += 20;
    else if (sr > 0) score += 10;
    else if (sr < 0) score -= 15;
    if (dr <= 30) score += 15;
    else if (dr > 50) score -= 20;
    if (Number(accountSummary.netWorth || 0) > 0) score += 10;
    const dp = Number(dailyBudget?.percent || 0);
    if (dailyBudget?.limit > 0 && dp <= 100) score += 5;
    else if (dailyBudget?.limit > 0 && dp > 100) score -= 10;
    return Math.min(100, Math.max(0, score));
  }, [insights, accountSummary.netWorth, dailyBudget]);

  const dailyPercent = Math.min(100, Math.max(0, Number(dailyBudget?.percent || 0)));

  return (
    <motion.div
      initial={{ opacity: 0, y: 8 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.2 }}
      className="space-y-6"
    >
      {/* Compact Header + Quick Section Jump Links (All in One Single View) */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h1 className="font-display font-bold text-xl sm:text-2xl tracking-tight" style={{ color: 'var(--text-primary)' }}>
            Ringkasan Keuangan
          </h1>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            {settings?.profile_name || 'Taka & Salsa'} | Semua dompet, tagihan, analisa, anggaran, &amp; transaksi dalam satu tampilan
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
            onClick={onRequestResetAll}
            className="min-h-9 px-3 rounded-xl text-xs font-bold border"
            style={{
              backgroundColor: 'var(--danger-bg)',
              borderColor: 'var(--danger)',
              color: 'var(--danger-ink)'
            }}
          >
            Reset Data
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

      {/* Smooth Anchor Quick-Jump Strip */}
      <nav aria-label="Lompat ke bagian" className="flex flex-wrap items-center gap-1.5">
        {[
          { href: '#section-dompet', label: 'Dompet & Tagihan' },
          { href: '#section-audit', label: 'Cek Bocor & Double' },
          { href: '#section-analisa', label: 'Analisa' },
          { href: '#section-anggaran', label: 'Anggaran' },
          { href: '#section-target', label: 'Target Tabungan' },
          { href: '#section-transaksi', label: 'Riwayat Transaksi' }
        ].map((item) => (
          <a
            key={item.href}
            href={item.href}
            className="px-3 py-1.5 rounded-xl text-xs font-semibold border transition-colors hover:opacity-85"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-secondary)'
            }}
          >
            {item.label}
          </a>
        ))}
      </nav>

      {/* Compact 6-Card KPI Strip (Including Rasio Tabungan & Rasio Hutang) */}
      <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-3">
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
          <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>Periode aktif</p>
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
          className="rounded-2xl p-3.5 border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>RASIO TABUNGAN</p>
          <p
            className="font-display font-bold text-base sm:text-lg tabular-nums mt-1"
            style={{ color: (insights?.savingsRate || 0) >= 20 ? 'var(--income)' : (insights?.savingsRate || 0) >= 0 ? 'var(--warning-ink)' : 'var(--danger-ink)' }}
          >
            {insights?.savingsRate || 0}%
          </p>
          <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>Ideal &ge; 20%</p>
        </div>

        <div
          className="rounded-2xl p-3.5 border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>RASIO HUTANG</p>
          <p
            className="font-display font-bold text-base sm:text-lg tabular-nums mt-1"
            style={{ color: (insights?.debtRatio || 0) <= 30 ? 'var(--income)' : (insights?.debtRatio || 0) <= 50 ? 'var(--warning-ink)' : 'var(--danger-ink)' }}
          >
            {insights?.debtRatio || 0}%
          </p>
          <p className="text-[10px] mt-0.5 tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            Beban: {formatCompactRp(insights?.totalDebt || 0, { masked: hideBalances })}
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

      {/* SECTION 1: Dompet Pasangan + Tenggat Cicilan & Tagihan + Batas Harian */}
      <section id="section-dompet" className="grid grid-cols-1 xl:grid-cols-12 gap-4 items-start scroll-mt-16">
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

        <div className="xl:col-span-7 space-y-4">
          <BillsCard
            billsData={billsData}
            accounts={accounts}
            settings={settings}
            hideBalances={hideBalances}
            onCreateBill={onCreateBill}
            onPayBill={onPayBill}
            onDeleteBill={onDeleteBill}
          />

          <div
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
          </div>
        </div>
      </section>

      {/* SECTION 1B: Smart Auto-Audit (Bocor, Double, & Transfer ke Akun Lain) */}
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

      {/* SECTION 2: Analisa Lengkap (Per Bulan, Per Tahun, Semua Waktu) */}
      <section id="section-analisa" className="space-y-3 pt-2 border-t scroll-mt-16" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="font-display font-bold text-lg sm:text-xl" style={{ color: 'var(--text-primary)' }}>
          Analisa &amp; Arus Dana Per Dompet
        </h2>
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
      </section>

      {/* SECTION 3: Anggaran Bulanan */}
      <section id="section-anggaran" className="space-y-3 pt-2 border-t scroll-mt-16" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="font-display font-bold text-lg sm:text-xl" style={{ color: 'var(--text-primary)' }}>
          Anggaran Kategori Bulanan
        </h2>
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
      </section>

      {/* SECTION 4: Target Tabungan */}
      <section id="section-target" className="space-y-3 pt-2 border-t scroll-mt-16" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="font-display font-bold text-lg sm:text-xl" style={{ color: 'var(--text-primary)' }}>
          Target Tabungan Bersama
        </h2>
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
      </section>

      {/* SECTION 5: Riwayat Transaksi Lengkap */}
      <section id="section-transaksi" className="space-y-3 pt-2 border-t scroll-mt-16" style={{ borderColor: 'var(--border-subtle)' }}>
        <h2 className="font-display font-bold text-lg sm:text-xl" style={{ color: 'var(--text-primary)' }}>
          Riwayat Transaksi Lengkap
        </h2>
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
      </section>
    </motion.div>
  );
}
