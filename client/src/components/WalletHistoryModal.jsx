import React, { useMemo, useState } from 'react';
import {
  CloseIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  TransferIcon,
  EditIcon,
  TrashIcon,
  WalletIcon
} from './Icons.jsx';
import { formatRp, formatDateIndo } from '../lib/formatters.js';

export default function WalletHistoryModal({
  account,
  accounts = [],
  transactions = [],
  hideBalances = false,
  onClose,
  onEditTransaction,
  onDeleteTransaction
}) {
  const [search, setSearch] = useState('');
  const [filterType, setFilterType] = useState('all');

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );

  const walletTransactions = useMemo(() => {
    if (!account) return [];
    return transactions
      .filter((tx) => tx.account_id === account.id || tx.to_account_id === account.id)
      .sort((a, b) => (b.occurred_date || '').localeCompare(a.occurred_date || '') || (b.created_at || '').localeCompare(a.created_at || ''));
  }, [account, transactions]);

  const stats = useMemo(() => {
    let inflow = 0;
    let outflow = 0;
    for (const tx of walletTransactions) {
      const amt = Number(tx.amount || 0);
      if (tx.type === 'income') {
        inflow += amt;
      } else if (tx.type === 'transfer') {
        if (tx.to_account_id === account?.id) inflow += amt;
        if (tx.account_id === account?.id) outflow += amt;
      } else {
        outflow += amt;
      }
    }
    return { inflow, outflow, count: walletTransactions.length };
  }, [walletTransactions, account]);

  const filteredTransactions = useMemo(() => {
    const q = search.trim().toLowerCase();
    return walletTransactions.filter((tx) => {
      const isIncomingTransfer = tx.type === 'transfer' && tx.to_account_id === account?.id;
      const isOutgoingTransfer = tx.type === 'transfer' && tx.account_id === account?.id;

      if (filterType === 'in') {
        if (tx.type !== 'income' && !isIncomingTransfer) return false;
      } else if (filterType === 'out') {
        if (tx.type === 'income' || isIncomingTransfer) return false;
      } else if (filterType === 'transfer') {
        if (tx.type !== 'transfer') return false;
      }

      if (!q) return true;
      const otherAcc = isIncomingTransfer
        ? accountMap.get(tx.account_id)
        : isOutgoingTransfer
          ? accountMap.get(tx.to_account_id)
          : null;
      return (
        (tx.note || '').toLowerCase().includes(q) ||
        (tx.category || '').toLowerCase().includes(q) ||
        (otherAcc?.name || '').toLowerCase().includes(q) ||
        String(tx.amount || '').includes(q)
      );
    });
  }, [walletTransactions, filterType, search, account, accountMap]);

  if (!account) return null;

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-black/70 p-0 backdrop-blur-sm sm:items-center sm:p-4"
      onClick={onClose}
    >
      <div
        className="flex max-h-[90vh] w-full max-w-2xl flex-col overflow-hidden rounded-t-2xl border border-slate-800 bg-[#0D131F] text-slate-100 shadow-2xl sm:rounded-2xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-start justify-between gap-3 border-b border-slate-800/80 px-5 py-4">
          <div className="flex items-center gap-3 min-w-0">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-blue-500/15 text-blue-400 border border-blue-500/25">
              <WalletIcon size={20} />
            </div>
            <div className="min-w-0">
              <div className="flex items-center gap-2 flex-wrap">
                <h2 className="truncate text-base font-bold text-white">{account.name}</h2>
                {account.owner && (
                  <span className="rounded-full bg-slate-800 px-2 py-0.5 text-[11px] font-semibold text-slate-300">
                    {account.owner}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-0.5">
                Saldo saat ini:{' '}
                <span className="font-semibold text-slate-200 tabular-nums">
                  {formatRp(account.balance || 0, { masked: hideBalances })}
                </span>
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup riwayat dompet"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-white focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
          >
            <CloseIcon size={18} />
          </button>
        </div>

        {/* Summary Strip */}
        <div className="grid grid-cols-3 gap-2 border-b border-slate-800/80 bg-[#0A0F1A] px-5 py-3">
          <div className="rounded-xl border border-emerald-500/20 bg-emerald-500/5 px-3 py-2">
            <p className="text-[11px] font-medium text-emerald-300/80">Total Masuk</p>
            <p className="mt-0.5 text-xs sm:text-sm font-bold text-emerald-400 tabular-nums">
              {hideBalances ? 'Rp ••••••' : `+${formatRp(stats.inflow)}`}
            </p>
          </div>
          <div className="rounded-xl border border-rose-500/20 bg-rose-500/5 px-3 py-2">
            <p className="text-[11px] font-medium text-rose-300/80">Total Keluar</p>
            <p className="mt-0.5 text-xs sm:text-sm font-bold text-rose-400 tabular-nums">
              {hideBalances ? 'Rp ••••••' : `-${formatRp(stats.outflow)}`}
            </p>
          </div>
          <div className="rounded-xl border border-slate-800 bg-slate-900/60 px-3 py-2">
            <p className="text-[11px] font-medium text-slate-400">Transaksi</p>
            <p className="mt-0.5 text-xs sm:text-sm font-bold text-slate-100 tabular-nums">
              {stats.count} item
            </p>
          </div>
        </div>

        {/* Filter & Search */}
        <div className="flex flex-col gap-2.5 border-b border-slate-800/80 px-5 py-3 sm:flex-row sm:items-center sm:justify-between">
          <div className="flex items-center gap-1.5 overflow-x-auto">
            {[
              { id: 'all', label: 'Semua' },
              { id: 'in', label: 'Masuk' },
              { id: 'out', label: 'Keluar' },
              { id: 'transfer', label: 'Transfer' }
            ].map((tab) => (
              <button
                key={tab.id}
                type="button"
                onClick={() => setFilterType(tab.id)}
                className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold transition-colors whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500 ${
                  filterType === tab.id
                    ? 'bg-blue-600 text-white'
                    : 'bg-slate-800/80 text-slate-300 hover:bg-slate-800'
                }`}
              >
                {tab.label}
              </button>
            ))}
          </div>

          <div className="relative flex-1 sm:max-w-[220px]">
            <svg
              width="14"
              height="14"
              viewBox="0 0 24 24"
              fill="none"
              stroke="currentColor"
              strokeWidth="2"
              strokeLinecap="round"
              strokeLinejoin="round"
              className="pointer-events-none absolute left-2.5 top-1/2 -translate-y-1/2 text-slate-400"
              aria-hidden="true"
            >
              <circle cx="11" cy="11" r="8" />
              <path d="m21 21-4.3-4.3" />
            </svg>
            <input
              type="text"
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              placeholder="Cari catatan / kategori..."
              className="w-full rounded-lg border border-slate-800 bg-slate-900/90 py-1.5 pl-8 pr-3 text-xs text-slate-100 placeholder:text-slate-500 focus:border-blue-500 focus:outline-none"
            />
          </div>
        </div>

        {/* Transaction List */}
        <div className="flex-1 overflow-y-auto px-5 py-3 space-y-2">
          {filteredTransactions.length === 0 ? (
            <div className="flex flex-col items-center justify-center py-12 text-center">
              <WalletIcon size={32} className="text-slate-600 mb-2" />
              <p className="text-sm font-medium text-slate-300">Belum ada riwayat transaksi</p>
              <p className="text-xs text-slate-500 mt-1">
                Transaksi masuk, keluar, maupun transfer untuk dompet ini akan muncul di sini.
              </p>
            </div>
          ) : (
            filteredTransactions.map((tx) => {
              const isIncomingTransfer = tx.type === 'transfer' && tx.to_account_id === account.id;
              const isOutgoingTransfer = tx.type === 'transfer' && tx.account_id === account.id;
              const isPositive = tx.type === 'income' || isIncomingTransfer;
              const otherAcc = isIncomingTransfer
                ? accountMap.get(tx.account_id)
                : isOutgoingTransfer
                  ? accountMap.get(tx.to_account_id)
                  : null;

              return (
                <div
                  key={`${tx.id}-${isIncomingTransfer ? 'in' : 'out'}`}
                  className="group flex items-center justify-between gap-3 rounded-xl border border-slate-800/80 bg-[#111827]/80 px-3.5 py-2.5 transition-colors hover:border-slate-700"
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-xl border ${
                        tx.type === 'transfer'
                          ? 'border-blue-500/25 bg-blue-500/10 text-blue-400'
                          : isPositive
                            ? 'border-emerald-500/25 bg-emerald-500/10 text-emerald-400'
                            : 'border-rose-500/25 bg-rose-500/10 text-rose-400'
                      }`}
                    >
                      {tx.type === 'transfer' ? (
                        <TransferIcon size={16} />
                      ) : isPositive ? (
                        <ArrowDownIcon size={16} />
                      ) : (
                        <ArrowUpIcon size={16} />
                      )}
                    </div>
                    <div className="min-w-0">
                      <p className="truncate text-sm font-semibold text-slate-100">
                        {tx.note || tx.category || 'Transaksi'}
                      </p>
                      <div className="flex flex-wrap items-center gap-1.5 text-[11px] text-slate-400 mt-0.5">
                        <span>{formatDateIndo(tx.occurred_date)}</span>
                        <span>·</span>
                        <span className="text-slate-300">{tx.category}</span>
                        {tx.type === 'transfer' && otherAcc && (
                          <>
                            <span>·</span>
                            <span className="text-blue-400">
                              {isIncomingTransfer ? `Dari ${otherAcc.name}` : `Ke ${otherAcc.name}`}
                            </span>
                          </>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span
                      className={`text-sm font-bold tabular-nums ${
                        isPositive ? 'text-emerald-400' : 'text-rose-400'
                      }`}
                    >
                      {hideBalances
                        ? 'Rp ••••••'
                        : `${isPositive ? '+' : '-'}${formatRp(tx.amount)}`}
                    </span>

                    <div className="flex items-center gap-1">
                      {onEditTransaction && (
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          title="Edit transaksi"
                          aria-label="Edit transaksi"
                          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-blue-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-500"
                        >
                          <EditIcon size={14} />
                        </button>
                      )}
                      {onDeleteTransaction && (
                        <button
                          type="button"
                          onClick={() => onDeleteTransaction(tx.id)}
                          title="Hapus transaksi"
                          aria-label="Hapus transaksi"
                          className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-rose-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-rose-500"
                        >
                          <TrashIcon size={14} />
                        </button>
                      )}
                    </div>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>
    </div>
  );
}
