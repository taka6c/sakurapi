import { useState } from 'react';
import { motion } from 'framer-motion';
import { formatRp } from '../lib/formatters.js';
import {
  SakuRapiLogo,
  WalletIcon,
  BudgetIcon,
  GoalIcon,
  InsightsIcon,
  LedgerIcon,
  SettingsIcon,
  PlusIcon,
  ArrowDownIcon,
  ArrowUpIcon,
  TransferIcon,
  BellAlarmIcon,
  SunIcon,
  MoonIcon,
  SidebarToggleIcon,
  SyncIcon
} from './Icons.jsx';

export const PRIMARY_NAV = [
  { id: 'wallet', label: 'Dompet', Icon: WalletIcon },
  { id: 'budgets', label: 'Anggaran', Icon: BudgetIcon },
  { id: 'goals', label: 'Target', Icon: GoalIcon },
  { id: 'insights', label: 'Analisa', Icon: InsightsIcon },
  { id: 'transactions', label: 'Transaksi', Icon: LedgerIcon }
];

const PAGE_TITLES = {
  wallet: 'Dompet & Ringkasan',
  budgets: 'Anggaran & Batas Harian',
  goals: 'Target Tabungan',
  insights: 'Analisa Keuangan',
  transactions: 'Catatan Transaksi',
  settings: 'Pengaturan & Google Sheets'
};

const PAGE_SHORT_TITLES = {
  wallet: 'Dompet',
  budgets: 'Anggaran',
  goals: 'Target',
  insights: 'Analisa',
  transactions: 'Transaksi',
  settings: 'Pengaturan'
};

