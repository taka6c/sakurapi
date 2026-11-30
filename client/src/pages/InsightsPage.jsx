import { formatCompactRp, formatMonthLabel, formatRp, shiftMonth } from '../lib/formatters.js';
import AssetBubbleChart from '../components/AssetBubbleChart.jsx';
import { CashflowBarChart, DailySpendTrendChart } from '../components/TrendCharts.jsx';
import { EmptyState } from '../components/StateViews.jsx';
import { ChevronLeftIcon, ChevronRightIcon } from '../components/Icons.jsx';
import AnimatedNumber from '../components/AnimatedNumber.jsx';

export default function InsightsPage({
  month,
  onChangeMonth,
  insights,
  hideBalances,
  theme,
  onOpenQuickLog,
  onLoadDemo
}) {
  if (!insights) return null;

  const hasAnyData =
    insights.netWorth !== 0 ||
    insights.monthIncome > 0 ||
    insights.monthExpense > 0 ||
    (insights.assetAllocation || []).length > 0;

  const isSurplus = insights.monthNetDelta >= 0;

  return (
    <div className="space-y-5">
      {/* Month Navigator */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-2xl border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(month, -1))}
            aria-label="Bulan sebelumnya"
            className="min-w-11 min-h-11 flex items-center justify-center rounded-xl"
          >
            <ChevronLeftIcon size={18} />
          </button>
          <span className="px-3 font-display font-bold text-sm sm:text-base" style={{ color: 'var(--text-primary)' }}>
            {formatMonthLabel(month)}
          </span>
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(month, 1))}
            aria-label="Bulan berikutnya"
            className="min-w-11 min-h-11 flex items-center justify-center rounded-xl"
          >
            <ChevronRightIcon size={18} />
          </button>
        </div>
      </div>

      {!hasAnyData ? (
        <EmptyState
          title="Belum Ada Data Untuk Dianalisa"
          description="Catat transaksi atau tambahkan saldo dompet Anda agar grafik alokasi aset, tren belanja harian, dan arus kas bulanan muncul secara otomatis."
          actionLabel="Catat Transaksi Pertama"
          onAction={() => onOpenQuickLog('expense')}
          secondaryLabel="Muat Data Contoh"
          onSecondary={onLoadDemo}
        />
      ) : (
        <div className="space-y-5">
          {/* Top Row: Net Worth Summary + Asset Allocation Bubbles */}
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
            <section
              aria-label="Ringkasan kekayaan bersih dan arus bulan ini"
              className="lg:col-span-5 rounded-3xl p-5 sm:p-6 border space-y-4"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                  Kekayaan Bersih
                </h2>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Total aset positif dikurangi kewajiban
                </p>
              </div>

              <div>
                <p className="font-display font-bold text-3xl sm:text-4xl tabular-nums" style={{ color: 'var(--text-primary)' }}>
                  <AnimatedNumber value={insights.netWorth} masked={hideBalances} />
                </p>
                <p
                  className="text-xs sm:text-sm font-semibold tabular-nums mt-1.5"
                  style={{ color: isSurplus ? 'var(--income)' : 'var(--danger-ink)' }}
                >
                  <AnimatedNumber value={insights.monthNetDelta} masked={hideBalances} signed /> ({isSurplus ? 'Surplus' : 'Defisit'} pada {formatMonthLabel(month)})
                </p>
              </div>

              <div className="grid grid-cols-3 gap-2 pt-2">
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
                <div className="rounded-2xl px-2 py-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }} title={formatRp(Math.abs(insights.monthNetDelta), { masked: hideBalances })}>
                  <p
                    className="text-xs font-bold tabular-nums whitespace-nowrap"
                    style={{ color: isSurplus ? 'var(--income)' : 'var(--danger-ink)' }}
                  >
                    {formatCompactRp(Math.abs(insights.monthNetDelta), { masked: hideBalances })}
                  </p>
                  <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>
                    {isSurplus ? 'Surplus' : 'Defisit'}
                  </p>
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
                  Proporsi saldo rekening bank, dompet digital, dan cash tunai per pemilik
                </p>
              </div>

              {Array.isArray(insights.ownerBreakdown) && insights.ownerBreakdown.length > 0 && (
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {insights.ownerBreakdown.map((ob) => (
                    <div
                      key={ob.owner}
                      className="rounded-2xl p-3 border"
                      style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                          Atas Nama {ob.owner}
                        </span>
                        <span className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                          {ob.count} dompet
                        </span>
                      </div>
                      <p className="font-display font-bold text-base tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
                        {formatRp(ob.netWorth, { masked: hideBalances })}
                      </p>
                      <p className="text-[11px] tabular-nums" style={{ color: 'var(--text-secondary)' }}>
                        Cash tunai: {formatRp(ob.cash, { masked: hideBalances })}
                      </p>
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
                Ke Mana Pengeluaran Bulan Ini?
              </h2>
              <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
                Urutan kategori belanja terbesar pada {formatMonthLabel(month)}
              </p>

              {(insights.categoryBreakdown || []).length === 0 ? (
                <p className="text-sm py-4" style={{ color: 'var(--text-secondary)' }}>
                  Belum ada pengeluaran pada bulan ini.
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

          {/* Bottom Row: 6-Month Income vs Expense */}
          <section
            aria-label="Perbandingan pemasukan dan pengeluaran 6 bulan"
            className="rounded-3xl p-5 sm:p-6 border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
              Bagaimana Arus Kas 6 Bulan Terakhir?
            </h2>
            <p className="text-xs mb-4" style={{ color: 'var(--text-secondary)' }}>
              Perbandingan total pemasukan dan pengeluaran bulanan
            </p>
            <CashflowBarChart data={insights.cashflow6m} hideBalances={hideBalances} />
          </section>
        </div>
      )}
    </div>
  );
}
