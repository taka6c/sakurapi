import { useState } from 'react';
import { motion } from 'framer-motion';
import {
  GOAL_ICONS,
  formatAccountOptionLabel,
  formatCompactRp,
  formatRp,
  getTodayDate,
  groupAccountsByOwner
} from '../lib/formatters.js';
import { EmptyState, Modal } from '../components/StateViews.jsx';
import { EditIcon, GoalGlyph, PlusIcon, TrashIcon } from '../components/Icons.jsx';

const GOAL_TABS = [
  { id: 'active', label: 'Aktif' },
  { id: 'completed', label: 'Tercapai' },
  { id: 'archived', label: 'Arsip' }
];

export default function GoalsPage({
  goalsData,
  accounts,
  settings = {},
  hideBalances,
  onCreateGoal,
  onUpdateGoal,
  onContributeGoal,
  onDeleteGoal
}) {
  const accountGroups = groupAccountsByOwner(accounts, settings);
  const [statusTab, setStatusTab] = useState('active');
  const [formOpen, setFormOpen] = useState(false);
  const [editingGoal, setEditingGoal] = useState(null);
  const [depositGoal, setDepositGoal] = useState(null);

  // Goal form state
  const [name, setName] = useState('');
  const [icon, setIcon] = useState('shield');
  const [targetAmount, setTargetAmount] = useState('');
  const [savedAmount, setSavedAmount] = useState('0');
  const [deadline, setDeadline] = useState('');
  const [priority, setPriority] = useState('sedang');
  const [note, setNote] = useState('');
  const [formError, setFormError] = useState('');
  const [submitting, setSubmitting] = useState(false);

  // Deposit form state
  const [depositAmount, setDepositAmount] = useState('');
  const [depositAccountId, setDepositAccountId] = useState('');
  const [depositNote, setDepositNote] = useState('');
  const [depositError, setDepositError] = useState('');

  const allGoals = goalsData?.goals || [];
  const summary = goalsData?.summary || { totalSaved: 0, totalTarget: 0, remaining: 0, overallPercent: 0, counts: { active: 0, completed: 0, archived: 0 } };
  const visibleGoals = allGoals.filter((g) => g.status === statusTab);

  function openNewGoal() {
    setEditingGoal(null);
    setName('');
    setIcon('shield');
    setTargetAmount('');
    setSavedAmount('0');
    setDeadline('');
    setPriority('sedang');
    setNote('');
    setFormError('');
    setFormOpen(true);
  }

  function openEditGoal(goal) {
    setEditingGoal(goal);
    setName(goal.name || '');
    setIcon(goal.icon || 'shield');
    setTargetAmount(String(goal.target_amount || ''));
    setSavedAmount(String(goal.saved_amount || 0));
    setDeadline(goal.deadline || '');
    setPriority(goal.priority || 'sedang');
    setNote(goal.note || '');
    setFormError('');
    setFormOpen(true);
  }

  function openDeposit(goal) {
    setDepositGoal(goal);
    setDepositAmount('');
    setDepositAccountId(accounts[0]?.id || '');
    setDepositNote('');
    setDepositError('');
  }

  async function handleSaveGoal(e) {
    e.preventDefault();
    setFormError('');
    const target = Number(targetAmount);
    if (!name.trim() || target <= 0) {
      setFormError('Nama target dan nominal target lebih dari Rp 0 wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const payload = {
        name: name.trim(),
        icon,
        color: 'sage',
        target_amount: target,
        saved_amount: Math.max(0, Number(savedAmount) || 0),
        deadline: deadline.trim(),
        priority,
        note: note.trim()
      };
      if (editingGoal) {
        await onUpdateGoal(editingGoal.id, payload);
      } else {
        await onCreateGoal(payload);
      }
      setFormOpen(false);
    } catch (err) {
      setFormError(err?.message || 'Gagal menyimpan target.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDepositSubmit(e) {
    e.preventDefault();
    setDepositError('');
    const amt = Number(depositAmount);
    if (amt <= 0) {
      setDepositError('Nominal setoran harus lebih dari Rp 0.');
      return;
    }
    if (!depositAccountId) {
      setDepositError('Pilih dompet sumber dana.');
      return;
    }
    setSubmitting(true);
    try {
      await onContributeGoal(depositGoal.id, {
        amount: amt,
        account_id: depositAccountId,
        note: depositNote.trim(),
        occurred_date: getTodayDate()
      });
      setDepositGoal(null);
    } catch (err) {
      setDepositError(err?.message || 'Gagal menyetor tabungan.');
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
      {/* Segmented Status Tabs & Add Button */}
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div
          className="inline-flex rounded-full p-1 border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          role="tablist"
          aria-label="Filter status target tabungan"
        >
          {GOAL_TABS.map((t) => {
            const active = statusTab === t.id;
            const count = summary.counts?.[t.id] ?? 0;
            return (
              <button
                key={t.id}
                type="button"
                role="tab"
                aria-selected={active}
                onClick={() => setStatusTab(t.id)}
                className="relative min-h-11 px-4 rounded-full text-xs sm:text-sm font-semibold transition-colors"
                style={{
                  color: active ? '#FFFFFF' : 'var(--text-secondary)'
                }}
              >
                {active && (
                  <motion.span
                    layoutId="goal-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-full"
                    style={{ backgroundColor: 'var(--sage-btn)' }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{t.label} ({count})</span>
              </button>
            );
          })}
        </div>

        <button
          type="button"
          onClick={openNewGoal}
          className="min-h-11 px-4 py-2.5 rounded-xl text-sm font-bold text-white flex items-center gap-2"
          style={{ backgroundColor: 'var(--sage-btn)' }}
        >
          <PlusIcon size={17} />
          <span>Tambah Target Baru</span>
        </button>
      </div>

      {/* Summary Progress Card */}
      {allGoals.length > 0 && (
        <section
          aria-label="Ringkasan pencapaian target tabungan"
          className="rounded-3xl p-5 sm:p-6 border"
          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2 mb-4">
            <div>
              <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                Progres Tabungan & Target
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Akumulasi seluruh target aktif dan tercapai Anda
              </p>
            </div>
            <span className="font-display font-bold text-2xl tabular-nums" style={{ color: 'var(--sage-600)' }}>
              {summary.overallPercent}%
            </span>
          </div>

          <div className="grid grid-cols-3 gap-2.5 mb-4">
            <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <p className="text-xs sm:text-sm font-bold tabular-nums truncate" style={{ color: 'var(--income)' }}>
                {formatCompactRp(summary.totalSaved, { masked: hideBalances })}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>Terkumpul</p>
            </div>
            <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <p className="text-xs sm:text-sm font-bold tabular-nums truncate" style={{ color: 'var(--text-primary)' }}>
                {formatCompactRp(summary.totalTarget, { masked: hideBalances })}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>Target</p>
            </div>
            <div className="rounded-2xl p-3 text-center" style={{ backgroundColor: 'var(--bg-subtle)' }}>
              <p className="text-xs sm:text-sm font-bold tabular-nums truncate" style={{ color: 'var(--text-primary)' }}>
                {formatCompactRp(summary.remaining, { masked: hideBalances })}
              </p>
              <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>Kurang</p>
            </div>
          </div>

          <div className="h-3 rounded-full overflow-hidden" style={{ backgroundColor: 'var(--gauge-track)' }}>
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, summary.overallPercent)}%` }}
              transition={{ type: 'spring', stiffness: 150, damping: 24 }}
              className="h-full rounded-full"
              style={{ backgroundColor: 'var(--sage-600)' }}
            />
          </div>
        </section>
      )}

      {/* Goals Grid */}
      {visibleGoals.length === 0 ? (
        <EmptyState
          title={`Belum Ada Target ${GOAL_TABS.find((t) => t.id === statusTab)?.label || ''}`}
          description={
            statusTab === 'active'
              ? 'Buat target tabungan seperti Dana Darurat, Liburan, atau Pembelian Perangkat Kerja dan setor bertahap dari dompet Anda.'
              : 'Target yang sudah tercapai atau diarsipkan akan tampil di sini.'
          }
          actionLabel={statusTab === 'active' ? 'Buat Target Tabungan' : undefined}
          onAction={statusTab === 'active' ? openNewGoal : undefined}
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
          {visibleGoals.map((goal) => {
            const isDone = goal.status === 'completed';
            return (
              <motion.article
                key={goal.id}
                layout
                initial={{ opacity: 0, y: 12 }}
                animate={{ opacity: 1, y: 0 }}
                whileHover={{ y: -2 }}
                transition={{ type: 'spring', stiffness: 320, damping: 26 }}
                className="rounded-3xl p-5 border flex flex-col justify-between gap-4"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div>
                  <div className="flex items-start justify-between gap-3">
                    <div className="flex items-center gap-3 min-w-0">
                      <span
                        className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
                        style={{
                          backgroundColor: isDone ? 'var(--income-bg)' : 'var(--sage-soft)',
                          color: isDone ? 'var(--income)' : 'var(--sage-600)'
                        }}
                      >
                        <GoalGlyph name={goal.icon} size={22} />
                      </span>
                      <div className="min-w-0">
                        <h3 className="font-display font-bold text-base truncate" style={{ color: 'var(--text-primary)' }}>
                          {goal.name}
                        </h3>
                        <p className="text-xs capitalize" style={{ color: 'var(--text-secondary)' }}>
                          Prioritas {goal.priority}
                          {goal.days_left !== null ? ` | ${goal.days_left >= 0 ? `${goal.days_left} hari lagi` : 'Lewat tenggat'}` : ''}
                        </p>
                      </div>
                    </div>

                    <span
                      className="px-2.5 py-1 rounded-xl text-xs font-bold tabular-nums shrink-0"
                      style={{
                        backgroundColor: isDone ? 'var(--income-bg)' : 'var(--bg-subtle)',
                        color: isDone ? 'var(--income)' : 'var(--text-primary)'
                      }}
                    >
                      {goal.percent}%
                    </span>
                  </div>

                  <div className="mt-4">
                    <p className="text-sm font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {formatRp(goal.saved_amount, { masked: hideBalances })}{' '}
                      <span className="font-normal text-xs" style={{ color: 'var(--text-secondary)' }}>
                        dari {formatRp(goal.target_amount, { masked: hideBalances })}
                      </span>
                    </p>
                    <div className="h-2.5 rounded-full overflow-hidden mt-2" style={{ backgroundColor: 'var(--gauge-track)' }}>
                      <div
                        className="h-full rounded-full transition-all duration-300"
                        style={{
                          width: `${Math.min(100, goal.percent)}%`,
                          backgroundColor: isDone ? 'var(--income)' : 'var(--sage-600)'
                        }}
                      />
                    </div>
                  </div>
                </div>

                <div className="flex flex-wrap items-center justify-between gap-2 pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                  <div className="flex items-center gap-1.5">
                    {goal.status !== 'archived' && (
                      <button
                        type="button"
                        onClick={() => openDeposit(goal)}
                        className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold text-white"
                        style={{ backgroundColor: 'var(--sage-btn)' }}
                      >
                        + Setor Tabungan
                      </button>
                    )}
                    <button
                      type="button"
                      onClick={() => onUpdateGoal(goal.id, { status: goal.status === 'archived' ? 'active' : 'archived' })}
                      className="min-h-11 px-3 py-2 rounded-xl text-xs font-semibold border"
                      style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                    >
                      {goal.status === 'archived' ? 'Aktifkan' : 'Arsipkan'}
                    </button>
                  </div>

                  <div className="flex items-center gap-1.5">
                    <button
                      type="button"
                      onClick={() => openEditGoal(goal)}
                      aria-label={`Ubah target ${goal.name}`}
                      className="min-w-11 min-h-11 flex items-center justify-center rounded-xl border"
                      style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                    >
                      <EditIcon size={16} />
                    </button>
                    <button
                      type="button"
                      onClick={() => onDeleteGoal(goal.id)}
                      aria-label={`Hapus target ${goal.name}`}
                      className="min-w-11 min-h-11 flex items-center justify-center rounded-xl border"
                      style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }}
                    >
                      <TrashIcon size={16} />
                    </button>
                  </div>
                </div>
              </motion.article>
            );
          })}
        </div>
      )}

      {/* Create / Edit Goal Modal */}
      <Modal
        open={formOpen}
        onClose={() => setFormOpen(false)}
        title={editingGoal ? 'Ubah Target Tabungan' : 'Buat Target Tabungan'}
        subtitle="Tetapkan nominal tujuan dan pantau progresnya."
      >
        <form onSubmit={handleSaveGoal} className="space-y-3.5">
          <div>
            <label htmlFor="goal-name" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Nama Target
            </label>
            <input
              id="goal-name"
              type="text"
              required
              placeholder="Contoh: Dana Darurat 6 Bulan"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="goal-target" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Nominal Target (Rp)
              </label>
              <input
                id="goal-target"
                type="number"
                min="1"
                step="any"
                required
                value={targetAmount}
                onChange={(e) => setTargetAmount(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-bold tabular-nums"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
            <div>
              <label htmlFor="goal-saved" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Dana Terkumpul Awal (Rp)
              </label>
              <input
                id="goal-saved"
                type="number"
                min="0"
                step="any"
                value={savedAmount}
                onChange={(e) => setSavedAmount(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-bold tabular-nums"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
            <div>
              <label htmlFor="goal-icon" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Ikon
              </label>
              <select
                id="goal-icon"
                value={icon}
                onChange={(e) => setIcon(e.target.value)}
                className="w-full min-h-11 px-3 rounded-xl border text-sm font-medium"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {GOAL_ICONS.map((gi) => (
                  <option key={gi.value} value={gi.value}>{gi.label}</option>
                ))}
              </select>
            </div>
            <div>
              <label htmlFor="goal-priority" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Prioritas
              </label>
              <select
                id="goal-priority"
                value={priority}
                onChange={(e) => setPriority(e.target.value)}
                className="w-full min-h-11 px-3 rounded-xl border text-sm font-medium"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <option value="tinggi">Tinggi</option>
                <option value="sedang">Sedang</option>
                <option value="rendah">Rendah</option>
              </select>
            </div>
            <div>
              <label htmlFor="goal-deadline" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Tenggat (Opsional)
              </label>
              <input
                id="goal-deadline"
                type="date"
                value={deadline}
                onChange={(e) => setDeadline(e.target.value)}
                className="w-full min-h-11 px-3 rounded-xl border text-sm font-medium"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div>
            <label htmlFor="goal-note" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Catatan (Opsional)
            </label>
            <input
              id="goal-note"
              type="text"
              placeholder="Contoh: Disisihkan tiap tanggal gajian"
              value={note}
              onChange={(e) => setNote(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          {formError && (
            <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
              {formError}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setFormOpen(false)}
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
              {submitting ? 'Menyimpan...' : 'Simpan Target'}
            </button>
          </div>
        </form>
      </Modal>

      {/* Deposit Savings Modal */}
      <Modal
        open={Boolean(depositGoal)}
        onClose={() => setDepositGoal(null)}
        title={`Setor ke ${depositGoal?.name || 'Target'}`}
        subtitle="Dana dipotong dari dompet pilihan dan langsung menambah tabungan target."
        maxWidth="max-w-md"
      >
        {accounts.length === 0 ? (
          <p className="text-sm" style={{ color: 'var(--danger-ink)' }}>
            Tambahkan dompet terlebih dahulu agar Anda bisa memilih sumber dana setoran.
          </p>
        ) : (
          <form onSubmit={handleDepositSubmit} className="space-y-4">
            <div>
              <label htmlFor="deposit-amount" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Nominal Setoran (Rp)
              </label>
              <input
                id="deposit-amount"
                type="number"
                min="1"
                step="any"
                required
                inputMode="numeric"
                placeholder="Contoh: 500000"
                value={depositAmount}
                onChange={(e) => setDepositAmount(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-base font-bold tabular-nums"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label htmlFor="deposit-account" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Ambil dari Dompet
              </label>
              <select
                id="deposit-account"
                value={depositAccountId}
                onChange={(e) => setDepositAccountId(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {accountGroups.map((g) => (
                  <optgroup key={g.owner} label={`Dompet ${g.owner}`}>
                    {g.accounts.map((acc) => (
                      <option key={acc.id} value={acc.id}>
                        {formatAccountOptionLabel(acc)}
                      </option>
                    ))}
                  </optgroup>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="deposit-note" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Catatan Setoran (Opsional)
              </label>
              <input
                id="deposit-note"
                type="text"
                placeholder="Contoh: Setoran tabungan bulan ini"
                value={depositNote}
                onChange={(e) => setDepositNote(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            {depositError && (
              <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
                {depositError}
              </p>
            )}

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setDepositGoal(null)}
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
                {submitting ? 'Menyimpan...' : 'Setor Sekarang'}
              </button>
            </div>
          </form>
        )}
      </Modal>
    </motion.div>
  );
}
