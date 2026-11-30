import { useState } from 'react';
import {
  formatAccountOptionLabel,
  formatDateIndo,
  formatRp,
  getExpenseCategories,
  getTodayDate,
  groupAccountsByOwner
} from '../lib/formatters.js';
import { Modal } from './StateViews.jsx';
import { PlusIcon, TrashIcon } from './Icons.jsx';

export default function BillsCard({
  billsData,
  accounts = [],
  settings = {},
  hideBalances = false,
  onCreateBill,
  onPayBill,
  onDeleteBill
}) {
  const [modalOpen, setModalOpen] = useState(false);
  const [name, setName] = useState('');
  const [amount, setAmount] = useState('');
  const [dueDate, setDueDate] = useState(getTodayDate());
  const [category, setCategory] = useState('Cicilan & Leasing');
  const [accountId, setAccountId] = useState('');
  const [recurring, setRecurring] = useState('monthly');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const bills = billsData?.bills || [];
  const summary = billsData?.summary || { totalUnpaid: 0, unpaidCount: 0, overdueCount: 0, dueSoonCount: 0 };
  const expenseCategories = getExpenseCategories(settings);
  const accountGroups = groupAccountsByOwner(accounts, settings);

  function openAdd() {
    setName('');
    setAmount('');
    setDueDate(getTodayDate());
    setCategory(expenseCategories.includes('Cicilan & Leasing') ? 'Cicilan & Leasing' : expenseCategories[0]);
    setAccountId(accounts[0]?.id || '');
    setRecurring('monthly');
    setError('');
    setModalOpen(true);
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const amt = Number(amount);
    if (!name.trim() || amt <= 0) {
      setError('Nama tagihan dan nominal lebih dari Rp 0 wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await onCreateBill({
        name: name.trim(),
        amount: amt,
        due_date: dueDate,
        category,
        account_id: accountId || accounts[0]?.id || '',
        recurring
      });
      setModalOpen(false);
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan cicilan/tagihan.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <section
      id="section-tagihan"
      aria-label="Tenggat waktu cicilan dan tagihan"
      className="rounded-2xl p-4 sm:p-5 border space-y-3"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="flex items-center gap-2">
            <h2 className="font-display font-bold text-sm sm:text-base" style={{ color: 'var(--text-primary)' }}>
              Tenggat Cicilan &amp; Tagihan
            </h2>
            {summary.overdueCount > 0 && (
              <span
                className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger-ink)' }}
              >
                {summary.overdueCount} Lewat Tenggat
              </span>
            )}
          </div>
          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Total belum dibayar: <strong className="tabular-nums">{formatRp(summary.totalUnpaid, { masked: hideBalances })}</strong> ({summary.unpaidCount} item)
          </p>
        </div>

        <button
          type="button"
          onClick={openAdd}
          className="min-h-9 px-3 py-1.5 rounded-xl text-xs font-bold text-white flex items-center gap-1"
          style={{ backgroundColor: 'var(--sage-btn)' }}
        >
          <PlusIcon size={14} />
          <span>Tambah</span>
        </button>
      </div>

      {bills.length === 0 ? (
        <div className="rounded-xl p-4 text-center border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
          <p className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
            Belum ada jadwal cicilan atau tagihan rutin
          </p>
          <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Catat tenggat BFI Finance, KPR, listrik PLN, internet, atau paylater agar tidak pernah telat.
          </p>
        </div>
      ) : (
        <ul className="space-y-2 max-h-72 overflow-y-auto pr-0.5">
          {bills.map((b) => {
            const isPaid = b.status === 'paid';
            const badgeStyle = isPaid
              ? { backgroundColor: 'var(--income-bg)', color: 'var(--income)' }
              : b.is_overdue
                ? { backgroundColor: 'var(--danger-bg)', color: 'var(--danger-ink)' }
                : b.is_due_soon
                  ? { backgroundColor: 'var(--warning-bg)', color: 'var(--warning-ink)' }
                  : { backgroundColor: 'var(--bg-surface)', color: 'var(--text-secondary)' };

            const dueLabel = isPaid
              ? 'Lunas'
              : b.days_left < 0
                ? `Lewat ${Math.abs(b.days_left)} hr`
                : b.days_left === 0
                  ? 'Jatuh Tempo Hari Ini'
                  : `${b.days_left} hr lagi (${formatDateIndo(b.due_date)})`;

            return (
              <li
                key={b.id}
                className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2.5"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: b.is_overdue ? 'var(--danger)' : 'var(--border-subtle)',
                  opacity: isPaid ? 0.65 : 1
                }}
              >
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-1.5">
                    <span className="text-xs sm:text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                      {b.name}
                    </span>
                    <span className="px-2 py-0.5 rounded-md text-[10px] font-bold" style={badgeStyle}>
                      {dueLabel}
                    </span>
                  </div>
                  <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {b.category} | {b.account_name} {b.recurring === 'monthly' ? '| Rutin Bulanan' : '| Sekali Bayar'}
                  </p>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <span className="font-display font-bold text-xs sm:text-sm tabular-nums" style={{ color: 'var(--text-primary)' }}>
                    {formatRp(b.amount, { masked: hideBalances })}
                  </span>
                  {!isPaid && (
                    <button
                      type="button"
                      onClick={() => onPayBill(b.id)}
                      className="min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white"
                      style={{ backgroundColor: 'var(--income)' }}
                    >
                      Bayar
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => onDeleteBill(b.id)}
                    aria-label={`Hapus tagihan ${b.name}`}
                    className="w-8 h-8 rounded-lg flex items-center justify-center border"
                    style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--danger-ink)' }}
                  >
                    <TrashIcon size={13} />
                  </button>
                </div>
              </li>
            );
          })}
        </ul>
      )}

      <Modal
        open={modalOpen}
        onClose={() => setModalOpen(false)}
        title="Tambah Tenggat Cicilan / Tagihan"
        subtitle="Pantau tanggal jatuh tempo agar tidak terlewat dan bayar dalam 1 klik."
        maxWidth="max-w-md"
      >
        <form onSubmit={handleSubmit} className="space-y-3.5">
          <div>
            <label htmlFor="bill-name" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Nama Cicilan / Tagihan
            </label>
            <input
              id="bill-name"
              type="text"
              required
              placeholder="Contoh: Cicilan Motor BFI / Listrik PLN"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bill-amount" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Nominal (Rp)
              </label>
              <input
                id="bill-amount"
                type="number"
                min="1"
                step="any"
                required
                placeholder="1538500"
                value={amount}
                onChange={(e) => setAmount(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-bold tabular-nums"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label htmlFor="bill-due" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Tanggal Jatuh Tempo
              </label>
              <input
                id="bill-due"
                type="date"
                required
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
                className="w-full min-h-11 px-3 rounded-xl border text-sm font-medium"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>

          <div className="grid grid-cols-2 gap-3">
            <div>
              <label htmlFor="bill-cat" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Kategori
              </label>
              <select
                id="bill-cat"
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full min-h-11 px-3 rounded-xl border text-xs sm:text-sm font-medium"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {expenseCategories.map((c) => (
                  <option key={c} value={c}>{c}</option>
                ))}
              </select>
            </div>

            <div>
              <label htmlFor="bill-rec" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Frekuensi
              </label>
              <select
                id="bill-rec"
                value={recurring}
                onChange={(e) => setRecurring(e.target.value)}
                className="w-full min-h-11 px-3 rounded-xl border text-xs sm:text-sm font-medium"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <option value="monthly">Rutin Setiap Bulan</option>
                <option value="once">Sekali Bayar</option>
              </select>
            </div>
          </div>

          {accounts.length > 0 && (
            <div>
              <label htmlFor="bill-acc" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                Bayar Dari Dompet
              </label>
              <select
                id="bill-acc"
                value={accountId}
                onChange={(e) => setAccountId(e.target.value)}
                className="w-full min-h-11 px-3 rounded-xl border text-xs sm:text-sm font-medium"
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
          )}

          {error && (
            <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
              {error}
            </p>
          )}

          <div className="flex justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={() => setModalOpen(false)}
              className="min-h-10 px-4 rounded-xl text-xs font-semibold border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              Batal
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="min-h-10 px-4 rounded-xl text-xs font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {submitting ? 'Menyimpan...' : 'Simpan Tagihan'}
            </button>
          </div>
        </form>
      </Modal>
    </section>
  );
}
