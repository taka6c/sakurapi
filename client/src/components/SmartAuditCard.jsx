import { useMemo, useState } from 'react';
import { motion } from 'framer-motion';
import { analyzeTransactionsAudit, analyzeWalletDiscrepancy } from '../lib/smartAudit.js';
import { formatDateIndo, formatMonthLabel, formatRp } from '../lib/formatters.js';

export default function SmartAuditCard({
  transactions = [],
  accounts = [],
  budgets = [],
  settings = {},
  periodMode = 'month',
  month = '',
  year = '',
  hideBalances = false,
  onDeleteTransaction,
  onCleanupAudit,
  onConvertToTransfer,
  onReconcilePartnerCash,
  onReconcileWalletBalance
}) {
  const [activeTab, setActiveTab] = useState('leaks');
  const [busyId, setBusyId] = useState('');
  const [cleaningAll, setCleaningAll] = useState(false);
  const [reconciling, setReconciling] = useState(false);
  const [selectedWalletId, setSelectedWalletId] = useState('');
  const [actualBalanceInput, setActualBalanceInput] = useState('0');
  const [reconcilingWallet, setReconcilingWallet] = useState(false);

  const audit = useMemo(
    () =>
      analyzeTransactionsAudit({
        transactions,
        accounts,
        budgets,
        settings,
        periodMode,
        month,
        year
      }),
    [transactions, accounts, budgets, settings, periodMode, month, year]
  );

  const periodLabel =
    periodMode === 'all'
      ? 'Semua Waktu'
      : periodMode === 'year'
        ? `Tahun ${year}`
        : formatMonthLabel(month);

  async function handleRemoveDuplicate(txId) {
    if (!onDeleteTransaction) return;
    setBusyId(txId);
    try {
      await onDeleteTransaction(txId);
    } finally {
      setBusyId('');
    }
  }

  async function handleConvertTransfer(tx, targetAccountId) {
    if (!onConvertToTransfer) return;
    setBusyId(tx.id);
    try {
      await onConvertToTransfer(tx, targetAccountId);
    } finally {
      setBusyId('');
    }
  }

  async function handleBulkCleanup(opts) {
    if (!onCleanupAudit) return;
    setCleaningAll(true);
    try {
      await onCleanupAudit(opts);
    } finally {
      setCleaningAll(false);
    }
  }

  async function handleReconcileClick() {
    if (!onReconcilePartnerCash) return;
    setReconciling(true);
    try {
      await onReconcilePartnerCash();
    } finally {
      setReconciling(false);
    }
  }

  const tabs = [
    {
      id: 'leaks',
      label: `Bocor (${audit.leaks.groups.length})`,
      badgeColor: audit.leaks.groups.length > 0 ? 'var(--warning-ink)' : 'var(--income)'
    },
    {
      id: 'duplicates',
      label: `Double (${audit.duplicates.totalCount})`,
      badgeColor: audit.duplicates.totalCount > 0 ? 'var(--danger-ink)' : 'var(--income)'
    },
    {
      id: 'transfers',
      label: `Transfer Akun (${audit.transfers.suspected.length + audit.transfers.recorded.length})`,
      badgeColor: audit.transfers.suspected.length > 0 ? 'var(--sage-600)' : 'var(--text-secondary)'
    },
    {
      id: 'math',
      label: 'Matematika & Saldo Asli',
      badgeColor: 'var(--sage-600)'
    }
  ];

  const activeMathAccount = useMemo(() => {
    if (selectedWalletId) {
      const found = accounts.find((a) => a.id === selectedWalletId);
      if (found) return found;
    }
    return (
      accounts.find((a) => String(a.owner || '').toLowerCase() === 'taka' && /bca/i.test(a.name || '')) ||
      accounts.find((a) => a.type === 'bank') ||
      accounts[0] ||
      null
    );
  }, [accounts, selectedWalletId]);

  const mathAudit = useMemo(() => {
    if (!activeMathAccount) return null;
    const parsedActual = Number(String(actualBalanceInput || '0').replace(/[^\d-]/g, '')) || 0;
    return analyzeWalletDiscrepancy(activeMathAccount, transactions, parsedActual);
  }, [activeMathAccount, transactions, actualBalanceInput]);

  async function handleApplyActualBalance() {
    if (!onReconcileWalletBalance || !activeMathAccount) return;
    const parsedActual = Number(String(actualBalanceInput || '0').replace(/[^\d-]/g, '')) || 0;
    setReconcilingWallet(true);
    try {
      await onReconcileWalletBalance(activeMathAccount.id, parsedActual);
    } finally {
      setReconcilingWallet(false);
    }
  }

  return (
    <section
      id="section-audit"
      aria-label="Analisa otomatis kebocoran, duplikat, dan transfer akun"
      className="rounded-2xl p-4 sm:p-5 border space-y-4"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
    >
      {/* Header & Summary Counts */}
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h3 className="font-display font-bold text-base sm:text-lg" style={{ color: 'var(--text-primary)' }}>
            Analisa Otomatis: Bocor, Double, &amp; Transfer Akun ({periodLabel})
          </h3>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Memindai {audit.totalScopedCount} transaksi Anda untuk menemukan kebocoran, pencatatan ganda, dan transfer ke dompet lain
          </p>
        </div>

        {/* 3 Compact Summary Pills + Bulk Cleanup Button */}
        <div className="flex flex-wrap items-center gap-1.5">
          {onReconcilePartnerCash && (
            <button
              type="button"
              disabled={reconciling}
              onClick={handleReconcileClick}
              className="min-h-9 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors disabled:opacity-60"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              {reconciling ? 'Menyesuaikan...' : 'Rapikan Transfer & Nolkan Cash/GoPay/DANA'}
            </button>
          )}
          {(audit.duplicates.totalCount > 0 || audit.transfers.suspected.length > 0) && onCleanupAudit && (
            <button
              type="button"
              disabled={cleaningAll}
              onClick={() => handleBulkCleanup({ removeDuplicates: true, convertTransfers: true })}
              className="min-h-9 px-3 py-1.5 rounded-xl text-xs font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {cleaningAll ? 'Merapikan...' : 'Rapikan Semua (Hapus Double + Ubah Transfer)'}
            </button>
          )}
          {tabs.map((tab) => {
            const active = activeTab === tab.id;
            return (
              <button
                key={tab.id}
                type="button"
                onClick={() => setActiveTab(tab.id)}
                className="relative min-h-9 px-3 py-1.5 rounded-xl text-xs font-bold border transition-colors"
                style={{
                  backgroundColor: active ? 'var(--sage-soft)' : 'var(--bg-subtle)',
                  borderColor: active ? 'var(--sage-btn)' : 'var(--border-subtle)',
                  color: active ? 'var(--text-primary)' : 'var(--text-secondary)'
                }}
              >
                {active && (
                  <motion.span
                    layoutId="audit-tab-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-xl border"
                    style={{ borderColor: 'var(--sage-600)' }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10">{tab.label}</span>
              </button>
            );
          })}
        </div>
      </div>

      {/* TAB 1: PENGELUARAN BOCOR */}
      {activeTab === 'leaks' && (
        <div className="space-y-3">
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5">
            <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>TOTAL INDIKASI BOCOR</p>
              <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-0.5" style={{ color: 'var(--warning-ink)' }}>
                {formatRp(audit.leaks.totalLeakAmount, { masked: hideBalances })}
              </p>
            </div>
            <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>PORSI DARI PENGELUARAN</p>
              <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
                {audit.leaks.leakPercent}%
              </p>
            </div>
            <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>KATEGORI OVER-BUDGET</p>
              <p className="font-display font-bold text-base sm:text-lg tabular-nums mt-0.5" style={{ color: audit.leaks.overBudget.length > 0 ? 'var(--danger-ink)' : 'var(--income)' }}>
                {audit.leaks.overBudget.length} kategori
              </p>
            </div>
          </div>

          {audit.leaks.anomalies?.length > 0 && (
            <div className="space-y-1.5">
              <p className="text-xs font-bold" style={{ color: 'var(--warning-ink)' }}>
                Anomali Pengeluaran Statistik (Z-Score &ge; 2.0 | Rata-rata {formatRp(audit.leaks.meanExpense, { masked: hideBalances })})
              </p>
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                {audit.leaks.anomalies.map(({ tx, zScore }) => (
                  <div
                    key={tx.id}
                    className="rounded-xl px-3 py-2 border text-xs flex items-center justify-between gap-2"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {tx.note || tx.category}
                      </p>
                      <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateIndo(tx.occurred_date)} | z = {zScore}
                      </p>
                    </div>
                    <span className="font-display font-bold tabular-nums shrink-0" style={{ color: 'var(--danger-ink)' }}>
                      {formatRp(tx.amount, { masked: hideBalances })}
                    </span>
                  </div>
                ))}
              </div>
            </div>
          )}

          {audit.leaks.groups.length === 0 && audit.leaks.overBudget.length === 0 && !(audit.leaks.anomalies?.length > 0) ? (
            <div className="rounded-xl p-4 text-center border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-xs font-bold" style={{ color: 'var(--income)' }}>
                Tidak ditemukan kebocoran pengeluaran kecil yang berulang pada {periodLabel}.
              </p>
            </div>
          ) : (
            <div className="space-y-2">
              {audit.leaks.overBudget.map((ob) => (
                <div
                  key={`ob-${ob.category}`}
                  className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2"
                  style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)' }}
                >
                  <div>
                    <p className="text-xs font-bold" style={{ color: 'var(--danger-ink)' }}>
                      Melebihi Anggaran: {ob.category}
                    </p>
                    <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                      Terpakai {formatRp(ob.spent, { masked: hideBalances })} dari batas {formatRp(ob.limit, { masked: hideBalances })}
                    </p>
                  </div>
                  <span className="font-display font-bold text-xs tabular-nums" style={{ color: 'var(--danger-ink)' }}>
                    +{formatRp(ob.excess, { masked: hideBalances })}
                  </span>
                </div>
              ))}

              {audit.leaks.groups.map((g) => (
                <div
                  key={g.category}
                  className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="min-w-0">
                    <div className="flex items-center gap-2">
                      <span className="text-xs sm:text-sm font-bold" style={{ color: 'var(--text-primary)' }}>
                        {g.category}
                      </span>
                      <span
                        className="px-2 py-0.5 rounded-md text-[10px] font-bold"
                        style={{ backgroundColor: 'var(--warning-bg)', color: 'var(--warning-ink)' }}
                      >
                        {g.percentOfExpense}% total keluar
                      </span>
                    </div>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {g.reason} | Contoh: {g.items.slice(0, 3).map((i) => i.note || i.category).join(', ')}
                    </p>
                  </div>

                  <span className="font-display font-bold text-sm tabular-nums shrink-0" style={{ color: 'var(--warning-ink)' }}>
                    {formatRp(g.total, { masked: hideBalances })}
                  </span>
                </div>
              ))}
            </div>
          )}
        </div>
      )}

      {/* TAB 2: TERINDIKASI DOUBLE & BOLAK-BALIK */}
      {activeTab === 'duplicates' && (
        <div className="space-y-2.5">
          {audit.duplicates.totalCount > 0 && onCleanupAudit && (
            <div className="flex justify-end">
              <button
                type="button"
                disabled={cleaningAll}
                onClick={() => handleBulkCleanup({ removeDuplicates: true, convertTransfers: false })}
                className="min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white disabled:opacity-60"
                style={{ backgroundColor: 'var(--danger)' }}
              >
                {cleaningAll ? 'Menghapus...' : `Hapus Semua Duplikat & Bolak-Balik (${audit.duplicates.totalCount})`}
              </button>
            </div>
          )}
          {audit.duplicates.totalCount === 0 ? (
            <div className="rounded-xl p-4 text-center border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-xs font-bold" style={{ color: 'var(--income)' }}>
                Aman! Tidak ditemukan transaksi ganda atau double-hitung pada {periodLabel}.
              </p>
            </div>
          ) : (
            <>
              {audit.duplicates.exactList.map((item) => (
                <div
                  key={item.id}
                  className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2.5"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--danger)' }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold" style={{ backgroundColor: 'var(--danger-bg)', color: 'var(--danger-ink)' }}>
                        Kemungkinan Double
                      </span>
                      <span className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {item.duplicate.note || item.duplicate.category}
                      </span>
                    </div>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      {item.reason} | {item.duplicate.account_name}
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-display font-bold text-xs sm:text-sm tabular-nums" style={{ color: 'var(--danger-ink)' }}>
                      {formatRp(item.duplicate.amount, { masked: hideBalances })}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === item.duplicate.id}
                      onClick={() => handleRemoveDuplicate(item.duplicate.id)}
                      className="min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white disabled:opacity-60"
                      style={{ backgroundColor: 'var(--danger)' }}
                    >
                      {busyId === item.duplicate.id ? 'Menghapus...' : 'Hapus Duplikat'}
                    </button>
                  </div>
                </div>
              ))}

              {(audit.duplicates.reversalList || []).map((rev) => (
                <div
                  key={rev.id}
                  className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2.5"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--warning)' }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold" style={{ backgroundColor: 'var(--warning-bg)', color: 'var(--warning-ink)' }}>
                        Bolak-Balik / Hold &amp; Refund
                      </span>
                      <span className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {rev.expenseTx.note || rev.expenseTx.category}
                      </span>
                    </div>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      Tanggal {formatDateIndo(rev.date)} | Keluar &amp; masuk nominal sama di {rev.expenseTx.account_name} (saldo impas)
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-display font-bold text-xs tabular-nums" style={{ color: 'var(--warning-ink)' }}>
                      {formatRp(rev.amount, { masked: hideBalances })}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === rev.expenseTx.id}
                      onClick={async () => {
                        setBusyId(rev.expenseTx.id);
                        try {
                          if (onDeleteTransaction) {
                            await onDeleteTransaction(rev.expenseTx.id);
                            await onDeleteTransaction(rev.incomeTx.id);
                          }
                        } finally {
                          setBusyId('');
                        }
                      }}
                      className="min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white"
                      style={{ backgroundColor: 'var(--danger)' }}
                    >
                      Hapus Pasangan
                    </button>
                  </div>
                </div>
              ))}

              {audit.duplicates.crossWalletList.map((pair) => (
                <div
                  key={pair.id}
                  className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2.5"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--warning)' }}
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="px-2 py-0.5 rounded text-[10px] font-bold" style={{ backgroundColor: 'var(--warning-bg)', color: 'var(--warning-ink)' }}>
                        Double Masuk &amp; Keluar
                      </span>
                      <span className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                        {pair.expenseTx.account_name} &harr; {pair.incomeTx.account_name}
                      </span>
                    </div>
                    <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                      Tanggal {formatDateIndo(pair.date)} tercatat keluar &amp; masuk nominal sama. Ubah menjadi Transfer agar tidak double.
                    </p>
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <span className="font-display font-bold text-xs tabular-nums" style={{ color: 'var(--warning-ink)' }}>
                      {formatRp(pair.amount, { masked: hideBalances })}
                    </span>
                    <button
                      type="button"
                      disabled={busyId === pair.expenseTx.id}
                      onClick={async () => {
                        setBusyId(pair.expenseTx.id);
                        try {
                          if (onConvertToTransfer) await onConvertToTransfer(pair.expenseTx, pair.incomeTx.account_id);
                          if (onDeleteTransaction) await onDeleteTransaction(pair.incomeTx.id);
                        } finally {
                          setBusyId('');
                        }
                      }}
                      className="min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white"
                      style={{ backgroundColor: 'var(--sage-btn)' }}
                    >
                      Gabung Jadi Transfer
                    </button>
                  </div>
                </div>
              ))}
            </>
          )}
        </div>
      )}

      {/* TAB 3: TRANSFER KE AKUN LAIN */}
      {activeTab === 'transfers' && (
        <div className="space-y-3">
          {audit.transfers.suspected.length > 0 && (
            <div className="space-y-2">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs">
                <span className="font-bold" style={{ color: 'var(--sage-600)' }}>
                  Terdeteksi {audit.transfers.suspected.length} Pengeluaran yang Sebenarnya Transfer ke Akun Lain ({formatRp(audit.transfers.totalSuspectedAmount, { masked: hideBalances })})
                </span>
                {onCleanupAudit && (
                  <button
                    type="button"
                    disabled={cleaningAll}
                    onClick={() => handleBulkCleanup({ removeDuplicates: false, convertTransfers: true })}
                    className="min-h-8 px-3 py-1 rounded-lg text-[11px] font-bold text-white disabled:opacity-60"
                    style={{ backgroundColor: 'var(--sage-btn)' }}
                  >
                    {cleaningAll ? 'Mengubah...' : `Ubah Semua Jadi Transfer (${audit.transfers.suspected.length})`}
                  </button>
                )}
              </div>

              <div className="space-y-2 max-h-64 overflow-y-auto pr-0.5">
                {audit.transfers.suspected.map(({ tx, suggestedTarget, reason }) => (
                  <div
                    key={tx.id}
                    className="rounded-xl p-3 border flex flex-wrap items-center justify-between gap-2.5"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--sage-600)' }}
                  >
                    <div className="min-w-0 flex-1">
                      <p className="text-xs font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {tx.note || tx.category}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateIndo(tx.occurred_date)} | {tx.account_name} &rarr; Saran: <strong>{suggestedTarget.name}</strong> ({reason})
                      </p>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <span className="font-display font-bold text-xs tabular-nums" style={{ color: 'var(--text-primary)' }}>
                        {formatRp(tx.amount, { masked: hideBalances })}
                      </span>
                      <button
                        type="button"
                        disabled={busyId === tx.id}
                        onClick={() => handleConvertTransfer(tx, suggestedTarget.id)}
                        className="min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-bold text-white disabled:opacity-60"
                        style={{ backgroundColor: 'var(--sage-btn)' }}
                      >
                        {busyId === tx.id ? 'Mengubah...' : 'Ubah Jadi Transfer'}
                      </button>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          <div className="space-y-2">
            <p className="text-xs font-bold" style={{ color: 'var(--text-secondary)' }}>
              Transfer Antar Akun Resmi Tercatat ({audit.transfers.recorded.length}x, Total {formatRp(audit.transfers.totalRecordedAmount, { masked: hideBalances })})
            </p>
            {audit.transfers.recorded.length === 0 ? (
              <p className="text-xs py-2" style={{ color: 'var(--text-secondary)' }}>
                Belum ada transaksi bertipe Transfer pada {periodLabel}.
              </p>
            ) : (
              <ul className="space-y-1.5 max-h-52 overflow-y-auto pr-0.5">
                {audit.transfers.recorded.map((tx) => (
                  <li
                    key={tx.id}
                    className="rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-xs"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="min-w-0">
                      <p className="font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {tx.account_name} &rarr; {tx.to_account_name || 'Akun Lain'}
                      </p>
                      <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                        {formatDateIndo(tx.occurred_date)} {tx.note ? `| ${tx.note}` : ''}
                      </p>
                    </div>
                    <span className="font-display font-bold tabular-nums shrink-0" style={{ color: 'var(--sage-600)' }}>
                      {formatRp(tx.amount, { masked: hideBalances })}
                    </span>
                  </li>
                ))}
              </ul>
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ANALISA MATEMATIKA & REKONSILIASI SALDO ASLI */}
      {activeTab === 'math' && (
        <div className="space-y-3">
          {accounts.length === 0 ? (
            <p className="text-xs py-2" style={{ color: 'var(--text-secondary)' }}>
              Belum ada dompet yang tersedia untuk dihitung.
            </p>
          ) : (
            <>
              <div className="grid grid-cols-1 sm:grid-cols-3 gap-2.5 items-end">
                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Pilih Dompet
                  </label>
                  <select
                    value={activeMathAccount?.id || ''}
                    onChange={(e) => setSelectedWalletId(e.target.value)}
                    className="w-full min-h-10 rounded-xl border px-3 text-xs font-semibold"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    {accounts.map((a) => (
                      <option key={a.id} value={a.id}>
                        {a.name} ({a.owner || 'Taka'}) - {formatRp(a.balance || 0, { masked: hideBalances })}
                      </option>
                    ))}
                  </select>
                </div>

                <div>
                  <label className="block text-[11px] font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                    Saldo Asli di Rekening Sekarang (Rp)
                  </label>
                  <input
                    type="number"
                    min="0"
                    value={actualBalanceInput}
                    onChange={(e) => setActualBalanceInput(e.target.value)}
                    className="w-full min-h-10 rounded-xl border px-3 text-xs font-bold tabular-nums"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  />
                </div>

                {onReconcileWalletBalance && activeMathAccount && (
                  <button
                    type="button"
                    disabled={reconcilingWallet || (mathAudit?.discrepancyGap || 0) === 0}
                    onClick={handleApplyActualBalance}
                    className="min-h-10 px-3 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-50"
                    style={{ backgroundColor: 'var(--sage-btn)' }}
                  >
                    {reconcilingWallet
                      ? 'Menyesuaikan...'
                      : (mathAudit?.discrepancyGap || 0) === 0
                        ? 'Saldo Sudah Cocok'
                        : 'Catat Selisih ke Pengeluaran Lainnya'}
                  </button>
                )}
              </div>

              {mathAudit && (
                <>
                  <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                    <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
                      <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>TOTAL MASUK</p>
                      <p className="font-display font-bold text-sm sm:text-base tabular-nums mt-0.5" style={{ color: 'var(--income)' }}>
                        +{formatRp(mathAudit.totalInflow, { masked: hideBalances })}
                      </p>
                      <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        Income + Transfer Masuk
                      </p>
                    </div>
                    <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
                      <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>TOTAL KELUAR TERCATAT</p>
                      <p className="font-display font-bold text-sm sm:text-base tabular-nums mt-0.5" style={{ color: 'var(--danger-ink)' }}>
                        -{formatRp(mathAudit.totalOutflow, { masked: hideBalances })}
                      </p>
                      <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        Belanja + Transfer Keluar
                      </p>
                    </div>
                    <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
                      <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>ARUS BERSIH HITUNGAN</p>
                      <p className="font-display font-bold text-sm sm:text-base tabular-nums mt-0.5" style={{ color: 'var(--text-primary)' }}>
                        {formatRp(mathAudit.computedNetFlow, { masked: hideBalances })}
                      </p>
                      <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        Offset awal: {formatRp(mathAudit.initialOffset, { masked: hideBalances })}
                      </p>
                    </div>
                    <div className="rounded-xl p-3 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
                      <p className="text-[11px] font-semibold" style={{ color: 'var(--text-secondary)' }}>SELISIH TAK TERCATAT</p>
                      <p
                        className="font-display font-bold text-sm sm:text-base tabular-nums mt-0.5"
                        style={{ color: mathAudit.discrepancyGap > 0 ? 'var(--warning-ink)' : 'var(--income)' }}
                      >
                        {formatRp(mathAudit.discrepancyGap, { masked: hideBalances })}
                      </p>
                      <p className="text-[10px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        Saldo App vs Saldo Asli
                      </p>
                    </div>
                  </div>

                  {mathAudit.suspectMonths.length > 0 && (
                    <div className="space-y-1.5">
                      <p className="text-xs font-bold" style={{ color: 'var(--warning-ink)' }}>
                        Indikasi Bulan dengan Mutasi Pengeluaran Tidak Lengkap ({mathAudit.suspectMonths.length} bulan)
                      </p>
                      <div className="grid grid-cols-1 sm:grid-cols-2 gap-2">
                        {mathAudit.suspectMonths.map((m) => (
                          <div
                            key={m.month}
                            className="rounded-xl px-3 py-2 border text-xs flex items-center justify-between gap-2"
                            style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--text-primary)' }}
                          >
                            <div>
                              <p className="font-bold">{formatMonthLabel(m.month)}</p>
                              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                                Masuk {formatRp(m.inflow, { masked: hideBalances })} | Keluar {formatRp(m.outflow, { masked: hideBalances })} ({m.expenseCount}x keluar)
                              </p>
                            </div>
                            <span className="font-display font-bold tabular-nums text-xs" style={{ color: 'var(--warning-ink)' }}>
                              +{formatRp(m.net, { masked: hideBalances })}
                            </span>
                          </div>
                        ))}
                      </div>
                    </div>
                  )}
                </>
              )}
            </>
          )}
        </div>
      )}
    </section>
  );
}
