import { useState, useEffect } from 'react';
import { ACCOUNT_TYPES, CARD_THEMES, getWalletOwners } from '../lib/formatters.js';
import { Modal } from './StateViews.jsx';
import { PlusIcon } from './Icons.jsx';

const PROVIDER_QUICK_PRESETS = [
  { label: 'BCA', provider: 'BCA', type: 'bank', theme: 'bca' },
  { label: 'SeaBank', provider: 'SeaBank', type: 'savings', theme: 'seabank' },
  { label: 'GoPay', provider: 'GoPay', type: 'ewallet', theme: 'gopay' },
  { label: 'DANA', provider: 'DANA', type: 'ewallet', theme: 'dana' },
  { label: 'ShopeePay', provider: 'ShopeePay', type: 'ewallet', theme: 'shopeepay' },
  { label: 'OVO', provider: 'OVO', type: 'ewallet', theme: 'ovo' },
  { label: 'Mandiri', provider: 'Mandiri', type: 'bank', theme: 'mandiri' },
  { label: 'Cash Tunai', provider: 'Uang Tunai', type: 'cash', theme: 'sage' }
];

export default function AccountModal({
  open,
  editingAccount,
  defaultOwner = '',
  settings = {},
  accounts = [],
  onClose,
  onSave,
  onDelete
}) {
  const walletOwners = getWalletOwners(settings, accounts);

  const [owner, setOwner] = useState('Taka');
  const [addingOwner, setAddingOwner] = useState(false);
  const [newOwnerInput, setNewOwnerInput] = useState('');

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
    setAddingOwner(false);
    setNewOwnerInput('');
    const owners = getWalletOwners(settings, accounts);
    const fallbackOwner = defaultOwner && defaultOwner !== 'all'
      ? defaultOwner
      : (owners[0] || 'Taka');

    if (editingAccount) {
      setOwner(editingAccount.owner || fallbackOwner);
      setName(editingAccount.name || '');
      setProvider(editingAccount.provider || '');
      setType(editingAccount.type || 'bank');
      setBalance(String(editingAccount.balance ?? 0));
      setCreditLimit(String(editingAccount.credit_limit ?? 0));
      setColorTheme(editingAccount.color_theme || 'sage');
      setNote(editingAccount.note || '');
    } else {
      setOwner(fallbackOwner);
      setName('');
      setProvider('');
      setType('bank');
      setBalance('0');
      setCreditLimit('0');
      setColorTheme('bca');
      setNote('');
    }
  }, [open, editingAccount, defaultOwner]);

  function applyProviderPreset(preset) {
    setProvider(preset.provider);
    setType(preset.type);
    setColorTheme(preset.theme);
    const cleanOwner = (addingOwner && newOwnerInput.trim()) ? newOwnerInput.trim() : owner;
    setName(`${preset.label} ${cleanOwner}`.trim());
    if (preset.type === 'cash' && !note) {
      setNote(`Uang tunai yang dipegang ${cleanOwner}`);
    }
  }

  function handleOwnerPick(pickedOwner) {
    const prevOwner = owner;
    setOwner(pickedOwner);
    setAddingOwner(false);
    if (!editingAccount && name.trim()) {
      const regex = new RegExp(`\\b${prevOwner}\\b$`, 'i');
      if (regex.test(name.trim())) {
        setName(name.trim().replace(regex, pickedOwner));
      }
    }
  }

  async function handleSubmit(e) {
    e.preventDefault();
    setError('');
    const finalOwner = addingOwner && newOwnerInput.trim() ? newOwnerInput.trim() : owner.trim();
    if (!finalOwner) {
      setError('Pilih atau isi nama pemilik dompet terlebih dahulu.');
      return;
    }
    if (!name.trim()) {
      setError('Nama dompet wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      await onSave(
        {
          name: name.trim(),
          owner: finalOwner,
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

  const activeOwnerLabel = addingOwner && newOwnerInput.trim() ? newOwnerInput.trim() : owner;
  const previewTheme = CARD_THEMES[colorTheme] || CARD_THEMES.sage;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingAccount ? 'Ubah Dompet & Pemilik' : 'Tambah Rekening / Dompet Atas Nama'}
      subtitle="Setiap orang bisa memiliki beberapa rekening (BCA, SeaBank, GoPay, DANA) serta uang cash tunai masing-masing."
    >
      <div
        className="rounded-2xl p-4 text-white mb-4 border border-white/15 flex items-center justify-between gap-3"
        style={{ background: previewTheme.bg }}
      >
        <div className="min-w-0">
          <div className="flex items-center gap-2">
            <span className="px-2 py-0.5 rounded-md text-[11px] font-bold bg-white/20 border border-white/20">
              Milik: {activeOwnerLabel || 'Pemilik'}
            </span>
            <span className="text-xs text-white/80 truncate">{provider || 'Bank / E-Wallet / Tunai'}</span>
          </div>
          <p className="font-display font-bold text-lg mt-1 truncate">
            {name || `BCA ${activeOwnerLabel || 'Anda'}`}
          </p>
        </div>
      </div>

      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Step 1: Owner Selection */}
        <div>
          <div className="flex items-center justify-between mb-1.5">
            <span className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
              1. Dompet Atas Nama Siapa?
            </span>
            <button
              type="button"
              onClick={() => setAddingOwner((v) => !v)}
              className="text-xs font-bold flex items-center gap-1"
              style={{ color: 'var(--sage-600)' }}
            >
              <PlusIcon size={13} />
              <span>{addingOwner ? 'Pilih yang Ada' : 'Tambah Nama Orang'}</span>
            </button>
          </div>

          {!addingOwner ? (
            <div className="flex flex-wrap gap-2">
              {walletOwners.map((person) => {
                const selected = owner.toLowerCase() === person.toLowerCase();
                return (
                  <button
                    key={person}
                    type="button"
                    onClick={() => handleOwnerPick(person)}
                    className="min-h-10 px-4 py-1.5 rounded-xl text-xs sm:text-sm font-bold border transition-colors"
                    style={{
                      backgroundColor: selected ? 'var(--sage-btn)' : 'var(--bg-subtle)',
                      borderColor: selected ? 'var(--sage-btn)' : 'var(--border-subtle)',
                      color: selected ? '#FFFFFF' : 'var(--text-primary)'
                    }}
                  >
                    {person}
                  </button>
                );
              })}
            </div>
          ) : (
            <input
              type="text"
              maxLength={40}
              placeholder="Ketik nama pemilik dompet (contoh: Taka, Salsa, Bersama)"
              value={newOwnerInput}
              onChange={(e) => setNewOwnerInput(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-bold"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          )}
        </div>

        {/* Step 2: 1-Click Bank / E-Wallet / Cash Presets */}
        <div>
          <span className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            2. Pilih Cepat Jenis Rekening / E-Wallet / Cash {activeOwnerLabel}:
          </span>
          <div className="flex flex-wrap gap-1.5">
            {PROVIDER_QUICK_PRESETS.map((p) => {
              const active = provider.toLowerCase() === p.provider.toLowerCase();
              return (
                <button
                  key={p.label}
                  type="button"
                  onClick={() => applyProviderPreset(p)}
                  className="min-h-9 px-3 py-1 rounded-xl text-xs font-semibold border transition-colors"
                  style={{
                    backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-subtle)',
                    borderColor: active ? 'var(--sage-600)' : 'var(--border-subtle)',
                    color: 'var(--text-primary)'
                  }}
                >
                  {p.label}
                </button>
              );
            })}
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label htmlFor="acc-name" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Nama Dompet
            </label>
            <input
              id="acc-name"
              type="text"
              required
              placeholder={`Contoh: BCA ${activeOwnerLabel}`}
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
          <div>
            <label htmlFor="acc-provider" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Bank / E-Wallet / Tunai
            </label>
            <input
              id="acc-provider"
              type="text"
              placeholder="Contoh: BCA, SeaBank, GoPay, DANA, Uang Tunai"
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
              {type === 'credit'
                ? 'Tagihan Saat Ini (Isi minus, misal -500000)'
                : type === 'cash'
                  ? `Uang Cash Dipegang ${activeOwnerLabel} (Rp)`
                  : 'Saldo Saat Ini (Rp)'}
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
                  className="min-h-10 px-3 py-1.5 rounded-xl text-xs font-semibold text-white border-2 transition-transform active:scale-95"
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
            placeholder={`Contoh: Rekening operasional harian ${activeOwnerLabel}`}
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
