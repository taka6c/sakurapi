import { useEffect, useMemo, useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import BankCardVisual from './BankCardVisual.jsx';
import {
  ArrowDownIcon,
  ArrowUpIcon,
  ChevronLeftIcon,
  ChevronRightIcon,
  EditIcon,
  PlusIcon,
  TransferIcon,
  TrashIcon
} from './Icons.jsx';
import {
  computeMonthlyWalletStats,
  formatMonthLabel,
  formatPlainAmount,
  getCurrentMonth,
  getTodayDate,
  normalizeJakartaDate,
  normalizeJakartaMonth,
  shiftMonth
} from '../lib/formatters.js';

function formatDaySectionHeader(dateStr) {
  const clean = normalizeJakartaDate(dateStr, '');
  if (!clean) return 'Tanpa Tanggal';
  if (clean === getTodayDate()) return 'Hari Ini';
  const d = new Date(`${clean}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return clean;
  try {
    return new Intl.DateTimeFormat('id-ID', {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      timeZone: 'UTC'
    }).format(d);
  } catch {
    return clean;
  }
}

export default function WalletDetailSheet({
  account,
  accounts = [],
  transactions = [],
  initialMonth,
  hideBalances = false,
  onClose,
  onEditAccount,
  onEditTransaction,
  onDeleteTransaction,
  onOpenTransfer,
  onOpenAddTx,
  onOpenImport
}) {
  const [selectedMonth, setSelectedMonth] = useState(() => normalizeJakartaMonth(initialMonth, getCurrentMonth()));
  const [showSearch, setShowSearch] = useState(false);
  const [searchQuery, setSearchQuery] = useState('');
  const [menuOpen, setMenuOpen] = useState(false);
  const [showAllMonths, setShowAllMonths] = useState(false);

  useEffect(() => {
    setSelectedMonth(normalizeJakartaMonth(initialMonth, getCurrentMonth()));
    setShowSearch(false);
    setSearchQuery('');
    setMenuOpen(false);
    setShowAllMonths(false);
  }, [account?.id, initialMonth]);

  useEffect(() => {
    if (!account) return;
    const onKeyDown = (e) => {
      if (e.key === 'Escape') {
        if (menuOpen) setMenuOpen(false);
        else onClose?.();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [account, menuOpen, onClose]);

  const accountMap = useMemo(
    () => new Map(accounts.map((a) => [a.id, a])),
    [accounts]
  );

  const stats = useMemo(
    () =>
      account
        ? computeMonthlyWalletStats([account], transactions, selectedMonth, {
            perSingleAccountId: account.id
          })
        : { remaining: 0, startOfMonth: 0, moneyIn: 0, used: 0, usedPercent: 0 },
    [account, transactions, selectedMonth]
  );

  const monthTransactions = useMemo(() => {
    if (!account) return [];
    const q = searchQuery.trim().toLowerCase();
    return (transactions || [])
      .filter((tx) => {
        if (tx.account_id !== account.id && tx.to_account_id !== account.id) return false;
        if (!showAllMonths && !q) {
          const txMonth = normalizeJakartaMonth(tx.occurred_date, '');
          if (txMonth !== selectedMonth) return false;
        }
        if (q) {
          const isIn = tx.type === 'transfer' && tx.to_account_id === account.id;
          const otherAcc = isIn ? accountMap.get(tx.account_id) : accountMap.get(tx.to_account_id);
          return (
            (tx.note || '').toLowerCase().includes(q) ||
            (tx.category || '').toLowerCase().includes(q) ||
            (otherAcc?.name || '').toLowerCase().includes(q) ||
            String(tx.amount || '').includes(q)
          );
        }
        return true;
      })
      .sort(
        (a, b) =>
          (b.occurred_date || '').localeCompare(a.occurred_date || '') ||
          (b.created_at || '').localeCompare(a.created_at || '')
      );
  }, [account, transactions, selectedMonth, showAllMonths, searchQuery, accountMap]);

  const groupedByDate = useMemo(() => {
    const groups = [];
    const byDate = new Map();
    for (const tx of monthTransactions) {
      const dateKey = normalizeJakartaDate(tx.occurred_date, 'unknown');
      if (!byDate.has(dateKey)) {
        const group = { dateKey, label: formatDaySectionHeader(dateKey), items: [] };
        byDate.set(dateKey, group);
        groups.push(group);
      }
      byDate.get(dateKey).items.push(tx);
    }
    return groups;
  }, [monthTransactions]);

  if (!account) return null;

  const progressRemaining = Math.max(0, Math.min(100, 100 - Math.min(100, stats.usedPercent || 0)));

  return (
    <div
      className="fixed inset-0 z-40 flex items-end sm:items-center justify-center bg-black/70 backdrop-blur-sm sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label={`Detail dompet ${account.name}`}
    >
      <motion.div
        initial={{ y: 40, opacity: 0 }}
        animate={{ y: 0, opacity: 1 }}
        exit={{ y: 40, opacity: 0 }}
        transition={{ type: 'spring', stiffness: 360, damping: 32 }}
        onClick={(e) => e.stopPropagation()}
        className="relative flex flex-col w-full max-w-full sm:max-w-xl md:max-w-2xl lg:max-w-4xl max-h-[92dvh] sm:max-h-[88dvh] rounded-t-[28px] sm:rounded-[28px] border border-white/10 overflow-hidden shadow-2xl"
        style={{ backgroundColor: '#121721', color: 'var(--text-primary)' }}
      >
        {/* Drag Handle */}
        <div className="flex justify-center pt-2.5 pb-1 shrink-0">
          <div className="w-10 h-1 rounded-full bg-white/15" aria-hidden="true" />
        </div>

        {/* Sheet Top Bar: < Back | < Month > | Search & Menu */}
        <div className="relative flex items-center justify-between gap-2 px-4 py-2 shrink-0">
          <button
            type="button"
            onClick={onClose}
            aria-label="Tutup detail kartu"
            className="w-10 h-10 rounded-full border flex items-center justify-center transition-colors hover:bg-white/10"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <ChevronLeftIcon size={18} />
          </button>

          {/* Month Selector Pill */}
          <div
            className="h-10 px-2 rounded-full border flex items-center gap-1"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => {
                setShowAllMonths(false);
                setSelectedMonth((m) => shiftMonth(m, -1));
              }}
              aria-label="Bulan sebelumnya"
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 text-slate-300"
            >
              <ChevronLeftIcon size={14} />
            </button>
            <button
              type="button"
              onClick={() => setShowAllMonths((v) => !v)}
              title="Klik untuk beralih bulan ini / semua bulan"
              className="px-2 text-xs font-bold tracking-tight whitespace-nowrap"
              style={{ color: 'var(--text-primary)' }}
            >
              {showAllMonths ? 'Semua Bulan' : formatMonthLabel(selectedMonth)}
            </button>
            <button
              type="button"
              onClick={() => {
                setShowAllMonths(false);
                setSelectedMonth((m) => shiftMonth(m, 1));
              }}
              aria-label="Bulan berikutnya"
              className="w-7 h-7 rounded-full flex items-center justify-center hover:bg-white/10 text-slate-300"
            >
              <ChevronRightIcon size={14} />
            </button>
          </div>

          {/* Search & More Pill */}
          <div
            className="h-10 px-1.5 rounded-full border flex items-center gap-1 relative"
            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
          >
            <button
              type="button"
              onClick={() => setShowSearch((v) => !v)}
              aria-label="Cari transaksi di kartu ini"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10"
              style={{ color: showSearch ? 'var(--sage-600)' : 'var(--text-primary)' }}
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
                <circle cx="11" cy="11" r="8" />
                <path d="m21 21-4.3-4.3" />
              </svg>
            </button>
            <button
              type="button"
              onClick={() => setMenuOpen((v) => !v)}
              aria-label="Menu opsi kartu"
              className="w-8 h-8 rounded-full flex items-center justify-center hover:bg-white/10"
            >
              <svg width="16" height="16" viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
                <circle cx="6" cy="12" r="1.7" />
                <circle cx="12" cy="12" r="1.7" />
                <circle cx="18" cy="12" r="1.7" />
              </svg>
            </button>

            <AnimatePresence>
              {menuOpen && (
                <motion.div
                  initial={{ opacity: 0, scale: 0.95, y: -4 }}
                  animate={{ opacity: 1, scale: 1, y: 0 }}
                  exit={{ opacity: 0, scale: 0.95, y: -4 }}
                  className="absolute right-0 top-12 z-30 w-48 rounded-2xl border p-1.5 shadow-xl"
                  style={{ backgroundColor: '#1B222E', borderColor: 'var(--border-subtle)' }}
                >
                  <button
                    type="button"
                    onClick={() => {
                      setMenuOpen(false);
                      onEditAccount?.(account);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-white/10 flex items-center gap-2"
                  >
                    <EditIcon size={14} />
                    <span>Edit Desain & Saldo</span>
                  </button>
                  {onOpenImport && (
                    <button
                      type="button"
                      onClick={() => {
                        setMenuOpen(false);
                        onClose?.();
                        onOpenImport();
                      }}
                      className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-white/10"
                    >
                      Impor Mutasi Rekening
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={() => {
                      setShowAllMonths((v) => !v);
                      setMenuOpen(false);
                    }}
                    className="w-full text-left px-3 py-2 rounded-xl text-xs font-semibold hover:bg-white/10"
                  >
                    {showAllMonths ? 'Filter Bulan Terpilih' : 'Tampilkan Semua Bulan'}
                  </button>
                </motion.div>
              )}
            </AnimatePresence>
          </div>
        </div>

        {/* Optional Inline Search Input */}
        <AnimatePresence>
          {showSearch && (
            <motion.div
              initial={{ height: 0, opacity: 0 }}
              animate={{ height: 'auto', opacity: 1 }}
              exit={{ height: 0, opacity: 0 }}
              className="overflow-hidden px-4 pb-2 shrink-0"
            >
              <input
                type="text"
                autoFocus
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Cari catatan, kategori, atau nominal..."
                className="w-full px-3.5 py-2 rounded-xl border text-xs bg-[#1B222E] text-white placeholder:text-slate-400 focus:outline-none focus:ring-2 focus:ring-blue-500"
                style={{ borderColor: 'var(--border-subtle)' }}
              />
            </motion.div>
          )}
        </AnimatePresence>

        {/* Scrollable Sheet Body: Single Column on Mobile/Tablet -> Side-by-Side Split on PC */}
        <div className="flex-1 overflow-y-auto px-4 sm:px-6 pb-24 pt-2">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-4 lg:gap-6 items-start">
            <div className="lg:col-span-5 lg:sticky lg:top-0 space-y-4">
              {/* Full Physical Card Preview */}
              <div className="px-0.5">
                <BankCardVisual
                  account={account}
                  variant="full"
                  showBalanceBadge={false}
                  hideBalances={hideBalances}
                  className="shadow-xl"
                />
              </div>

              {/* Wallet Monthly Balance Summary Card */}
              <div
                className="rounded-[22px] p-4 border space-y-3"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex items-start justify-between gap-3">
                  <div className="min-w-0">
                    <p className="text-xs font-medium truncate" style={{ color: 'var(--text-secondary)' }}>
                      Saldo {account.name}
                    </p>
                    <p
                      className="font-display font-bold text-[clamp(1.5rem,4vw,1.875rem)] tracking-tight tabular-nums mt-0.5 truncate"
                      style={{ color: 'var(--text-primary)' }}
                    >
                      {hideBalances ? 'Rp ••••••' : `Rp ${formatPlainAmount(account.balance || 0)}`}
                    </p>
                  </div>
                  <button
                    type="button"
                    onClick={() => onEditAccount?.(account)}
                    aria-label={`Edit dompet ${account.name}`}
                    className="w-10 h-10 rounded-full border flex items-center justify-center hover:bg-white/10 transition-colors shrink-0"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                  >
                    <EditIcon size={15} />
                  </button>
                </div>

                {/* Balance Ratio Bar */}
                <div
                  className="w-full h-2 rounded-full overflow-hidden"
                  style={{ backgroundColor: 'var(--gauge-track)' }}
                  aria-label={`Sisa rasio dana bulan ini ${progressRemaining}%`}
                >
                  <div
                    className="h-full rounded-full transition-all duration-300"
                    style={{
                      width: `${progressRemaining}%`,
                      backgroundColor: stats.usedPercent > 85 ? 'var(--danger)' : '#E2E8F0'
                    }}
                  />
                </div>

                <div className="space-y-1.5 pt-1 text-xs">
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--text-secondary)' }}>Awal bulan</span>
                    <span className="font-semibold tabular-nums" style={{ color: 'var(--text-primary)' }}>
                      {hideBalances ? '••••••' : formatPlainAmount(stats.startOfMonth)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--text-secondary)' }}>Uang masuk</span>
                    <span className="font-semibold tabular-nums" style={{ color: stats.moneyIn > 0 ? 'var(--income)' : 'var(--text-primary)' }}>
                      {hideBalances ? '••••••' : formatPlainAmount(stats.moneyIn)}
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2">
                    <span style={{ color: 'var(--text-secondary)' }}>Terpakai bulan ini</span>
                    <span className="font-semibold tabular-nums" style={{ color: stats.used > 0 ? 'var(--danger-ink)' : 'var(--text-primary)' }}>
                      {hideBalances ? '••••••' : formatPlainAmount(stats.used)}
                    </span>
                  </div>
                </div>
              </div>
            </div>

            <div className="lg:col-span-7 space-y-4 min-w-0">
              {/* Grouped Transactions List */}
              {groupedByDate.length === 0 ? (
                <div
                  className="rounded-2xl p-6 border text-center"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    Belum ada transaksi{showAllMonths ? '' : ` di ${formatMonthLabel(selectedMonth)}`}
                  </p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Ketuk tombol + di bawah untuk mencatat transaksi di kartu ini.
                  </p>
                </div>
              ) : (
                <div className="space-y-4">
                  {groupedByDate.map((group) => (
                    <div key={group.dateKey} className="space-y-2">
                      <p className="text-xs font-semibold px-1" style={{ color: 'var(--text-secondary)' }}>
                        {group.label}
                      </p>
                      <div
                        className="rounded-[20px] border divide-y overflow-hidden"
                        style={{
                          backgroundColor: 'var(--bg-surface)',
                          borderColor: 'var(--border-subtle)'
                        }}
                      >
                        {group.items.map((tx) => {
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
                              className="flex items-center justify-between gap-3 px-3.5 py-3 hover:bg-white/[0.03] transition-colors"
                              style={{ borderColor: 'var(--border-subtle)' }}
                            >
                              <button
                                type="button"
                                onClick={() => onEditTransaction?.(tx)}
                                className="flex items-center gap-3 min-w-0 flex-1 text-left"
                              >
                                <div
                                  className="w-9 h-9 rounded-xl border flex items-center justify-center shrink-0"
                                  style={{
                                    backgroundColor: tx.type === 'transfer'
                                      ? 'rgba(59,130,246,0.12)'
                                      : isPositive
                                        ? 'var(--income-bg)'
                                        : 'var(--danger-bg)',
                                    borderColor: tx.type === 'transfer'
                                      ? 'rgba(59,130,246,0.28)'
                                      : isPositive
                                        ? 'rgba(16,185,129,0.28)'
                                        : 'rgba(244,63,94,0.28)',
                                    color: tx.type === 'transfer'
                                      ? '#60A5FA'
                                      : isPositive
                                        ? 'var(--income)'
                                        : 'var(--danger-ink)'
                                  }}
                                >
                                  {tx.type === 'transfer' ? (
                                    <TransferIcon size={15} />
                                  ) : isPositive ? (
                                    <ArrowDownIcon size={15} />
                                  ) : (
                                    <ArrowUpIcon size={15} />
                                  )}
                                </div>

                                <div className="min-w-0">
                                  <p className="text-sm font-semibold truncate" style={{ color: 'var(--text-primary)' }}>
                                    {tx.note || tx.category || 'Transaksi'}
                                  </p>
                                  <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                                    {tx.type === 'transfer' && otherAcc
                                      ? (isIncomingTransfer ? `Dari ${otherAcc.name}` : `Ke ${otherAcc.name}`)
                                      : tx.category}
                                  </p>
                                </div>
                              </button>

                              <div className="flex items-center gap-1.5 shrink-0">
                                <span
                                  className="text-sm font-bold tabular-nums"
                                  style={{ color: isPositive ? 'var(--income)' : 'var(--text-primary)' }}
                                >
                                  {hideBalances
                                    ? '••••••'
                                    : formatPlainAmount(
                                        isPositive ? Math.abs(Number(tx.amount || 0)) : -Math.abs(Number(tx.amount || 0)),
                                        { signed: true }
                                      )}
                                </span>
                                {onDeleteTransaction && (
                                  <button
                                    type="button"
                                    onClick={() => onDeleteTransaction(tx.id)}
                                    aria-label="Hapus transaksi"
                                    className="w-8 h-8 rounded-lg flex items-center justify-center text-slate-400 hover:bg-white/10 hover:text-rose-400"
                                  >
                                    <TrashIcon size={13} />
                                  </button>
                                )}
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>
        </div>

        {/* Floating Bottom Drawer Action Bar: -> Transfer | + */}
        <div
          className="pointer-events-none absolute inset-x-0 bottom-0 p-4 sm:px-6 flex items-center justify-end bg-gradient-to-t from-[#121721] via-[#121721]/95 to-transparent"
        >
          <div className="pointer-events-auto flex items-center gap-2.5 w-full lg:w-[calc(58.333%-0.75rem)]">
            <button
              type="button"
              onClick={() => onOpenTransfer?.(account.id)}
              className="flex-1 h-12 rounded-full font-display font-bold text-sm flex items-center justify-center gap-2 shadow-lg transition-transform active:scale-[0.98]"
              style={{ backgroundColor: '#F1F5F9', color: '#0F172A' }}
            >
              <TransferIcon size={17} />
              <span>Transfer</span>
            </button>
            <button
              type="button"
              onClick={() => onOpenAddTx?.(account.id)}
              aria-label={`Catat transaksi di ${account.name}`}
              className="w-12 h-12 rounded-full border flex items-center justify-center shadow-lg transition-transform active:scale-95"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              <PlusIcon size={20} />
            </button>
          </div>
        </div>
      </motion.div>
    </div>
  );
}
