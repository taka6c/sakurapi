import { motion } from 'framer-motion';
import {
  CARD_THEMES,
  formatCompactRp,
  formatDateIndo,
  formatMonthLabel,
  formatRp,
  getWalletOwners,
  shiftMonth
} from '../lib/formatters.js';
import AssetBubbleChart from '../components/AssetBubbleChart.jsx';
import { DailySpendTrendChart } from '../components/TrendCharts.jsx';
import { ExpensesDonutChart, TransactionReportsBarChart } from '../components/ModernCharts.jsx';
import { EmptyState } from '../components/StateViews.jsx';
import { ChevronLeftIcon, ChevronRightIcon } from '../components/Icons.jsx';
import AnimatedNumber from '../components/AnimatedNumber.jsx';

const PERIOD_MODES = [
  { id: 'month', label: 'Per Bulan' },
  { id: 'year', label: 'Per Tahun' },
  { id: 'all', label: 'Semua Waktu' }
];

export default function InsightsPage({
  month,
  insightsFilter,
  onChangeInsightsFilter,
  onChangeMonth,
  insights,
  accounts = [],
  settings = {},
  hideBalances,
  theme,
  onOpenQuickLog,
  onLoadDemo
}) {
  if (!insights) return null;

  const mode = insightsFilter?.mode || insights.mode || 'month';
  const year = insightsFilter?.year || insights.year || month.slice(0, 4);
  const owner = insightsFilter?.owner || insights.owner || 'all';
  const walletOwners = getWalletOwners(settings, accounts);

  const hasAnyData =
    insights.netWorth !== 0 ||
    insights.monthIncome > 0 ||
    insights.monthExpense > 0 ||
    (insights.assetAllocation || []).length > 0;

  const isSurplus = insights.monthNetDelta >= 0;
  const periodLabel =
    mode === 'all'
      ? 'Semua Waktu'
      : mode === 'year'
        ? `Tahun ${year}`
        : formatMonthLabel(month);

  function setMode(nextMode) {
    if (onChangeInsightsFilter) {
      onChangeInsightsFilter((prev) => ({ ...prev, mode: nextMode }));
    }
  }

  function setOwner(nextOwner) {
    if (onChangeInsightsFilter) {
      onChangeInsightsFilter((prev) => ({ ...prev, owner: nextOwner }));
    }
  }

  function stepPeriod(delta) {
    if (mode === 'year') {
      const nextY = String((Number(year) || 2026) + delta);
      if (onChangeInsightsFilter) {
        onChangeInsightsFilter((prev) => ({ ...prev, year: nextY, month: `${nextY}-${prev.month.slice(5, 7)}` }));
      }
    } else {
      onChangeMonth(shiftMonth(month, delta));
    }
  }

  return (
    <div className="space-y-5">
      {/* Period Mode Switcher, Navigator & Owner Filter */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-wrap items-center gap-2">
          <div
            className="inline-flex rounded-2xl p-1 border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            role="tablist"
            aria-label="Pilih rentang waktu analisa"
          >
            {PERIOD_MODES.map((m) => {
              const active = mode === m.id;
              return (
                <button
                  key={m.id}
                  type="button"
                  role="tab"
                  aria-selected={active}
                  onClick={() => setMode(m.id)}
                  className="relative min-h-10 px-3.5 py-1.5 rounded-xl text-xs sm:text-sm font-bold transition-colors"
                  style={{ color: active ? '#FFFFFF' : 'var(--text-secondary)' }}
                >
                  {active && (
                    <motion.span
                      layoutId="insights-mode-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-xl"
                      style={{ backgroundColor: 'var(--sage-btn)' }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{m.label}</span>
                </button>
              );
            })}
          </div>

          {mode !== 'all' && (
            <div
              className="inline-flex items-center gap-1 p-1 rounded-2xl border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => stepPeriod(-1)}
                aria-label={mode === 'year' ? 'Tahun sebelumnya' : 'Bulan sebelumnya'}
                className="min-w-10 min-h-10 flex items-center justify-center rounded-xl"
              >
                <ChevronLeftIcon size={18} />
              </button>
              <span className="px-2.5 font-display font-bold text-xs sm:text-sm" style={{ color: 'var(--text-primary)' }}>
                {periodLabel}
              </span>
              <button
                type="button"
                onClick={() => stepPeriod(1)}
                aria-label={mode === 'year' ? 'Tahun berikutnya' : 'Bulan berikutnya'}
                className="min-w-10 min-h-10 flex items-center justify-center rounded-xl"
              >
                <ChevronRightIcon size={18} />
              </button>
            </div>
          )}
        </div>

        {/* Owner Filter Pills */}
        <div
          className="inline-flex flex-wrap items-center gap-1 p-1 rounded-2xl border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          role="tablist"
          aria-label="Filter analisa berdasarkan pemilik dompet"
        >
          {[{ id: 'all', label: 'Gabungan' }, ...walletOwners.map((o) => ({ id: o, label: o }))].map((tab) => {
            const active = owner.toLowerCase() === tab.id.toLowerCase();
            return (
              <button
                key={tab.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setOwner(tab.id)}
                className="relative min-h-10 px-3 py-1.5 rounded-xl text-xs font-bold transition-colors"
                style={{ color: active ? '#FFFFFF' : 'var(--text-secondary)' }}
              >
                {active && (
                  <motion.span
                    layoutId="insights-owner-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-xl"
                    style={{ backgroundColor: 'var(--sage-btn)' }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {!hasAnyData ? (
        <EmptyState
          title="Belum Ada Data Untuk Dianalisa"
          description="Catat transaksi, impor mutasi rekening, atau tambahkan saldo dompet Anda agar grafik alokasi aset, performa dompet, dan arus kas muncul otomatis."
          actionLabel="Catat Transaksi Pertama"
          onAction={() => onOpenQuickLog('expense')}
          secondaryLabel="Muat Data Contoh"
          onSecondary={onLoadDemo}
        />
      ) : (
        <div className="space-y-5">
          {/* Top Row: Net Worth + 5 Key Metrics + Asset Allocation Bubbles */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <section
              aria-label="Ringkasan kekayaan bersih dan indikator keuangan"
              className="lg:col-span-5 rounded-3xl p-5 sm:p-6 border space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-start justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                    {owner === 'all' ? 'Kekayaan Bersih Gabungan' : `Kekayaan Bersih ${owner}`}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Periode: <strong>{periodLabel}</strong> ({insights.txCount || 0} transaksi)
                  </p>
                </div>
                <span
                  className="px-2.5 py-1 rounded-xl text-xs font-bold tabular-nums"
                  style={{
                    backgroundColor: (insights.savingsRate || 0) >= 20 ? 'var(--income-bg)' : 'var(--bg-subtle)',
                    color: (insights.savingsRate || 0) >= 20 ? 'var(--income)' : 'var(--text-primary)'
                  }}
                >
                  Tabung {insights.savingsRate || 0}%
                </span>
              </div>

              <div>
                <p className="font-display font-bold text-3xl sm:text-4xl tabular-nums" style={{ color: 'var(--text-primary)' }}>
                  <AnimatedNumber value={insights.netWorth} masked={hideBalances} />
                </p>
                <p
                  className="text-xs sm:text-sm font-semibold tabular-nums mt-1.5"
                  style={{ color: isSurplus ? 'var(--income)' : 'var(--danger-ink)' }}
                >
                  <AnimatedNumber value={insights.monthNetDelta} masked={hideBalances} signed /> ({isSurplus ? 'Surplus' : 'Defisit'} pada {periodLabel})
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-1">
                <div className="rounded-2xl px-2 py-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }} title={formatRp(insights.monthIncome, { masked: hideBalances })}>
                  <p className="text-xs font-bold tabular-nums whitespace-nowrap" style={{ color: 'var(--income)' }}>
                    {formatCompactRp(insights.monthIncome, { masked: hideBalances })}
                  </p>
                  <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>Pemasukan</p>
                </div>
                <div className="rounded-2xl px-2 py-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }} title={formatRp(insights.monthExpense, { masked: hideBalances })}>
                  <p className="text-xs font-bold tabular-nums whitespace-nowrap" style={{ color: 'var(--danger-ink)' }}>
                    {formatCompactRp(insights.monthExpense, { masked: hideBalances })}
                  </p>
                  <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>Pengeluaran</p>
                </div>
                <div className="rounded-2xl px-2 py-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }} title={formatRp(insights.avgDailyExpense || 0, { masked: hideBalances })}>
                  <p className="text-xs font-bold tabular-nums whitespace-nowrap" style={{ color: 'var(--text-primary)' }}>
                    {formatCompactRp(insights.avgDailyExpense || 0, { masked: hideBalances })}
                  </p>
                  <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>Rata-rata/Hari</p>
                </div>
              </div>
            </section>

            <section
              aria-label="Distribusi penyimpanan dana"
              className="lg:col-span-7 rounded-3xl p-5 sm:p-6 border space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                  Di Mana Dana Pasangan Tersimpan?
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Proporsi saldo rekening bank, dompet digital, dan cash tunai per pemilik ({periodLabel})
                </p>
              </div>

              {Array.isArray(insights.ownerBreakdown) && insights.ownerBreakdown.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {insights.ownerBreakdown.map((ob) => (
                    <div
                      key={ob.owner}
                      className="rounded-2xl p-3 border space-y-1"
                      style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                          Atas Nama {ob.owner}
                        </span>
                        <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {ob.count} dompet | Cash: {formatCompactRp(ob.cash, { masked: hideBalances })}
                        </span>
                      </div>
                      <p className="font-display font-bold text-base tabular-nums" style={{ color: 'var(--text-primary)' }}>
                        {formatRp(ob.netWorth, { masked: hideBalances })}
                      </p>
                      <div className="flex items-center justify-between text-[11px] tabular-nums pt-0.5">
                        <span style={{ color: 'var(--income)' }}>+{formatCompactRp(ob.income || 0, { masked: hideBalances })}</span>
                        <span style={{ color: 'var(--danger-ink)' }}>-{formatCompactRp(ob.expense || 0, { masked: hideBalances })}</span>
                      </div>
                    </div>
                  ))}
                </div>
              )}

              <AssetBubbleChart
                allocation={insights.assetAllocation}
                hideBalances={hideBalances}
                theme={theme}
              />
            </section>
          </div>

          {/* Per-Wallet Performance in Selected Period */}
          {Array.isArray(insights.walletPerformance) && insights.walletPerformance.length > 0 && (
            <section
              aria-label="Performa mutasi per dompet pada periode terpilih"
              className="rounded-3xl p-5 sm:p-6 border space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div>
                  <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                    Arus Dana Per Dompet ({periodLabel})
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Pergerakan uang masuk, uang keluar, dan saldo terkini di setiap rekening &amp; cash
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
                {insights.walletPerformance.map((w) => {
                  const cardTheme = CARD_THEMES[w.color_theme] || CARD_THEMES.sage;
                  return (
                    <div
                      key={w.id}
                      className="rounded-2xl p-3.5 border space-y-2"
                      style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <div className="flex items-center gap-2 min-w-0">
                          <span
                            className="w-2.5 h-2.5 rounded-full shrink-0"
                            style={{ background: cardTheme.bg }}
                            aria-hidden="true"
                          />
                          <span className="font-display font-bold text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                            {w.name}
                          </span>
                        </div>
                        <span
                          className="px-2 py-0.5 rounded-md text-[10px] font-bold shrink-0"
                          style={{ backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' }}
                        >
                          {w.owner}
                        </span>
                      </div>

                      <p className="font-display font-bold text-base tabular-nums" style={{ color: 'var(--text-primary)' }}>
                        {formatRp(w.balance, { masked: hideBalances })}
                      </p>

                      <div className="grid grid-cols-2 gap-2 pt-1 border-t text-[11px] tabular-nums" style={{ borderColor: 'var(--border-subtle)' }}>
                        <div>
                          <span className="block" style={{ color: 'var(--text-secondary)' }}>Masuk ({periodLabel})</span>
                          <span className="font-bold" style={{ color: 'var(--income)' }}>
                            +{formatCompactRp(w.inflow, { masked: hideBalances })}
                          </span>
                        </div>
                        <div className="text-right">
                          <span className="block" style={{ color: 'var(--text-secondary)' }}>Keluar ({periodLabel})</span>
                          <span className="font-bold" style={{ color: 'var(--danger-ink)' }}>
                            -{formatCompactRp(w.outflow, { masked: hideBalances })}
                          </span>
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          )}

          {/* Middle Row: 14-Day Daily Budget Limit Trend + Category Breakdown */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <section
              aria-label="Tren pengeluaran harian 14 hari terakhir"
              className="lg:col-span-7 rounded-3xl p-5 sm:p-6 border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                Apakah Belanja 14 Hari Terakhir Masih di Bawah Batas?
              </h2>
              <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
                Garis putus merah menandai batas maksimal belanja harian Anda
              </p>
              <DailySpendTrendChart data={insights.dailyTrend14d} hideBalances={hideBalances} />
            </section>

            <section
              aria-label="Komposisi pengeluaran per kategori"
              className="lg:col-span-5 rounded-3xl p-5 sm:p-6 border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                Ke Mana Pengeluaran {periodLabel}?
              </h2>
              <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
                Urutan kategori belanja terbesar pada {periodLabel}
              </p>

              {(insights.categoryBreakdown || []).length === 0 ? (
                <p className="text-sm py-4" style={{ color: 'var(--text-secondary)' }}>
                  Belum ada pengeluaran pada periode ini.
                </p>
              ) : (
                <ul className="space-y-3">
                  {insights.categoryBreakdown.map((item) => (
                    <li key={item.category} className="space-y-1.5">
                      <div className="flex items-center justify-between gap-2 text-xs sm:text-sm font-semibold">
                        <span className="truncate" style={{ color: 'var(--text-primary)' }}>{item.category}</span>
                        <span className="tabular-nums shrink-0" style={{ color: 'var(--text-primary)' }}>
                          {formatRp(item.spent, { masked: hideBalances })} ({item.percent}%)
                        </span>
                      </div>
                      <div className="h-2.5 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--gauge-track)' }}>
                        <div
                          className="h-full rounded-full"
                          style={{ width: `${Math.min(100, item.percent)}%`, backgroundColor: 'var(--sage-600)' }}
                        />
                      </div>
                    </li>
                  ))}
                </ul>
              )}
            </section>
          </div>

          {/* Bottom Row: Paycent Striped Cashflow Bar Chart + Expenses Donut & Top 5 */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <section
              aria-label="Perbandingan pemasukan dan pengeluaran"
              className="lg:col-span-8 rounded-3xl p-5 sm:p-6 border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-lift)' }}
            >
              <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                {mode === 'year' ? `Laporan Transaksi 12 Bulan Tahun ${year}` : 'Laporan Transaksi 6 Bulan Terakhir'}
              </h2>
              <p className="text-xs mb-3" style={{ color: 'var(--text-secondary)' }}>
                Sentuh atau arahkan kursor ke batang grafik untuk melihat rincian pemasukan dan pengeluaran
              </p>
              <TransactionReportsBarChart data={insights.cashflow6m} hideBalances={hideBalances} />
            </section>

            <section
              aria-label="Komposisi donat pengeluaran pada periode ini"
              className="lg:col-span-4 rounded-3xl p-5 sm:p-6 border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-lift)' }}
            >
              <h2 className="font-display font-bold text-lg mb-1" style={{ color: 'var(--text-primary)' }}>
                Ringkasan Pengeluaran
              </h2>
              <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
                Proporsi kategori terbesar pada {periodLabel}
              </p>
              <ExpensesDonutChart
                categories={insights.categoryBreakdown || []}
                totalExpense={insights.monthExpense || 0}
                hideBalances={hideBalances}
              />
            </section>
          </div>

          <section
            aria-label="5 pengeluaran terbesar pada periode ini"
            className="rounded-3xl p-5 sm:p-6 border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-lift)' }}
          >
            <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
              5 Pengeluaran Terbesar ({periodLabel})
            </h2>
            <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
              Transaksi keluar dengan nominal tertinggi pada periode terpilih
            </p>

            {(insights.topExpenses || []).length === 0 ? (
              <p className="text-sm py-4" style={{ color: 'var(--text-secondary)' }}>
                Belum ada pengeluaran pada periode ini.
              </p>
            ) : (
              <ul className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-3">
                {insights.topExpenses.map((tx, idx) => (
                  <li
                    key={tx.id}
                    className="rounded-2xl p-3.5 border flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <p className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        #{idx + 1} {tx.note || tx.category}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                        {tx.account_name} ({tx.account_owner}) | {formatDateIndo(tx.occurred_date)}
                      </p>
                    </div>
                    <span className="font-display font-bold text-xs sm:text-sm tabular-nums shrink-0" style={{ color: 'var(--danger-ink)' }}>
                      -{formatRp(tx.amount, { masked: hideBalances })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </section>
        </div>
      )}
    </div>
  );
}
