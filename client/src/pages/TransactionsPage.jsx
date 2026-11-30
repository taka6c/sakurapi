import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import {
  formatAccountOptionLabel,
  formatDateIndo,
  formatRp,
  formatTimeShort,
  getWalletOwners,
  groupAccountsByOwner
} from '../lib/formatters.js';
import { CategoryBadgeGlyph, DownloadIcon, EditIcon, LedgerIcon, PlusIcon, TrashIcon } from '../components/Icons.jsx';
import { EmptyState } from '../components/StateViews.jsx';

export default function TransactionsPage({
  transactions = [],
  accounts = [],
  settings = {},
  hideBalances,
  onOpenQuickLog,
  onOpenImport,
  onEditTransaction,
  onDeleteTransaction
}) {
  const [search, setSearch] = useState('');
  const [ownerFilter, setOwnerFilter] = useState('all');
  const [typeFilter, setTypeFilter] = useState('all');
  const [accountFilter, setAccountFilter] = useState('all');

  const walletOwners = useMemo(() => getWalletOwners(settings, accounts), [settings, accounts]);
  const accountGroups = useMemo(() => groupAccountsByOwner(accounts, settings), [accounts, settings]);

  function handleDownloadCsv() {
    const header = ['Tanggal', 'Waktu', 'Tipe', 'Kategori', 'Nominal (Rp)', 'Dompet', 'Dompet Tujuan', 'Target Tabungan', 'Catatan', 'Status Sync'];
    const escapeCell = (v) => {
      let s = String(v ?? '');
      // Prevent CSV formula injection (=, +, -, @, tab, CR)
      if (/^[=+\-@\t\r]/.test(s)) {
        s = `'${s}`;
      }
      return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
    };
    const lines = [header.map(escapeCell).join(',')];
    for (const tx of transactions) {
      lines.push([
        tx.occurred_date,
        tx.occurred_at,
        tx.type,
        tx.category,
        Number(tx.amount),
        tx.account_name || '',
        tx.to_account_name || '',
        tx.goal_name || '',
        tx.note || '',
        tx.sync_status
      ].map(escapeCell).join(','));
    }
    const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = 'rumy-wallet-transaksi.csv';
    a.click();
    URL.revokeObjectURL(url);
  }

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const ownerLower = ownerFilter.toLowerCase();
    return transactions.filter((tx) => {
      if (ownerFilter !== 'all') {
        const srcOwner = (tx.account_owner || '').toLowerCase();
        const dstOwner = (tx.to_account_owner || '').toLowerCase();
        if (srcOwner !== ownerLower && dstOwner !== ownerLower) return false;
      }
      if (typeFilter !== 'all' && tx.type !== typeFilter) return false;
      if (accountFilter !== 'all' && tx.account_id !== accountFilter && tx.to_account_id !== accountFilter) return false;
      if (q) {
        const hay = `${tx.category} ${tx.note} ${tx.account_name} ${tx.account_owner || ''} ${tx.to_account_name || ''} ${tx.to_account_owner || ''}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }, [transactions, search, ownerFilter, typeFilter, accountFilter]);

  const groupedByDate = useMemo(() => {
    const map = new Map();
    for (const tx of filtered) {
      const key = tx.occurred_date || 'Lainnya';
      if (!map.has(key)) map.set(key, []);
      map.get(key).push(tx);
    }
    return Array.from(map.entries());
  }, [filtered]);

  return (
    <motion.div
      initial={{ opacity: 0, y: 10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ type: 'spring', stiffness: 320, damping: 26 }}
      className="space-y-5"
    >
      {/* Toolbar */}
      <section
        aria-label="Filter dan ekspor transaksi"
        className="rounded-3xl p-4 sm:p-5 border space-y-3"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-2.5">
          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onOpenQuickLog('expense')}
              className="min-h-11 px-4 py-2 rounded-xl text-sm font-bold text-white flex items-center gap-2"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              <PlusIcon size={16} />
              <span>Catat Baru</span>
            </button>
            <button
              type="button"
              onClick={onOpenImport}
              className="min-h-11 px-4 py-2 rounded-xl text-sm font-bold border inline-flex items-center gap-2"
              style={{
                backgroundColor: 'var(--sage-soft)',
                borderColor: 'var(--sage-600)',
                color: 'var(--text-primary)'
              }}
            >
              <LedgerIcon size={16} />
              <span>Impor Mutasi (Foto / PDF / CSV)</span>
            </button>
            <button
              type="button"
              onClick={handleDownloadCsv}
              className="min-h-11 px-4 py-2 rounded-xl text-sm font-semibold border inline-flex items-center gap-2"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              <DownloadIcon size={16} />
              <span>Unduh CSV</span>
            </button>
          </div>

          <span className="text-xs font-semibold tabular-nums" style={{ color: 'var(--text-secondary)' }}>
            Menampilkan {filtered.length} dari {transactions.length} catatan
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          <div>
            <label htmlFor="filter-search" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Cari Catatan atau Kategori
            </label>
            <input
              id="filter-search"
              type="search"
              placeholder="Ketik makan, bensin, gaji..."
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          <div>
            <label htmlFor="filter-owner" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Atas Nama Orang
            </label>
            <select
              id="filter-owner"
              value={ownerFilter}
              onChange={(e) => setOwnerFilter(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <option value="all">Semua (Gabungan)</option>
              {walletOwners.map((person) => (
                <option key={person} value={person}>{person}</option>
              ))}
            </select>
          </div>

          <div>
            <label htmlFor="filter-type" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Tipe Transaksi
            </label>
            <select
              id="filter-type"
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <option value="all">Semua Tipe</option>
              <option value="expense">Pengeluaran</option>
              <option value="income">Pemasukan</option>
              <option value="transfer">Transfer Antar Dompet</option>
              <option value="savings">Setoran Target</option>
            </select>
          </div>

          <div>
            <label htmlFor="filter-account" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
              Dompet / Rekening
            </label>
            <select
              id="filter-account"
              value={accountFilter}
              onChange={(e) => setAccountFilter(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <option value="all">Semua Dompet</option>
              {accountGroups.map((g) => (
                <optgroup key={g.owner} label={`Dompet ${g.owner}`}>
                  {g.accounts.map((acc) => (
                    <option key={acc.id} value={acc.id}>
                      {formatAccountOptionLabel(acc, { includeBalance: false })}
                    </option>
                  ))}
                </optgroup>
              ))}
            </select>
          </div>
        </div>
      </section>

      {transactions.length === 0 ? (
        <EmptyState
          title="Buku Catatan Masih Kosong"
          description="Setiap pengeluaran, pemasukan, transfer antar dompet, atau setoran target tabungan akan tercatat rapi di sini dan tersinkron ke Google Spreadsheet."
          actionLabel="Catat Transaksi Pertama"
          onAction={() => onOpenQuickLog('expense')}
        />
      ) : filtered.length === 0 ? (
        <EmptyState
          title="Tidak Ada Transaksi Cocok"
          description="Ubah kata kunci pencarian atau setel ulang filter tipe dan dompet."
          actionLabel="Reset Filter"
          onAction={() => {
            setSearch('');
            setOwnerFilter('all');
            setTypeFilter('all');
            setAccountFilter('all');
          }}
        />
      ) : (
        <div className="space-y-4">
          {groupedByDate.map(([dateKey, items]) => (
            <section
              key={dateKey}
              aria-label={`Transaksi tanggal ${formatDateIndo(dateKey)}`}
              className="rounded-3xl p-4 sm:p-5 border"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
            >
              <h2 className="font-display font-bold text-sm mb-3" style={{ color: 'var(--text-secondary)' }}>
                {formatDateIndo(dateKey)} ({dateKey})
              </h2>
              <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                {items.map((tx) => {
                  const isIncome = tx.type === 'income';
                  const isTransfer = tx.type === 'transfer';
                  const isSavings = tx.type === 'savings';

                  return (
                    <li key={tx.id} className="py-3.5 first:pt-0 last:pb-0 flex flex-col sm:flex-row sm:items-center justify-between gap-2.5">
                      <div className="flex items-start sm:items-center gap-3 min-w-0 flex-1">
                        <span
                          className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                          style={{
                            backgroundColor: isIncome ? 'var(--income-bg)' : 'var(--bg-subtle)',
                            color: isIncome ? 'var(--income)' : 'var(--sage-600)'
                          }}
                        >
                          <CategoryBadgeGlyph category={tx.category} type={tx.type} />
                        </span>
                        <div className="min-w-0 flex-1">
                          <div className="flex flex-wrap items-center gap-2">
                            <p className="text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                              {tx.category}
                            </p>
                            <span
                              className="px-2 py-0.5 rounded-md text-[11px] font-semibold shrink-0"
                              style={{
                                backgroundColor: tx.sync_status === 'synced' ? 'var(--income-bg)' : tx.sync_status === 'error' ? 'var(--danger-bg)' : 'var(--bg-subtle)',
                                color: tx.sync_status === 'synced' ? 'var(--income)' : tx.sync_status === 'error' ? 'var(--danger-ink)' : 'var(--text-secondary)'
                              }}
                            >
                              {tx.sync_status === 'synced' ? 'Tersinkron' : tx.sync_status === 'error' ? 'Gagal Sync' : 'Lokal'}
                            </span>
                          </div>
                          <p className="text-xs break-words mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                            {tx.account_owner && !(tx.account_name || '').toLowerCase().includes(tx.account_owner.toLowerCase())
                              ? `[${tx.account_owner}] ${tx.account_name}`
                              : tx.account_name}
                            {tx.to_account_name
                              ? ` -> ${tx.to_account_owner && !tx.to_account_name.toLowerCase().includes(tx.to_account_owner.toLowerCase()) ? `[${tx.to_account_owner}] ${tx.to_account_name}` : tx.to_account_name}`
                              : ''}
                            {tx.goal_name ? ` -> Target: ${tx.goal_name}` : ''}
                            {tx.note ? ` | ${tx.note}` : ''}
                          </p>
                        </div>
                      </div>

                      <div className="flex items-center justify-between sm:justify-end gap-2 pl-[52px] sm:pl-0 shrink-0">
                        <div className="text-left sm:text-right mr-1">
                          <p
                            className="font-display font-bold text-sm sm:text-base tabular-nums"
                            style={{
                              color: isIncome
                                ? 'var(--income)'
                                : isTransfer || isSavings
                                  ? 'var(--text-primary)'
                                  : 'var(--danger-ink)'
                            }}
                          >
                            {isIncome ? '+' : isTransfer ? '' : '-'}
                            {formatRp(tx.amount, { masked: hideBalances })}
                          </p>
                          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                            {formatTimeShort(tx.occurred_at)}
                          </p>
                        </div>

                        <div className="flex items-center gap-1.5">
                          {!isSavings && (
                            <button
                              type="button"
                              onClick={() => onEditTransaction(tx)}
                              aria-label={`Ubah transaksi ${tx.category}`}
                              className="min-w-11 min-h-11 flex items-center justify-center rounded-xl border"
                              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                            >
                              <EditIcon size={16} />
                            </button>
                          )}
                          <button
                            type="button"
                            onClick={() => onDeleteTransaction(tx.id)}
                            aria-label={`Hapus transaksi ${tx.category}`}
                            className="min-w-11 min-h-11 flex items-center justify-center rounded-xl border"
                            style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }}
                          >
                            <TrashIcon size={16} />
                          </button>
                        </div>
                      </div>
                    </li>
                  );
                })}
              </ul>
            </section>
          ))}
        </div>
      )}
    </motion.div>
  );
}
