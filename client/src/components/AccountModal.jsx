import { useState, useEffect } from 'react';
import { ACCOUNT_TYPES, CARD_THEMES } from '../lib/formatters.js';
import { Modal } from './StateViews.jsx';

export default function AccountModal({ open, editingAccount, onClose, onSave, onDelete }) {
  const [name, setName] = useState('');
  const [provider, setProvider] = useState('');
  const [type, setType] = useState('bank');
  const [balance, setBalance] = useState('0');
  const [creditLimit, setCreditLimit] = useState('0');
  const [colorTheme, setColorTheme] = useState('bca');
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    if (!open) return;
    setError('');
    if (editingAccount) {
      setName(editingAccount.name || '');
      setProvider(editingAccount.provider || '');
      setType(editingAccount.type || 'bank');
      setBalance(String(editingAccount.balance ?? 0));
      setCreditLimit(String(editingAccount.credit_limit ?? 0));
      setColorTheme(editingAccount.color_theme || 'sage');
      setNote(editingAccount.note || '');
    } else {
      setName('');
      setProvider('');
      setType('bank');
      setBalance('0');
      setCreditLimit('0');
      setColorTheme('bca');
      setNote('');
    }
  }, [open, editingAccount]);

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    if (!name.trim()) {
      setError('Nama dompet wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await onSave(
        {
          name: name.trim(),
          provider: provider.trim(),
          type,
          balance: Number(balance) || 0,
          credit_limit: type === 'credit' ? Math.max(0, Number(creditLimit) || 0) : 0,
          color_theme: colorTheme,
          note: note.trim()
        },
        editingAccount?.id || null
      );
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan dompet.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleDelete() {
    if (!editingAccount) return;
    setSubmitting(true);
    setError('');
    try {
      await onDelete(editingAccount.id);
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal menghapus dompet.');
    } finally {
      setSubmitting(false);
    }
  }

  const previewTheme = CARD_THEMES[colorTheme] || CARD_THEMES.sage;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingAccount ? 'Ubah Dompet & Rekening' : 'Tambah Dompet Baru'}
      subtitle="Kelola rekening bank, dompet digital, uang tunai, atau kartu kredit Anda."
    >
      <div
        className="rounded-2xl p-4 text-white mb-4 border border-white/15"
        style={{ background: previewTheme.bg }}
      >
        <p className="text-xs text-white/80">{provider || 'Penyedia'}</p>
        <p className="font-display font-bold text-lg mt-0.5">{name || 'Nama Dompet Anda'}</p>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="acc-name" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Nama Dompet
            </label>
            <input
              id="acc-name"
              type="text"
              required
              placeholder="Contoh: BCA Utama"
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
          <div>
            <label htmlFor="acc-provider" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Bank / E-Wallet
            </label>
            <input
              id="acc-provider"
              type="text"
              placeholder="Contoh: BCA, GoPay, Mandiri"
              value={provider}
              onChange={(e) => setProvider(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="acc-type" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Tipe Akun
            </label>
            <select
              id="acc-type"
              value={type}
              onChange={(e) => setType(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              {ACCOUNT_TYPES.map((t) => (
                <option key={t.value} value={t.value}>{t.label}</option>
              ))}
            </select>
          </div>
          <div>
            <label htmlFor="acc-balance" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              {type === 'credit' ? 'Tagihan Saat Ini (Isi minus, misal -500000)' : 'Saldo Saat Ini (Rp)'}
            </label>
            <input
              id="acc-balance"
              type="number"
              step="any"
              required
              value={balance}
              onChange={(e) => setBalance(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-bold tabular-nums"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
        </div>

        {type === 'credit' && (
          <div>
            <label htmlFor="acc-limit" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Batas Limit Kartu Kredit (Rp)
            </label>
            <input
              id="acc-limit"
              type="number"
              min="0"
              step="any"
              value={creditLimit}
              onChange={(e) => setCreditLimit(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-bold tabular-nums"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
        )}

        <div>
          <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Warna Kartu
          </span>
          <div className="flex flex-wrap gap-2">
            {Object.entries(CARD_THEMES).map(([key, theme]) => {
              const selected = colorTheme === key;
              return (
                <button
                  key={key}
                  type="button"
                  onClick={() => setColorTheme(key)}
                  aria-label={`Pilih tema kartu ${theme.label}`}
                  className="min-h-11 px-3 py-1.5 rounded-xl text-xs font-semibold text-white border-2 transition-transform active:scale-95"
                  style={{
                    background: theme.bg,
                    borderColor: selected ? 'var(--focus-ring)' : 'transparent'
                  }}
                >
                  {theme.label.split(' ')[0]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label htmlFor="acc-note" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Catatan (Opsional)
          </label>
          <input
            id="acc-note"
            type="text"
            placeholder="Contoh: Rekening operasional harian"
            value={note}
            onChange={(e) => setNote(e.target.value)}
            className="w-full min-h-11 px-3.5 rounded-xl border text-sm"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
        </div>

        {error && (
          <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
            {error}
          </p>
        )}

        <div className="flex flex-wrap items-center justify-between gap-2 pt-2">
          {editingAccount ? (
            <button
              type="button"
              onClick={handleDelete}
              disabled={submitting}
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border"
              style={{
                backgroundColor: 'var(--danger-bg)',
                borderColor: 'var(--danger)',
                color: 'var(--danger-ink)'
              }}
            >
              Hapus Dompet
            </button>
          ) : (
            <span />
          )}

          <div className="flex items-center gap-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 px-4 py-2 rounded-xl text-sm font-semibold border"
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
              className="min-h-11 px-5 py-2 rounded-xl text-sm font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {submitting ? 'Menyimpan...' : 'Simpan Dompet'}
            </button>
          </div>
        </div>
      </form>
    </Modal>
  );
}
