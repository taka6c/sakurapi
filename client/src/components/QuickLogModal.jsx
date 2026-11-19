import { useState, useEffect } from 'react';
import {
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  formatRp,
  getTodayDate
} from '../lib/formatters.js';
import { unlockAudio } from '../lib/alarmAudio.js';
import { Modal } from './StateViews.jsx';

const QUICK_CHIPS = [10000, 25000, 50000, 100000];

export default function QuickLogModal({
  open,
  initialType = 'expense',
  editingTx = null,
  accounts = [],
  dailyBudget,
  onClose,
  onSubmit
}) {
  const [type, setType] = useState(initialType);
  const [amount, setAmount] = useState('');
  const [category, setCategory] = useState(EXPENSE_CATEGORIES[0]);
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [occurredDate, setOccurredDate] = useState(getTodayDate());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingTx) {
      setType(editingTx.type === 'savings' ? 'expense' : editingTx.type);
      setAmount(String(editingTx.amount));
      setCategory(editingTx.category);
      setAccountId(editingTx.account_id || accounts[0]?.id || '');
      setToAccountId(editingTx.to_account_id || accounts[1]?.id || '');
      setOccurredDate(editingTx.occurred_date || getTodayDate());
      setNote(editingTx.note || '');
    } else {
      const nextType = initialType || 'expense';
      setType(nextType);
      setAmount('');
      setCategory(nextType === 'income' ? INCOME_CATEGORIES[0] : nextType === 'transfer' ? 'Transfer Saldo' : EXPENSE_CATEGORIES[0]);
      setAccountId(accounts[0]?.id || '');
      setToAccountId(accounts[1]?.id || accounts[0]?.id || '');
      setOccurredDate(getTodayDate());
      setNote('');
    }
  }, [open, initialType, editingTx, accounts]);

  function handleTypeChange(nextType) {
    setType(nextType);
    if (nextType === 'income') {
      setCategory(INCOME_CATEGORIES[0]);
    } else if (nextType === 'transfer') {
      setCategory('Transfer Saldo');
    } else {
      setCategory(EXPENSE_CATEGORIES[0]);
    }
  }

  function addChip(chip) {
    const current = Number(amount) || 0;
    setAmount(String(current + chip));
  }

  const parsedAmount = Number(amount) || 0;
  const today = getTodayDate();
  const showDailyImpact =
    type === 'expense' &&
    occurredDate === today &&
    dailyBudget &&
    dailyBudget.limit > 0 &&
    parsedAmount > 0;

  const existingContribution = editingTx && editingTx.type === 'expense' && editingTx.occurred_date === today
    ? Number(editingTx.amount || 0)
    : 0;
  const projectedDailySpent = showDailyImpact
    ? Math.max(0, Number(dailyBudget.spent || 0) - existingContribution + parsedAmount)
    : 0;
  const willExceedDaily = showDailyImpact && projectedDailySpent >= dailyBudget.limit;

  async function handleFormSubmit(e) {
    e.preventDefault();
    setError('');
    unlockAudio();

    if (accounts.length === 0) {
      setError('Buat minimal satu dompet terlebih dahulu sebelum mencatat transaksi.');
      return;
    }
    if (parsedAmount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    if (!accountId) {
      setError('Pilih dompet sumber dana.');
      return;
    }
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      setError('Pilih dompet tujuan yang berbeda dari dompet asal.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          type,
          amount: parsedAmount,
          category: type === 'transfer' ? 'Transfer Saldo' : category,
          account_id: accountId,
          to_account_id: type === 'transfer' ? toAccountId : null,
          occurred_date: occurredDate,
          note: note.trim()
        },
        editingTx?.id || null
      );
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  }

  const categories = type === 'income' ? INCOME_CATEGORIES : EXPENSE_CATEGORIES;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTx ? 'Ubah Transaksi' : 'Catat Transaksi'}
      subtitle="Saldo dompet dan Google Spreadsheet otomatis diperbarui."
    >
      {accounts.length === 0 ? (
        <div
          className="rounded-2xl p-4 border text-sm"
          style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }}
        >
          Anda belum memiliki dompet atau rekening. Tutup jendela ini lalu tekan tombol + di kartu dompet untuk menambahkan dompet pertama.
        </div>
      ) : (
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {/* Segmented Type Selector */}
          <div
            className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            role="group"
            aria-label="Jenis transaksi"
          >
            {[
              { id: 'expense', label: 'Pengeluaran' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'transfer', label: 'Transfer' }
            ].map((item) => {
              const active = type === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTypeChange(item.id)}
                  className="min-h-11 rounded-xl text-xs sm:text-sm font-semibold transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--sage-btn)' : 'transparent',
                    color: active ? '#FFFFFF' : 'var(--text-secondary)'
                  }}
                >
                  {item.label}
                </button>
              );
            })}
          </div>

          <div>
            <label htmlFor="tx-amount" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Nominal (Rupiah)
            </label>
            <input
              id="tx-amount"
              type="number"
              min="1"
              step="any"
              required
              inputMode="numeric"
              placeholder="Contoh: 45000"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full min-h-12 px-4 rounded-xl border text-lg font-display font-bold tabular-nums"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            />
            <div className="flex flex-wrap gap-2 mt-2">
              {QUICK_CHIPS.map((chip) => (
                <button
                  key={chip}
                  type="button"
                  onClick={() => addChip(chip)}
                  className="min-h-9 px-3 py-1 rounded-xl text-xs font-semibold border transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)'
                  }}
                >
                  +{chip / 1000}rb
                </button>
              ))}
            </div>
          </div>

          {showDailyImpact && (
            <div
              className="rounded-2xl px-3.5 py-2.5 text-xs border font-medium tabular-nums"
              style={
                willExceedDaily
                  ? { backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }
                  : { backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }
              }
            >
              {willExceedDaily
                ? `Peringatan: Total belanja hari ini menjadi ${formatRp(projectedDailySpent)} dari batas ${formatRp(dailyBudget.limit)}. Alarm batas harian akan berbunyi.`
                : `Estimasi belanja hari ini setelah dicatat: ${formatRp(projectedDailySpent)} / ${formatRp(dailyBudget.limit)}.`}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-account" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                {type === 'transfer' ? 'Dari Dompet' : type === 'income' ? 'Masuk ke Dompet' : 'Bayar Pakai Dompet'}
              </label>
              <select
                id="tx-account"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              >
                {accounts.map((acc) => (
                  <option key={acc.id} value={acc.id}>
                    {acc.name} ({formatRp(acc.balance)})
                  </option>
                ))}
              </select>
            </div>

            {type === 'transfer' ? (
              <div>
                <label htmlFor="tx-to-account" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Ke Dompet Tujuan
                </label>
                <select
                  id="tx-to-account"
                  value={toAccountId}
                  onChange={(e) => setToAccountId(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)'
                  }}
                >
                  {accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {acc.name} ({formatRp(acc.balance)})
                    </option>
                  ))}
                </select>
              </div>
            ) : (
              <div>
                <label htmlFor="tx-category" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Kategori
                </label>
                <select
                  id="tx-category"
                  value={category}
                  onChange={(e) => setCategory(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)'
                  }}
                >
                  {categories.map((cat) => (
                    <option key={cat} value={cat}>{cat}</option>
                  ))}
                </select>
              </div>
            )}
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-date" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Tanggal Transaksi
              </label>
              <input
                id="tx-date"
                type="date"
                value={occurredDate}
                onChange={(e) => setOccurredDate(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              />
            </div>

            <div>
              <label htmlFor="tx-note" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Catatan (Opsional)
              </label>
              <input
                id="tx-note"
                type="text"
                maxLength={160}
                placeholder="Contoh: Makan siang kantor"
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
              {error}
            </p>
          )}

          <div className="flex items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 px-4 py-2.5 rounded-xl text-sm font-semibold border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-11 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-opacity disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {submitting ? 'Menyimpan...' : editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </button>
          </div>
        </form>
      )}
    </Modal>
  );
}
