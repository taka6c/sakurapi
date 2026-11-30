import { motion } from 'framer-motion';
import {
  SakuRapiLogo,
  WalletIcon,
  BudgetIcon,
  GoalIcon,
  InsightsIcon,
  LedgerIcon,
  SettingsIcon,
  PlusIcon,
  BellAlarmIcon,
  SyncIcon
} from './Icons.jsx';

export const PRIMARY_NAV = [
  { id: 'wallet', label: 'Beranda', Icon: WalletIcon },
  { id: 'budgets', label: 'Anggaran', Icon: BudgetIcon },
  { id: 'goals', label: 'Target', Icon: GoalIcon },
  { id: 'insights', label: 'Analisa', Icon: InsightsIcon },
  { id: 'transactions', label: 'Transaksi', Icon: LedgerIcon },
  { id: 'settings', label: 'Pengaturan', Icon: SettingsIcon }
];

export default function AppShell({
  activeTab,
  onSelectTab,
  onOpenQuickLog,
  dailyBudget,
  settings,
  onClearDemo,
  onSyncNow,
  syncing,
  children
}) {
  const sheetsActive = settings?.sheets_mode && settings.sheets_mode !== 'none';
  const dailyPercent = dailyBudget?.percent || 0;
  const dailyStatus = dailyBudget?.status || 'safe';

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Single-View Unified Top Header (Desktop & Mobile) */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'rgba(8, 13, 26, 0.88)',
          borderColor: 'var(--border-subtle)'
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-3 flex items-center justify-between gap-3">
          {/* Brand */}
          <button
            type="button"
            onClick={() => onSelectTab('wallet')}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <SakuRapiLogo size={34} />
            <div className="min-w-0">
              <p className="font-display font-bold text-lg leading-none" style={{ color: 'var(--text-primary)' }}>
                SakuRapi
              </p>
              <p className="text-[11px] truncate mt-0.5 hidden sm:block" style={{ color: 'var(--text-secondary)' }}>
                {settings?.profile_name || 'Taka & Salsa'}
              </p>
            </div>
          </button>

          {/* Desktop Single-Row Pill Navigation (All tabs visible in one view) */}
          <nav
            aria-label="Navigasi utama"
            className="hidden lg:flex items-center gap-1 p-1 rounded-full border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)'
            }}
          >
            {PRIMARY_NAV.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className="relative min-h-10 px-4 py-1.5 rounded-full flex items-center gap-2 text-xs sm:text-sm font-semibold transition-colors"
                  style={{
                    color: active ? '#FFFFFF' : 'var(--text-secondary)'
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="desktop-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-full"
                      style={{
                        background: 'linear-gradient(135deg, #1D4ED8 0%, #2563EB 100%)',
                        boxShadow: '0 6px 18px -4px rgba(37, 99, 235, 0.55)'
                      }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 flex items-center gap-1.5">
                    <Icon size={16} />
                    <span>{label}</span>
                  </span>
                </button>
              );
            })}
          </nav>

          {/* Right Status & Primary CTA */}
          <div className="flex items-center gap-2 shrink-0">
            {dailyBudget && dailyBudget.limit > 0 && (
              <button
                type="button"
                onClick={() => onSelectTab('budgets')}
                aria-label={`Status batas harian ${dailyPercent}% terpakai`}
                className="min-h-10 px-3 rounded-full border flex items-center gap-1.5 text-xs font-bold tabular-nums"
                style={
                  dailyStatus === 'exceeded'
                    ? { backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }
                    : dailyStatus === 'warning'
                      ? { backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }
                      : { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }
                }
              >
                <BellAlarmIcon size={14} />
                <span>{dailyPercent}%</span>
              </button>
            )}

            <button
              type="button"
              onClick={sheetsActive ? onSyncNow : () => onSelectTab('settings')}
              disabled={syncing}
              aria-label={sheetsActive ? 'Sinkronkan ke Google Spreadsheet' : 'Atur Google Sheets'}
              title={sheetsActive ? 'Sinkronkan Google Sheets' : 'Atur Google Sheets'}
              className="min-h-10 px-3 rounded-full border flex items-center gap-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: sheetsActive ? '#38BDF8' : 'var(--text-secondary)'
              }}
            >
              <SyncIcon size={15} className={syncing ? 'animate-spin' : ''} />
              <span className="hidden sm:inline">{sheetsActive ? 'Sheets' : 'Lokal'}</span>
            </button>

            <motion.button
              type="button"
              whileHover={{ scale: 1.03 }}
              whileTap={{ scale: 0.96 }}
              onClick={() => onOpenQuickLog('expense')}
              className="min-h-10 px-4 rounded-full text-xs font-bold text-white flex items-center gap-1.5"
              style={{
                background: 'linear-gradient(135deg, #1D4ED8 0%, #2563EB 100%)',
                boxShadow: '0 6px 18px -4px rgba(37, 99, 235, 0.5)'
              }}
            >
              <PlusIcon size={15} />
              <span>Catat</span>
            </motion.button>
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-5 pb-28 lg:pb-12 space-y-5">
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
            <p className="text-xs sm:text-sm font-medium">
              Mode Data Contoh sedang aktif untuk simulasi. Bersihkan sebelum mencatat keuangan asli Anda.
            </p>
            <button
              type="button"
              onClick={onClearDemo}
              className="min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white shrink-0"
              style={{ backgroundColor: 'var(--warning)' }}
            >
              Bersihkan Data Contoh
            </button>
          </div>
        )}

        {children}
      </main>

      {/* Mobile Single-Row Floating Bottom Pill Navigation (All 6 tabs in 1 compact dock) */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3 pb-3 pt-1 pointer-events-none">
        <nav
          aria-label="Navigasi utama ponsel"
          className="glass-dock max-w-xl mx-auto rounded-full px-1.5 py-1.5 grid grid-cols-6 gap-0.5 pointer-events-auto"
        >
          {PRIMARY_NAV.map(({ id, label, Icon }) => {
            const active = activeTab === id;
            const shortLabel = id === 'settings' ? 'Atur' : label;
            return (
              <button
                key={id}
                type="button"
                onClick={() => onSelectTab(id)}
                aria-current={active ? 'page' : undefined}
                className="relative min-h-12 py-1 px-0.5 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors"
                style={{
                  color: active ? '#FFFFFF' : 'var(--text-secondary)',
                  fontWeight: active ? 700 : 500
                }}
              >
                {active && (
                  <motion.span
                    layoutId="mobile-nav-pill"
                    transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                    className="absolute inset-0 rounded-full"
                    style={{
                      background: 'linear-gradient(135deg, #1D4ED8 0%, #2563EB 100%)',
                      boxShadow: '0 4px 14px -2px rgba(37, 99, 235, 0.5)'
                    }}
                    aria-hidden="true"
                  />
                )}
                <span className="relative z-10 flex flex-col items-center gap-0.5">
                  <Icon size={17} />
                  <span className="text-[10px] leading-tight truncate max-w-full">{shortLabel}</span>
                </span>
              </button>
            );
          })}
        </nav>
      </div>
    </div>
  );
}