export default function AppShell({
  activeTab,
  onSelectTab,
  onOpenQuickLog,
  theme,
  onToggleTheme,
  dailyBudget,
  settings,
  onClearDemo,
  onSyncNow,
  syncing,
  children
}) {
  const [collapsed, setCollapsed] = useState(false);

  const sheetsActive = settings?.sheets_mode && settings.sheets_mode !== 'none';
  const dailyPercent = dailyBudget?.percent || 0;
  const dailyStatus = dailyBudget?.status || 'safe';

  return (
    <div className="min-h-dvh flex flex-col lg:flex-row">
      {/* Desktop Collapsible Sidebar (>= 1024px / lg) */}
      <aside
        aria-label="Navigasi utama desktop"
        className={`hidden lg:flex flex-col shrink-0 border-r sticky top-0 h-dvh transition-[width] duration-200 ${collapsed ? 'w-[84px]' : 'w-[264px]'}`}
        style={{
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)'
        }}
      >
        <div className={`p-4 flex items-center ${collapsed ? 'justify-center' : 'justify-between'} gap-2 border-b`} style={{ borderColor: 'var(--border-subtle)' }}>
          {!collapsed && (
            <div className="flex items-center gap-2.5 min-w-0">
              <SakuRapiLogo size={34} />
              <div className="min-w-0">
                <p className="font-display font-bold text-lg leading-none" style={{ color: 'var(--text-primary)' }}>
                  SakuRapi
                </p>
                <p className="text-[11px] truncate mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                  Asisten Keuangan
                </p>
              </div>
            </div>
          )}

          <button
            type="button"
            onClick={() => setCollapsed((c) => !c)}
            aria-expanded={!collapsed}
            aria-label={collapsed ? 'Perluas sidebar navigasi' : 'Ciutkan sidebar navigasi'}
            title={collapsed ? 'Perluas sidebar' : 'Ciutkan sidebar'}
            className="min-w-11 min-h-11 flex items-center justify-center rounded-xl border transition-colors"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)'
            }}
          >
            <SidebarToggleIcon size={18} />
          </button>
        </div>

        {/* Primary Quick Log CTA */}
        <div className="p-3">
          <button
            type="button"
            onClick={() => onOpenQuickLog('expense')}
            aria-label="Catat transaksi baru"
            title="Catat Transaksi"
            className={`w-full min-h-12 rounded-2xl font-display font-bold text-sm text-white flex items-center justify-center gap-2 transition-transform active:scale-[0.98] ${collapsed ? 'px-0' : 'px-4'}`}
            style={{ backgroundColor: 'var(--sage-btn)' }}
          >
            <PlusIcon size={18} />
            {!collapsed && <span>Catat Transaksi</span>}
          </button>
        </div>

        {/* Grouped Navigation Destinations */}
        <nav aria-label="Menu keuangan" className="flex-1 px-3 py-2 overflow-y-auto space-y-5">
          <div>
            {!collapsed && (
              <p className="px-3 mb-1.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Keuangan
              </p>
            )}
            <ul className="space-y-1">
              {PRIMARY_NAV.map(({ id, label, Icon }) => {
                const active = activeTab === id;
                return (
                  <li key={id}>
                    <button
                      type="button"
                      onClick={() => onSelectTab(id)}
                      aria-current={active ? 'page' : undefined}
                      aria-label={label}
                      title={label}
                      className={`w-full min-h-11 rounded-xl flex items-center ${collapsed ? 'justify-center px-2' : 'px-3 gap-3'} text-sm transition-colors border`}
                      style={{
                        backgroundColor: active ? 'var(--sage-soft)' : 'transparent',
                        borderColor: active ? 'var(--sage-600)' : 'transparent',
                        color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                        fontWeight: active ? 700 : 500
                      }}
                    >
                      <Icon size={20} />
                      {!collapsed && <span className="truncate">{label}</span>}
                    </button>
                  </li>
                );
              })}
            </ul>
          </div>

          <div>
            {!collapsed && (
              <p className="px-3 mb-1.5 text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                Sistem
              </p>
            )}
            <ul className="space-y-1">
              <li>
                <button
                  type="button"
                  onClick={() => onSelectTab('settings')}
                  aria-current={activeTab === 'settings' ? 'page' : undefined}
                  aria-label="Pengaturan"
                  title="Pengaturan & Google Sheets"
                  className={`w-full min-h-11 rounded-xl flex items-center ${collapsed ? 'justify-center px-2' : 'px-3 gap-3'} text-sm transition-colors border`}
                  style={{
                    backgroundColor: activeTab === 'settings' ? 'var(--sage-soft)' : 'transparent',
                    borderColor: activeTab === 'settings' ? 'var(--sage-600)' : 'transparent',
                    color: activeTab === 'settings' ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: activeTab === 'settings' ? 700 : 500
                  }}
                >
                  <SettingsIcon size={20} />
                  {!collapsed && <span className="truncate">Pengaturan</span>}
                </button>
              </li>
            </ul>
          </div>
        </nav>

        {/* Footer Widgets inside Sidebar */}
        <div className="p-3 border-t space-y-2.5" style={{ borderColor: 'var(--border-subtle)' }}>
          {!collapsed && dailyBudget && dailyBudget.limit > 0 && (
            <button
              type="button"
              onClick={() => onSelectTab('budgets')}
              className="w-full text-left rounded-2xl p-3 border transition-colors"
              style={{
                backgroundColor: dailyStatus === 'exceeded' ? 'var(--danger-bg)' : 'var(--bg-subtle)',
                borderColor: dailyStatus === 'exceeded' ? 'var(--danger)' : 'var(--border-subtle)'
              }}
            >
              <div className="flex items-center justify-between text-xs font-semibold">
                <span style={{ color: dailyStatus === 'exceeded' ? 'var(--danger-ink)' : 'var(--text-secondary)' }}>
                  Budget Harian
                </span>
                <span className="tabular-nums" style={{ color: dailyStatus === 'exceeded' ? 'var(--danger-ink)' : 'var(--text-primary)' }}>
                  {dailyPercent}%
                </span>
              </div>
              <p className="text-xs font-bold tabular-nums mt-1" style={{ color: 'var(--text-primary)' }}>
                {formatRp(dailyBudget.spent)} / {formatRp(dailyBudget.limit)}
              </p>
            </button>
          )}

          <div className={`flex items-center ${collapsed ? 'flex-col gap-2' : 'justify-between gap-2'}`}>
            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Aktifkan mode terang' : 'Aktifkan mode gelap'}
              title={theme === 'dark' ? 'Mode Terang' : 'Mode Gelap'}
              className="min-w-11 min-h-11 px-3 rounded-xl border flex items-center justify-center gap-2 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              {theme === 'dark' ? <SunIcon size={17} /> : <MoonIcon size={17} />}
              {!collapsed && <span>{theme === 'dark' ? 'Terang' : 'Gelap'}</span>}
            </button>

            <button
              type="button"
              onClick={sheetsActive ? onSyncNow : () => onSelectTab('settings')}
              disabled={syncing}
              aria-label={sheetsActive ? 'Sinkronkan ke Google Spreadsheet sekarang' : 'Hubungkan Google Spreadsheet'}
              title={sheetsActive ? 'Sinkronkan Google Sheets' : 'Atur Google Sheets'}
              className="min-w-11 min-h-11 px-3 rounded-xl border flex items-center justify-center gap-1.5 text-xs font-semibold"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: sheetsActive ? 'var(--sage-600)' : 'var(--text-secondary)'
              }}
            >
              <SyncIcon size={16} className={syncing ? 'animate-spin' : ''} />
              {!collapsed && <span>{sheetsActive ? 'Sheets' : 'Lokal'}</span>}
            </button>
          </div>
        </div>
      </aside>

      {/* Main Column */}
      <div className="flex-1 min-w-0 flex flex-col">
        {/* Top Bar (compact on mobile/tablet; crisp page header on desktop) */}
        <header
          className="sticky top-0 z-30 border-b px-4 sm:px-6 py-3 flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-canvas)',
            borderColor: 'var(--border-subtle)'
          }}
        >
          <div className="flex items-center gap-3 min-w-0">
            <div className="lg:hidden shrink-0">
              <SakuRapiLogo size={34} />
            </div>
            <div className="min-w-0">
              <h1 className="font-display font-bold text-lg sm:text-2xl truncate" style={{ color: 'var(--text-primary)' }}>
                <span className="sm:hidden">{PAGE_SHORT_TITLES[activeTab] || 'SakuRapi'}</span>
                <span className="hidden sm:inline">{PAGE_TITLES[activeTab] || 'SakuRapi'}</span>
              </h1>
              <p className="text-xs truncate hidden sm:block" style={{ color: 'var(--text-secondary)' }}>
                {settings?.profile_name || 'Pengguna SakuRapi'} | {sheetsActive ? 'Google Sheets Aktif' : 'Penyimpanan SQLite Lokal'}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2 shrink-0">
            {dailyBudget && dailyBudget.limit > 0 && (
              <button
                type="button"
                onClick={() => onSelectTab('budgets')}
                aria-label={`Status batas harian ${dailyPercent}% terpakai`}
                className="min-h-11 px-3 rounded-xl border flex items-center gap-1.5 text-xs font-bold tabular-nums"
                style={
                  dailyStatus === 'exceeded'
                    ? { backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }
                    : dailyStatus === 'warning'
                      ? { backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }
                      : { backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }
                }
              >
                <BellAlarmIcon size={15} />
                <span>{dailyPercent}%</span>
              </button>
            )}

            <button
              type="button"
              onClick={onToggleTheme}
              aria-label={theme === 'dark' ? 'Ganti ke mode terang' : 'Ganti ke mode gelap'}
              className="lg:hidden min-w-11 min-h-11 flex items-center justify-center rounded-xl border"
              style={{
                backgroundColor: 'var(--bg-surface)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              {theme === 'dark' ? <SunIcon size={18} /> : <MoonIcon size={18} />}
            </button>

            <button
              type="button"
              onClick={() => onSelectTab('settings')}
              aria-label="Buka Pengaturan dan Google Sheets"
              className="lg:hidden min-w-11 min-h-11 flex items-center justify-center rounded-xl border"
              style={{
                backgroundColor: activeTab === 'settings' ? 'var(--sage-btn)' : 'var(--bg-surface)',
                borderColor: activeTab === 'settings' ? 'var(--sage-btn)' : 'var(--border-subtle)',
                color: activeTab === 'settings' ? '#FFFFFF' : 'var(--text-primary)'
              }}
            >
              <SettingsIcon size={18} />
            </button>
          </div>
        </header>

        {/* Main Content Area with guaranteed bottom space above floating mobile dock */}
        <main className="flex-1 w-full max-w-5xl mx-auto px-4 sm:px-6 pt-5 pb-48 lg:pb-12 space-y-5">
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
                className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold text-white shrink-0"
                style={{ backgroundColor: 'var(--warning)' }}
              >
                Bersihkan Data Contoh
              </button>
            </div>
          )}

          {children}
        </main>
      </div>

      {/* Mobile & Tablet Floating Dock (< 1024px): max 2 glassmorphism elements (R-10) */}
      <div className="lg:hidden fixed inset-x-0 bottom-0 z-40 px-3 pt-2 safe-pb pointer-events-none">
        <div className="max-w-lg mx-auto space-y-2 pointer-events-auto">
          {/* Quick-Log Floating Action Bar */}
          <div className="glass-dock rounded-2xl px-2.5 py-2 flex items-center justify-between gap-2 overflow-hidden">
            <button
              type="button"
              onClick={() => onOpenQuickLog('expense')}
              className="flex-1 min-w-0 min-h-11 text-left flex items-center gap-2 px-1 rounded-xl overflow-hidden"
            >
              <span
                className="w-8 h-8 rounded-xl flex items-center justify-center text-white shrink-0"
                style={{ backgroundColor: 'var(--sage-btn)' }}
                aria-hidden="true"
              >
                <PlusIcon size={16} />
              </span>
              <span className="min-w-0 flex-1">
                <span className="block text-xs sm:text-sm font-bold font-display truncate" style={{ color: 'var(--text-primary)' }}>
                  Catat Transaksi
                </span>
                <span className="block text-[11px] truncate" style={{ color: 'var(--text-secondary)' }}>
                  Catat masuk &amp; keluar
                </span>
              </span>
            </button>

            <div className="flex items-center gap-1 shrink-0">
              <button
                type="button"
                onClick={() => onOpenQuickLog('income')}
                aria-label="Catat Pemasukan"
                title="Pemasukan"
                className="w-11 h-11 flex items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--income)'
                }}
              >
                <ArrowDownIcon size={16} />
              </button>
              <button
                type="button"
                onClick={() => onOpenQuickLog('transfer')}
                aria-label="Catat Transfer Saldo"
                title="Transfer"
                className="w-11 h-11 flex items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              >
                <TransferIcon size={16} />
              </button>
              <button
                type="button"
                onClick={() => onOpenQuickLog('expense')}
                aria-label="Catat Pengeluaran"
                title="Pengeluaran"
                className="w-11 h-11 flex items-center justify-center rounded-xl border"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--danger)'
                }}
              >
                <ArrowUpIcon size={16} />
              </button>
            </div>
          </div>

          {/* Floating Pill Bottom Navigation */}
          <nav
            aria-label="Navigasi utama ponsel"
            className="glass-dock rounded-full px-1.5 py-1.5 grid grid-cols-5 gap-1"
          >
            {PRIMARY_NAV.map(({ id, label, Icon }) => {
              const active = activeTab === id;
              return (
                <button
                  key={id}
                  type="button"
                  onClick={() => onSelectTab(id)}
                  aria-current={active ? 'page' : undefined}
                  className="relative min-h-12 py-1 px-1 rounded-full flex flex-col items-center justify-center gap-0.5 transition-colors"
                  style={{
                    color: active ? 'var(--text-primary)' : 'var(--text-secondary)',
                    fontWeight: active ? 700 : 500
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="mobile-nav-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-full"
                      style={{ backgroundColor: 'var(--sage-soft)' }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10 flex flex-col items-center gap-0.5">
                    <Icon size={18} />
                    <span className="text-[11px] leading-tight truncate max-w-full">{label}</span>
                  </span>
                </button>
              );
            })}
          </nav>
        </div>
      </div>
    </div>
  );
}
