import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  SettingsIcon,
  PlusIcon,
  BellAlarmIcon,
  SyncIcon,
  WalletIcon,
  LockIcon,
  LedgerIcon,
  BudgetIcon,
  InsightsIcon,
  ChevronLeftIcon
} from './Icons.jsx';

function BentoGridIcon({ size = 20 }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="currentColor" aria-hidden="true">
      <rect x="4" y="4" width="6.8" height="6.8" rx="1.8" />
      <rect x="13.2" y="4" width="6.8" height="6.8" rx="1.8" />
      <rect x="4" y="13.2" width="6.8" height="6.8" rx="1.8" />
      <rect x="13.2" y="13.2" width="6.8" height="6.8" rx="1.8" />
    </svg>
  );
}

const VIEW_LABELS = {
  transactions: 'Riwayat Transaksi',
  bills: 'Tenggat Tagihan & Cicilan',
  planning: 'Anggaran & Target Tabungan',
  analytics: 'Analisa & Audit Matematika'
};

export default function AppShell({
  activeTab,
  activeView = 'overview',
  onSelectTab,
  onSelectView,
  onOpenQuickLog,
  onOpenImport,
  onAddAccount,
  onSetupCoupleWallets,
  dailyBudget,
  settings,
  transactionsCount = 0,
  unpaidBillsCount = 0,
  onClearDemo,
  onSyncNow,
  onLockNow,
  syncing,
  isOnline = true,
  hasPendingSync = false,
  children
}) {
  const [bentoOpen, setBentoOpen] = useState(false);

  const sheetsActive = settings?.sheets_mode && settings.sheets_mode !== 'none';
  const dailyPercent = dailyBudget?.percent || 0;
  const isOverviewHome = activeTab !== 'settings' && activeView === 'overview';
  const inSubMenu = !isOverviewHome;

  useEffect(() => {
    if (!bentoOpen) return;
    const onKey = (e) => {
      if (e.key === 'Escape') setBentoOpen(false);
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [bentoOpen]);

  function navigateToHome() {
    setBentoOpen(false);
    onSelectTab?.('wallet');
    onSelectView?.('overview');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navigateToSubView(viewId) {
    setBentoOpen(false);
    onSelectTab?.('wallet');
    onSelectView?.(viewId);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  function navigateToSettings() {
    setBentoOpen(false);
    onSelectTab?.('settings');
    window.scrollTo({ top: 0, behavior: 'smooth' });
  }

  return (
    <div className="min-h-dvh flex flex-col bg-topo-dark">
      {/* Compact Contextual Header ONLY on Sub-Views / Settings */}
      {!isOverviewHome && (
        <header
          className="sticky top-0 z-30 border-b backdrop-blur-md"
          style={{
            backgroundColor: 'rgba(13, 17, 23, 0.9)',
            borderColor: 'var(--border-subtle)'
          }}
        >
          <div className="max-w-6xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
            <div className="flex items-center gap-2.5 min-w-0">
              <button
                type="button"
                onClick={navigateToHome}
                aria-label="Kembali ke beranda kartu"
                className="w-9 h-9 rounded-full border flex items-center justify-center hover:bg-white/10 transition-colors shrink-0"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              >
                <ChevronLeftIcon size={17} />
              </button>
              <div className="min-w-0">
                <p className="font-display font-bold text-sm sm:text-base truncate" style={{ color: 'var(--text-primary)' }}>
                  {activeTab === 'settings' ? 'Pengaturan & Sinkronisasi' : (VIEW_LABELS[activeView] || 'RUMY WALLET')}
                </p>
                <p className="text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                  {settings?.profile_name || 'Taka & Salsa'}
                </p>
              </div>
            </div>

            <div className="flex items-center gap-2 shrink-0">
              <button
                type="button"
                onClick={sheetsActive ? onSyncNow : navigateToSettings}
                disabled={syncing}
                aria-label={sheetsActive ? 'Sinkronkan Google Sheets' : 'Atur Google Sheets'}
                className="h-9 px-3 rounded-full border flex items-center gap-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: !isOnline ? 'var(--warning-bg)' : 'var(--bg-surface)',
                  borderColor: !isOnline ? 'var(--warning)' : 'var(--border-subtle)',
                  color: !isOnline
                    ? 'var(--warning-ink)'
                    : hasPendingSync
                      ? '#FBBF24'
                      : sheetsActive
                        ? 'var(--income)'
                        : 'var(--text-secondary)'
                }}
              >
                <SyncIcon size={14} className={syncing ? 'animate-spin' : ''} />
                <span className="hidden sm:inline">
                  {!isOnline ? 'Offline' : hasPendingSync ? 'Antre Sync' : sheetsActive ? 'Sheets' : 'Lokal'}
                </span>
              </button>

              {onLockNow && (
                <button
                  type="button"
                  onClick={onLockNow}
                  aria-label="Kunci aplikasi"
                  className="w-9 h-9 rounded-full border flex items-center justify-center hover:bg-white/10"
                  style={{
                    backgroundColor: 'var(--bg-surface)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-secondary)'
                  }}
                >
                  <LockIcon size={14} />
                </button>
              )}
            </div>
          </div>
        </header>
      )}

      {/* Main Content */}
      <main
        className={`flex-1 w-full mx-auto px-4 sm:px-6 lg:px-8 pb-28 ${
          isOverviewHome
            ? 'max-w-md sm:max-w-xl md:max-w-4xl lg:max-w-6xl xl:max-w-7xl pt-4 sm:pt-6'
            : 'max-w-6xl xl:max-w-7xl pt-4 sm:pt-5'
        } space-y-4`}
      >
        {settings?.demo_mode && (
          <div
            role="region"
            aria-label="Informasi data simulasi"
            className="rounded-2xl px-4 py-3 border flex flex-wrap items-center justify-between gap-3"
            style={{
              backgroundColor: 'var(--warning-bg)',
              borderColor: 'var(--warning)',
              color: 'var(--warning-ink)'
            }}
          >
            <p className="text-xs font-medium">
              Mode Data Contoh aktif. Bersihkan sebelum mencatat data asli.
            </p>
            <button
              type="button"
              onClick={onClearDemo}
              className="min-h-8 px-3 py-1 rounded-xl text-xs font-bold text-white shrink-0"
              style={{ backgroundColor: 'var(--warning)' }}
            >
              Bersihkan Data Contoh
            </button>
          </div>
        )}

        {children}
      </main>

      {/* Bottom 3-Button Floating Dock (Reference Worthful Layout) */}
      <nav
        aria-label="Navigasi bawah utama"
        className="fixed bottom-4 left-1/2 -translate-x-1/2 z-30 safe-pb pointer-events-none"
      >
        <div className="pointer-events-auto flex items-center gap-3.5">
          {/* Left: Wallet Stack Home */}
          <button
            type="button"
            onClick={navigateToHome}
            aria-label="Beranda dompet kartu"
            title="Beranda Dompet"
            className="w-12 h-12 rounded-full border flex items-center justify-center shadow-lg transition-transform active:scale-95 glass-dock"
            style={{
              backgroundColor: isOverviewHome && !bentoOpen ? '#F1F5F9' : 'var(--dock-bg)',
              borderColor: 'var(--dock-border)',
              color: isOverviewHome && !bentoOpen ? '#0F172A' : 'var(--text-primary)'
            }}
          >
            <WalletIcon size={20} />
          </button>

          {/* Center: Big + Quick Log Button */}
          <button
            type="button"
            onClick={() => {
              setBentoOpen(false);
              onOpenQuickLog?.('expense');
            }}
            aria-label="Catat transaksi baru atau scan struk"
            title="Catat Transaksi"
            className="w-14 h-14 rounded-full border flex items-center justify-center shadow-xl transition-transform hover:scale-105 active:scale-95"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'rgba(255,255,255,0.16)',
              color: 'var(--text-primary)'
            }}
          >
            <PlusIcon size={24} />
          </button>

          {/* Right: 4-Square Bento Menu Button */}
          <button
            type="button"
            onClick={() => setBentoOpen((v) => !v)}
            aria-label="Buka menu fitur lainnya"
            aria-expanded={bentoOpen}
            title="Menu Fitur"
            className="w-12 h-12 rounded-full border flex items-center justify-center shadow-lg transition-transform active:scale-95 glass-dock"
            style={{
              backgroundColor: bentoOpen || inSubMenu ? '#F1F5F9' : 'var(--dock-bg)',
              borderColor: 'var(--dock-border)',
              color: bentoOpen || inSubMenu ? '#0F172A' : 'var(--text-primary)'
            }}
          >
            <BentoGridIcon size={19} />
          </button>
        </div>
      </nav>

      {/* Bento App Menu Drawer */}
      <AnimatePresence>
        {bentoOpen && (
          <div
            className="fixed inset-0 z-50 flex items-end sm:items-center justify-center bg-black/65 backdrop-blur-sm sm:p-4"
            onClick={() => setBentoOpen(false)}
            role="dialog"
            aria-modal="true"
            aria-label="Menu utama RUMY WALLET"
          >
            <motion.div
              initial={{ y: 36, opacity: 0 }}
              animate={{ y: 0, opacity: 1 }}
              exit={{ y: 36, opacity: 0 }}
              transition={{ type: 'spring', stiffness: 360, damping: 30 }}
              onClick={(e) => e.stopPropagation()}
              className="w-full max-w-md sm:max-w-xl rounded-t-[28px] sm:rounded-[28px] border p-5 sm:p-6 space-y-4 shadow-2xl"
              style={{
                backgroundColor: '#131923',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              <div className="flex items-center justify-between gap-2">
                <div>
                  <p className="font-display font-bold text-base">RUMY WALLET</p>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    {settings?.profile_name || 'Taka & Salsa'} · {!isOnline ? 'Offline' : hasPendingSync ? 'Antre Sync' : sheetsActive ? 'Sinkron Sheets Aktif' : 'Penyimpanan Lokal'}
                  </p>
                </div>
                <div className="flex items-center gap-1.5">
                  {onLockNow && (
                    <button
                      type="button"
                      onClick={() => {
                        setBentoOpen(false);
                        onLockNow();
                      }}
                      className="h-9 px-3 rounded-full border flex items-center gap-1.5 text-xs font-semibold hover:bg-white/10"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                    >
                      <LockIcon size={13} />
                      <span>Kunci</span>
                    </button>
                  )}
                </div>
              </div>

              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
                {[
                  {
                    id: 'transactions',
                    title: 'Transaksi',
                    subtitle: `${transactionsCount} catatan`,
                    Icon: LedgerIcon,
                    accent: '#60A5FA',
                    onClick: () => navigateToSubView('transactions')
                  },
                  {
                    id: 'bills',
                    title: 'Tenggat Tagihan',
                    subtitle: unpaidBillsCount > 0 ? `${unpaidBillsCount} menunggu bayar` : 'Cicilan & rutin',
                    Icon: BellAlarmIcon,
                    accent: '#FBBF24',
                    onClick: () => navigateToSubView('bills')
                  },
                  {
                    id: 'planning',
                    title: 'Anggaran & Target',
                    subtitle: `Batas harian ${dailyPercent}%`,
                    Icon: BudgetIcon,
                    accent: '#10B981',
                    onClick: () => navigateToSubView('planning')
                  },
                  {
                    id: 'analytics',
                    title: 'Analisa & Audit',
                    subtitle: 'Kesehatan & audit',
                    Icon: InsightsIcon,
                    accent: '#A78BFA',
                    onClick: () => navigateToSubView('analytics')
                  },
                  {
                    id: 'import',
                    title: 'Impor Mutasi',
                    subtitle: 'Paste mutasi bank',
                    Icon: SyncIcon,
                    accent: '#38BDF8',
                    onClick: () => {
                      setBentoOpen(false);
                      onOpenImport?.();
                    }
                  },
                  {
                    id: 'add-wallet',
                    title: 'Tambah Dompet',
                    subtitle: 'Kartu bank / tunai',
                    Icon: WalletIcon,
                    accent: '#F59E0B',
                    onClick: () => {
                      setBentoOpen(false);
                      onAddAccount?.();
                    }
                  },
                  {
                    id: 'couple-pack',
                    title: 'Paket Taka & Salsa',
                    subtitle: 'Buat dompet standar',
                    Icon: PlusIcon,
                    accent: '#34D399',
                    onClick: () => {
                      setBentoOpen(false);
                      onSetupCoupleWallets?.();
                    }
                  },
                  {
                    id: 'settings',
                    title: 'Pengaturan & Sync',
                    subtitle: 'Cloud, PIN & checkpoint',
                    Icon: SettingsIcon,
                    accent: '#94A3B8',
                    onClick: navigateToSettings
                  }
                ].map((item) => {
                  const IconComp = item.Icon;
                  const isActiveItem =
                    (item.id === 'settings' && activeTab === 'settings') ||
                    (activeTab !== 'settings' && activeView === item.id);
                  return (
                    <button
                      key={item.id}
                      type="button"
                      onClick={item.onClick}
                      className="rounded-2xl p-3.5 border text-left transition-colors hover:bg-white/[0.04]"
                      style={{
                        backgroundColor: isActiveItem ? 'var(--sage-soft)' : 'var(--bg-surface)',
                        borderColor: isActiveItem ? 'var(--sage-600)' : 'var(--border-subtle)'
                      }}
                    >
                      <div
                        className="w-8 h-8 rounded-xl flex items-center justify-center mb-2"
                        style={{ backgroundColor: 'rgba(255,255,255,0.06)', color: item.accent }}
                      >
                        <IconComp size={16} />
                      </div>
                      <p className="text-xs sm:text-sm font-bold truncate" style={{ color: 'var(--text-primary)' }}>
                        {item.title}
                      </p>
                      <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                        {item.subtitle}
                      </p>
                    </button>
                  );
                })}
              </div>
            </motion.div>
          </div>
        )}
      </AnimatePresence>
    </div>
  );
}
