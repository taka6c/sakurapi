import {
  RumyWalletLogo,
  SettingsIcon,
  PlusIcon,
  BellAlarmIcon,
  SyncIcon,
  WalletIcon,
  LockIcon
} from './Icons.jsx';

export default function AppShell({
  activeTab,
  onSelectTab,
  onOpenQuickLog,
  dailyBudget,
  settings,
  onClearDemo,
  onSyncNow,
  onLockNow,
  syncing,
  isOnline = true,
  hasPendingSync = false,
  children
}) {
  const sheetsActive = settings?.sheets_mode && settings.sheets_mode !== 'none';
  const dailyPercent = dailyBudget?.percent || 0;
  const dailyStatus = dailyBudget?.status || 'safe';

  return (
    <div className="min-h-dvh flex flex-col">
      {/* Unified Single-View Top Header */}
      <header
        className="sticky top-0 z-30 border-b backdrop-blur-md"
        style={{
          backgroundColor: 'rgba(13, 17, 23, 0.92)',
          borderColor: 'var(--border-subtle)'
        }}
      >
        <div className="max-w-7xl mx-auto px-4 sm:px-6 py-2.5 flex items-center justify-between gap-3">
          <button
            type="button"
            onClick={() => {
              onSelectTab('wallet');
              window.scrollTo({ top: 0, behavior: 'smooth' });
            }}
            className="flex items-center gap-2.5 min-w-0 text-left"
          >
            <RumyWalletLogo size={34} />
            <div className="min-w-0">
              <p className="font-display font-bold text-base sm:text-lg leading-none tracking-tight" style={{ color: 'var(--text-primary)' }}>
                RUMY WALLET
              </p>
              <p className="text-[11px] truncate mt-0.5 hidden sm:block" style={{ color: 'var(--text-secondary)' }}>
                {settings?.profile_name || 'Taka & Salsa'}
              </p>
            </div>
          </button>

          {/* Right Unified Controls (No split multi-page menu) */}
          <div className="flex items-center gap-2 shrink-0">
            {activeTab === 'settings' ? (
              <button
                type="button"
                onClick={() => onSelectTab('wallet')}
                className="min-h-9 px-3.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold"
                style={{
                  backgroundColor: 'var(--sage-soft)',
                  borderColor: 'var(--sage-btn)',
                  color: 'var(--text-primary)'
                }}
              >
                <WalletIcon size={15} />
                <span>Kembali ke Dashboard</span>
              </button>
            ) : null}

            {dailyBudget && dailyBudget.limit > 0 && (
              <a
                href="#section-anggaran"
                onClick={() => activeTab !== 'wallet' && onSelectTab('wallet')}
                aria-label={`Status batas harian ${dailyPercent}% terpakai`}
                className="min-h-9 px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-bold tabular-nums"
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
              </a>
            )}

            <button
              type="button"
              onClick={sheetsActive ? onSyncNow : () => onSelectTab('settings')}
              disabled={syncing}
              aria-label={sheetsActive ? 'Sinkronkan ke Google Spreadsheet' : 'Atur Google Sheets'}
              title={
                !isOnline
                  ? 'Perangkat sedang offline (perubahan diantrekan lokal)'
                  : hasPendingSync
                    ? 'Ada perubahan lokal menunggu sinkronisasi'
                    : sheetsActive
                      ? 'Sinkronkan Google Sheets'
                      : 'Atur Google Sheets'
              }
              className="min-h-9 px-2.5 sm:px-3 rounded-xl border flex items-center gap-1.5 text-xs font-semibold"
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

            <button
              type="button"
              onClick={() => onSelectTab(activeTab === 'settings' ? 'wallet' : 'settings')}
              aria-label="Pengaturan"
              title="Pengaturan"
              className="min-h-9 px-2.5 sm:px-3 rounded-xl border flex items-center gap-1.5 text-xs font-semibold"
              style={{
                backgroundColor: activeTab === 'settings' ? 'var(--sage-btn)' : 'var(--bg-surface)',
                borderColor: activeTab === 'settings' ? 'var(--sage-btn)' : 'var(--border-subtle)',
                color: activeTab === 'settings' ? '#FFFFFF' : 'var(--text-primary)'
              }}
            >
              <SettingsIcon size={15} />
              <span className="hidden sm:inline">Pengaturan</span>
            </button>

            <button
              type="button"
              onClick={() => onOpenQuickLog('expense')}
              className="min-h-9 px-3.5 rounded-xl text-xs font-bold text-white flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              <PlusIcon size={14} />
              <span>Catat</span>
            </button>

            {onLockNow && (
              <button
                type="button"
                onClick={onLockNow}
                aria-label="Kunci aplikasi sekarang"
                title="Kunci aplikasi sekarang"
                className="min-h-9 px-2.5 rounded-xl border flex items-center gap-1.5 text-xs font-semibold"
                style={{
                  backgroundColor: 'var(--bg-surface)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-secondary)'
                }}
              >
                <LockIcon size={14} />
                <span className="hidden md:inline">Kunci</span>
              </button>
            )}
          </div>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-1 w-full max-w-7xl mx-auto px-4 sm:px-6 pt-4 pb-16 space-y-5">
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
              className="min-h-9 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white shrink-0"
              style={{ backgroundColor: 'var(--warning)' }}
            >
              Bersihkan Data Contoh
            </button>
          </div>
        )}

        {children}
      </main>
    </div>
  );
}
