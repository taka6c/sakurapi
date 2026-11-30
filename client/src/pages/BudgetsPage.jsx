import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  getExpenseCategories,
  formatCompactRp,
  formatMonthLabel,
  formatRp,
  shiftMonth
} from '../lib/formatters.js';
import { SemiCircleGauge, ProgressRing } from '../components/Gauges.jsx';
import DailyBudgetGuard from '../components/DailyBudgetGuard.jsx';
import { EmptyState, Modal } from '../components/StateViews.jsx';
import { ChevronLeftIcon, ChevronRightIcon, PlusIcon, TrashIcon } from '../components/Icons.jsx';

export default function BudgetsPage({
  month,
  onChangeMonth,
  budgetData,
  settings = {},
  onAddCustomCategory,
  hideBalances,
  onSaveBudget,
  onDeleteBudget,
  onTestAlarm,
  onMuteToday,
  onUnmute,
  onOpenSettings
}) {
  const expenseCategories = getExpenseCategories(settings);
  const [modalOpen, setModalOpen] = useState(false);
  const [category, setCategory] = useState(expenseCategories[0]);
  const [limitAmount, setLimitAmount] = useState('');
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const overview = budgetData?.overview || { totalBudget: 0, totalSpent: 0, remaining: 0, percent: 0 };
  const categories = budgetData?.categories || [];
  const unbudgeted = budgetData?.unbudgetedCategories || [];
  const dailyBudget = budgetData?.dailyBudget || null;

  function openAddModal(prefillCategory = expenseCategories[0], prefillLimit = '') {
    setCategory(prefillCategory);
    setLimitAmount(prefillLimit ? String(prefillLimit) : '');
    setAddingCat(false);
    setNewCatName('');
    setError('');
    setModalOpen(true);
  }

  async function handleSaveInlineCategory() {
    const clean = newCatName.trim();
    if (!clean) return;
    if (onAddCustomCategory) {
      await onAddCustomCategory(clean, 'expense');
    }
    setCategory(clean);
    setNewCatName('');
    setAddingCat(false);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const num = Number(limitAmount);
    if (!category.trim() || num <= 0) {
      setError('Pilih kategori dan masukkan batas nominal lebih dari Rp 0.');
      return;
    }
    setSubmitting(true);
    try {
      await onSaveBudget({ month, category: category.trim(), amount_limit: num });
      setModalOpen(false);
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan anggaran.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className="space-y-5"
    >
      {/* Month Navigator & Add CTA */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex items-center gap-1 p-1 rounded-2xl border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <button
            type="button"
            onClick={() => onChangeMonth(shiftMonth(month, -1))}
            aria-label="Bulan sebelumnya"
            className="min-w-11 min-h-11 flex items-center justify-center rounded-xl hover:opacity-80"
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
            className="min-w-11 min-h-11 flex items-center justify-center rounded-xl hover:opacity-80"
          >
            <ChevronRightIcon size={18} />
          </button>
        </div>

        <button
          type="button"
          onClick={() => openAddModal()}
          className="min-h-11 px-4 py-2.5 rounded-xl text-sm font-bold text-white flex items-center gap-2"
          style={{ backgroundColor: 'var(--sage-btn)' }}
        >
          <PlusIcon size={17} />
          <span>Tambah Anggaran Kategori</span>
        </button>
      </div>

      {/* Daily Budget Alarm Guard */}
      <DailyBudgetGuard
        dailyBudget={dailyBudget}
        hideBalances={hideBalances}
        onTestAlarm={onTestAlarm}
        onMuteToday={onMuteToday}
        onUnmute={onUnmute}
        onConfigureLimit={onOpenSettings}
      />

      {categories.length === 0 ? (
        <EmptyState
          title={`Belum Ada Anggaran di ${formatMonthLabel(month)}`}
          description="Tentukan batas pengeluaran bulanan per kategori seperti Makan & Minum, Transportasi, atau Tagihan untuk memantau sisa anggaran Anda."
          actionLabel="Buat Anggaran Pertama"
          onAction={() => openAddModal()}
        />
      ) : (
        <div className="grid grid-cols-1 lg:grid-cols-12 gap-5 items-start">
          {/* Overview Semi-Circle Gauge Card */}
          <section
            aria-label="Ringkasan anggaran bulanan"
            className="lg:col-span-5 rounded-3xl p-5 sm:p-6 border"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
              Ringkasan Bulanan
            </h2>
            <p className="text-xs mb-5" style={{ color: 'var(--text-secondary)' }}>
              Total alokasi kategori pada {formatMonthLabel(month)}
            </p>

            <SemiCircleGauge
              percent={overview.percent}
              spent={overview.totalSpent}
              total={overview.totalBudget}
              hideBalances={hideBalances}
            />

            <div className="grid grid-cols-3 gap-2.5 mt-6">
              <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }} title={formatRp(overview.totalBudget, { masked: hideBalances })}>
                <p className="text-xs sm:text-sm font-bold tabular-nums truncate" style={{ color: 'var(--text-primary)' }}>
                  {formatCompactRp(overview.totalBudget, { masked: hideBalances })}
                </p>
                <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>Anggaran</p>
              </div>
              <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }} title={formatRp(overview.totalSpent, { masked: hideBalances })}>
                <p className="text-xs sm:text-sm font-bold tabular-nums truncate" style={{ color: 'var(--text-primary)' }}>
                  {formatCompactRp(overview.totalSpent, { masked: hideBalances })}
                </p>
                <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>Terpakai</p>
              </div>
              <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }} title={formatRp(overview.remaining, { masked: hideBalances })}>
                <p
                  className="text-xs sm:text-sm font-bold tabular-nums truncate"
                  style={{ color: overview.remaining < 0 ? 'var(--danger-ink)' : 'var(--income)' }}
                >
                  {formatCompactRp(overview.remaining, { masked: hideBalances })}
                </p>
                <p className="text-[11px] mt-1" style={{ color: 'var(--text-secondary)' }}>Sisa</p>
              </div>
            </div>
          </section>

          {/* Category Breakdown List */}
          <section
            aria-label="Anggaran per kategori"
            className="lg:col-span-7 rounded-3xl p-5 sm:p-6 border space-y-4"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <div>
              <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                Kategori Pengeluaran
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Klik kategori untuk menyesuaikan batas bulanan
              </p>
            </div>

            <ul className="space-y-3">
              {categories.map((cat) => {
                const statusLabel = cat.status === 'exceeded'
                  ? 'Melebihi batas'
                  : cat.status === 'warning'
                    ? 'Hampir habis'
                    : 'Aman';

                return (
                  <li
                    key={cat.id}
                    className="rounded-2xl p-3.5 border flex items-center justify-between gap-3"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                  >
                    <button
                      type="button"
                      onClick={() => openAddModal(cat.category, cat.amount_limit)}
                      className="flex-1 min-w-0 flex items-center gap-3 text-left min-h-11"
                    >
                      <ProgressRing percent={cat.percent} status={cat.status} />
                      <div className="min-w-0 flex-1">
                        <div className="flex flex-col sm:flex-row sm:items-center sm:justify-between gap-0.5 sm:gap-2">
                          <span className="font-bold text-sm truncate" style={{ color: 'var(--text-primary)' }}>
                            {cat.category}
                          </span>
                          <span
                            className="text-xs font-bold tabular-nums shrink-0"
                            style={{
                              color: cat.status === 'exceeded'
                                ? 'var(--danger-ink)'
                                : cat.status === 'warning'
                                  ? 'var(--warning-ink)'
                                  : 'var(--text-primary)'
                            }}
                          >
                            {formatRp(cat.spent, { masked: hideBalances })} / {formatRp(cat.amount_limit, { masked: hideBalances })}
                          </span>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-x-2 text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                          <span>{statusLabel} ({cat.percent}%)</span>
                          <span className="tabular-nums">
                            {cat.remaining >= 0
                              ? `Sisa ${formatRp(cat.remaining, { masked: hideBalances })}`
                              : `Lebih ${formatRp(Math.abs(cat.remaining), { masked: hideBalances })}`}
                          </span>
                        </div>
                      </div>
                    </button>

                    <button
                      type="button"
                      onClick={() => onDeleteBudget(cat.id)}
                      aria-label={`Hapus anggaran ${cat.category}`}
                      className="min-w-11 min-h-11 flex items-center justify-center rounded-xl border shrink-0 transition-colors"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--danger-ink)'
                      }}
                    >
                      <TrashIcon size={16} />
                    </button>
                  </li>
                );
              })}
            </ul>

            {unbudgeted.length > 0 && (
              <div className="pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <p className="text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
                  Pengeluaran belum memiliki batas anggaran:
                </p>
                <div className="flex flex-wrap gap-2">
                  {unbudgeted.map((u) => (
                    <button
                      key={u.category}
                      type="button"
                      onClick={() => openAddModal(u.category, u.spent)}
                      className="min-h-11 px-3 py-1.5 rounded-xl text-xs font-semibold border"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)'
                      }}
                    >
                      + Atur {u.category} ({formatRp(u.spent, { masked: hideBalances })})
                    </button>
                  ))}
                </div>
              </div>
            )}
          </section>
        </div>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Atur Anggaran Kategori"
        subtitle={`Bulan ${formatMonthLabel(month)}`}
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label htmlFor="budget-category" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Kategori
              </label>
              <button
                type="button"
                onClick={() => setAddingCat((v) => !v)}
                className="text-xs font-bold flex items-center gap-1"
                style={{ color: 'var(--sage-600)' }}
              >
                <PlusIcon size={13} />
                <span>{addingCat ? 'Tutup' : 'Kategori Baru'}</span>
              </button>
            </div>
            <select
              id="budget-category"
              value={category}
              onChange={(e) => setCategory(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              {expenseCategories.map((c) => (
                <option key={c} value={c}>{c}</option>
              ))}
            </select>

            {addingCat && (
              <div
                className="mt-2 rounded-2xl p-3 border flex flex-wrap items-center gap-2"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <label htmlFor="budget-new-cat" className="sr-only">Nama kategori anggaran baru</label>
                <input
                  id="budget-new-cat"
                  type="text"
                  maxLength={50}
                  placeholder="Contoh: Cicilan Motor Leasing"
                  value={newCatName}
                  onChange={(e) => setNewCatName(e.target.value)}
                  className="flex-1 min-w-[160px] min-h-10 px-3 rounded-xl border text-xs font-medium"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)'
                  }}
                />
                <button
                  type="button"
                  onClick={handleSaveInlineCategory}
                  className="min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white"
                  style={{ backgroundColor: 'var(--sage-btn)' }}
                >
                  Tambah &amp; Pilih
                </button>
              </div>
            )}
          </div>

          <div>
            <label htmlFor="budget-limit" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Batas Maksimal Bulanan (Rp)
            </label>
            <input
              id="budget-limit"
              type="number"
              min="1"
              step="any"
              required
              inputMode="numeric"
              placeholder="Contoh: 1500000"
              value={limitAmount}
              onChange={(e) => setLimitAmount(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-base font-bold tabular-nums"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-11 px-4 py-2 rounded-xl text-sm font-semibold border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 px-5 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {submitting ? 'Menyimpan...' : 'Simpan Anggaran'}
            </button>
          </div>
        </form>
      </Modal>
    </motion.div>
  );
}
