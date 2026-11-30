import { useMemo, useState } from 'react';
import WalletPocket from '../components/WalletPocket.jsx';
import DailyBudgetGuard from '../components/DailyBudgetGuard.jsx';
import { EmptyState } from '../components/StateViews.jsx';
import { CategoryBadgeGlyph, ChevronRightIcon } from '../components/Icons.jsx';
import { formatDateIndo, formatRp, formatTimeShort } from '../lib/formatters.js';

function formatTxAccountBadge(name, owner) {
  if (!name) return '';
  if (!owner) return name;
  return name.toLowerCase().includes(owner.toLowerCase()) ? name : `${name} (${owner})`;
}

export default function WalletPage({
  accounts,
  accountSummary,
  transactions,
  dailyBudget,
  settings,
  hideBalances,
  onToggleHide,
  onAddAccount,
  onEditAccount,
  onSetupCoupleWallets,
  onOpenQuickLog,
  onOpenImport,
  onEditTransaction,
  onNavigate,
  onTestAlarm,
  onMuteToday,
  onUnmute,
  onLoadDemo
}) {
  const [activeOwner, setActiveOwner] = useState('all');

  const filteredRecentTx = useMemo(() => {
    if (activeOwner === 'all') return transactions.slice(0, 8);
    const ownerLower = activeOwner.toLowerCase();
    return transactions
      .filter(
        (tx) =>
          (tx.account_owner || '').toLowerCase() === ownerLower ||
          (tx.to_account_owner || '').toLowerCase() === ownerLower
      )
      .slice(0, 8);
  }, [transactions, activeOwner]);

  return (
    <div className="space-y-5">
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5 items-start">
        <div className="xl:col-span-7 space-y-5">
          <WalletPocket
            accounts={accounts}
            summary={accountSummary}
            settings={settings}
            activeOwner={activeOwner}
            onChangeOwner={setActiveOwner}
            hideBalances={hideBalances}
            onToggleHide={onToggleHide}
            onAddAccount={onAddAccount}
            onEditAccount={onEditAccount}
            onSetupCoupleWallets={onSetupCoupleWallets}
          />

          <DailyBudgetGuard
            dailyBudget={dailyBudget}
            hideBalances={hideBalances}
            onTestAlarm={onTestAlarm}
            onMuteToday={onMuteToday}
            onUnmute={onUnmute}
            onConfigureLimit={() => onNavigate('settings')}
          />
        </div>

        <div className="xl:col-span-5 space-y-5">
          {accounts.length === 0 ? (
            <EmptyState
              title="Buat Dompet Atas Nama Anda & Pasangan"
              description="Klik tombol di bawah untuk langsung membuat paket dompet Taka & Salsa (BCA, SeaBank, GoPay, DANA, dan Cash Tunai untuk masing-masing orang), atau tambahkan satu per satu."
              actionLabel="Buat Paket Dompet Taka & Salsa"
              onAction={onSetupCoupleWallets}
              secondaryLabel="Tambah Satu per Satu"
              onSecondary={() => onAddAccount('Taka')}
            />
          ) : (
            <section
              aria-label="Transaksi terbaru"
              className="rounded-3xl p-5 border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)'
              }}
            >
              <div className="flex items-center justify-between gap-2 mb-4">
                <div>
                  <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                    {activeOwner === 'all' ? 'Transaksi Terbaru' : `Transaksi ${activeOwner}`}
                  </h2>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {activeOwner === 'all'
                      ? 'Catatan keluar, masuk, dan transfer pasangan'
                      : `Riwayat rekening & cash atas nama ${activeOwner}`}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={onOpenImport}
                    className="min-h-11 px-3 rounded-xl text-xs font-bold border"
                    style={{
                      backgroundColor: 'var(--sage-soft)',
                      borderColor: 'var(--sage-600)',
                      color: 'var(--text-primary)'
                    }}
                  >
                    Impor Mutasi
                  </button>
                  <button
                    type="button"
                    onClick={() => onNavigate('transactions')}
                    aria-label="Lihat semua riwayat transaksi"
                    className="min-w-11 min-h-11 px-3 rounded-xl flex items-center gap-1 text-xs font-semibold border"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)'
                    }}
                  >
                    <span>Semua</span>
                    <ChevronRightIcon size={14} />
                  </button>
                </div>
              </div>

              {filteredRecentTx.length === 0 ? (
                <div className="rounded-2xl p-5 text-center border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
                  <p className="text-sm font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {activeOwner === 'all' ? 'Belum ada transaksi dicatat' : `Belum ada transaksi pada dompet ${activeOwner}`}
                  </p>
                  <p className="text-xs mt-1" style={{ color: 'var(--text-secondary)' }}>
                    Catat pengeluaran, pemasukan, atau transfer antar dompet sekarang.
                  </p>
                  <button
                    type="button"
                    onClick={() => onOpenQuickLog('expense')}
                    className="mt-3 min-h-11 px-4 py-2 rounded-xl text-xs font-bold text-white"
                    style={{ backgroundColor: 'var(--sage-btn)' }}
                  >
                    Catat Transaksi
                  </button>
                </div>
              ) : (
                <ul className="divide-y" style={{ borderColor: 'var(--border-subtle)' }}>
                  {filteredRecentTx.map((tx) => {
                    const isIncome = tx.type === 'income';
                    const isTransfer = tx.type === 'transfer';
                    const amountColor = isIncome
                      ? 'var(--income)'
                      : isTransfer
                        ? 'var(--text-primary)'
                        : 'var(--danger-ink)';

                    const srcLabel = formatTxAccountBadge(tx.account_name, tx.account_owner);
                    const dstLabel = tx.to_account_name ? formatTxAccountBadge(tx.to_account_name, tx.to_account_owner) : '';

                    return (
                      <li key={tx.id} className="py-2.5 first:pt-0 last:pb-0">
                        <button
                          type="button"
                          onClick={() => onEditTransaction(tx)}
                          className="w-full min-h-12 flex items-center justify-between gap-3 text-left rounded-xl px-1.5 py-1 hover:opacity-85 transition-opacity"
                        >
                          <div className="flex items-center gap-3 min-w-0">
                            <span
                              className="w-10 h-10 rounded-full flex items-center justify-center shrink-0"
                              style={{
                                backgroundColor: isIncome ? 'var(--income-bg)' : 'var(--bg-subtle)',
                                color: isIncome ? 'var(--income)' : 'var(--sage-600)'
                              }}
                            >
                              <CategoryBadgeGlyph category={tx.category} type={tx.type} />
                            </span>
                            <div className="min-w-0">
                              <p className="text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                                {tx.category}
                              </p>
                              <p className="text-xs truncate" style={{ color: 'var(--text-secondary)' }}>
                                {srcLabel}
                                {dstLabel ? ` -> ${dstLabel}` : ''}
                                {tx.note ? ` | ${tx.note}` : ''}
                              </p>
                              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                                {formatDateIndo(tx.occurred_date)} {formatTimeShort(tx.occurred_at)}
                              </p>
                            </div>
                          </div>

                          <div className="text-right shrink-0">
                            <p className="font-display font-bold text-sm tabular-nums" style={{ color: amountColor }}>
                              {isIncome ? '+' : isTransfer ? '' : '-'}
                              {formatRp(tx.amount, { masked: hideBalances })}
                            </p>
                            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                              {tx.sync_status === 'synced' ? 'Sheets OK' : tx.sync_status === 'error' ? 'Sync gagal' : 'Lokal'}
                            </p>
                          </div>
                        </button>
                      </li>
                    );
                  })}
                </ul>
              )}
            </section>
          )}
        </div>
      </div>
    </div>
  );
}
