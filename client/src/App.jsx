import { useState, useEffect, useCallback, useRef, lazy, Suspense } from 'react';
import { AnimatePresence, MotionConfig, motion } from 'framer-motion';
import { api } from './lib/api.js';
import {
  extractPairingTokenFromHash,
  isVaultUnlocked,
  lockVault
} from './lib/securityVault.js';
import { resetSessionHydration } from './lib/cloudStore.js';
import { recordErrorLog } from './lib/errorTracker.js';
import { formatRp, getCurrentMonth, getTodayDate } from './lib/formatters.js';
import {
  notifyBrowserAlarm,
  playAlarmSound,
  playWarningPing,
  stopAlarmSound,
  unlockAudio
} from './lib/alarmAudio.js';
import AppShell from './components/AppShell.jsx';
import SecurityGate from './components/SecurityGate.jsx';
import { ErrorState, LoadingState, Modal } from './components/StateViews.jsx';
import QuickLogModal from './components/QuickLogModal.jsx';
import AccountModal from './components/AccountModal.jsx';
import WalletPage from './pages/WalletPage.jsx';
import { CloseIcon } from './components/Icons.jsx';

const DailyAlarmModal = lazy(() => import('./components/DailyAlarmModal.jsx'));
const MutationImportModal = lazy(() => import('./components/MutationImportModal.jsx'));
const WalletDetailSheet = lazy(() => import('./components/WalletDetailSheet.jsx'));
const SettingsPage = lazy(() => import('./pages/SettingsPage.jsx'));

const IDLE_LOCK_MS = 15 * 60 * 1000;

export default function App() {
  const [unlocked, setUnlocked] = useState(() => isVaultUnlocked());
  const [pairToken, setPairToken] = useState(() => extractPairingTokenFromHash());
  const [lockMessage, setLockMessage] = useState('');
  const [activeTab, setActiveTab] = useState('wallet');
  const [activeView, setActiveView] = useState('overview');
  const [month, setMonth] = useState(getCurrentMonth());
  const [insightsFilter, setInsightsFilter] = useState(() => ({
    mode: 'month',
    month: getCurrentMonth(),
    year: getCurrentMonth().slice(0, 4),
    owner: 'all'
  }));
  const theme = 'dark';
  const [hideBalances, setHideBalances] = useState(() => localStorage.getItem('sakurapi_hide') === 'true');

  const [loading, setLoading] = useState(true);
  const [loadError, setLoadError] = useState('');

  const [accounts, setAccounts] = useState([]);
  const [accountSummary, setAccountSummary] = useState({ totalAssets: 0, totalLiabilities: 0, netWorth: 0 });
  const [transactions, setTransactions] = useState([]);
  const [budgetData, setBudgetData] = useState(null);
  const [goalsData, setGoalsData] = useState(null);
  const [billsData, setBillsData] = useState(null);
  const [insightsData, setInsightsData] = useState(null);
  const [settings, setSettings] = useState({});
  const [dailyBudget, setDailyBudget] = useState(null);
  const [alarms, setAlarms] = useState([]);

  const [quickLogState, setQuickLogState] = useState({ open: false, type: 'expense', defaultAccountId: '', editingTx: null });
  const [accountModalState, setAccountModalState] = useState({ open: false, editingAccount: null, defaultOwner: '' });
  const [historyAccount, setHistoryAccount] = useState(null);
  const [importModalOpen, setImportModalOpen] = useState(false);
  const [alarmModalOpen, setAlarmModalOpen] = useState(false);
  const [resetModalOpen, setResetModalOpen] = useState(false);
  const [resetting, setResetting] = useState(false);
  const [syncing, setSyncing] = useState(false);
  const [isOnline, setIsOnline] = useState(() => (typeof navigator !== 'undefined' ? navigator.onLine : true));
  const [swUpdateReg, setSwUpdateReg] = useState(null);
  const [syncDiagnostics, setSyncDiagnostics] = useState(null);
  const [toast, setToast] = useState(null);

  const notify = useCallback((message, tone = 'info') => {
    setToast({ id: Date.now(), message, tone });
  }, []);

  useEffect(() => {
    if (!toast) return;
    const t = setTimeout(() => setToast(null), 4500);
    return () => clearTimeout(t);
  }, [toast]);

  useEffect(() => {
    document.documentElement.dataset.theme = 'dark';
    localStorage.setItem('sakurapi_theme', 'dark');
    const meta = document.querySelector('meta[name="theme-color"]');
    if (meta) {
      meta.setAttribute('content', '#080D1A');
    }
  }, []);

  useEffect(() => {
    localStorage.setItem('sakurapi_hide', String(hideBalances));
  }, [hideBalances]);

  const handleLockNow = useCallback((reason = '') => {
    stopAlarmSound();
    lockVault();
    resetSessionHydration();
    setAccounts([]);
    setAccountSummary({ totalAssets: 0, totalLiabilities: 0, netWorth: 0 });
    setTransactions([]);
    setBudgetData(null);
    setGoalsData(null);
    setBillsData(null);
    setInsightsData(null);
    setSettings({});
    setDailyBudget(null);
    setAlarms([]);
    setHistoryAccount(null);
    setQuickLogState({ open: false, type: 'expense', editingTx: null });
    setAccountModalState({ open: false, editingAccount: null, defaultOwner: '' });
    setImportModalOpen(false);
    setAlarmModalOpen(false);
    setResetModalOpen(false);
    setSyncDiagnostics(null);
    setLoading(true);
    setLoadError('');
    setLockMessage(reason || '');
    setUnlocked(false);
  }, []);

  const refreshAll = useCallback(async (targetMonth = month, targetInsights = insightsFilter) => {
    if (!isVaultUnlocked()) return;
    try {
      const [accRes, txRes, budRes, goalRes, billRes, insRes, setRes, diagRes] = await Promise.all([
        api.getAccounts(),
        api.getTransactions({ limit: 300 }),
        api.getBudgets(targetMonth),
        api.getGoals(),
        api.getBills(),
        api.getInsights(targetInsights),
        api.getSettings(),
        api.getSyncDiagnostics().catch(() => null)
      ]);

      setAccounts(accRes.accounts || []);
      setAccountSummary(accRes.summary || { totalAssets: 0, totalLiabilities: 0, netWorth: 0 });
      setTransactions(txRes.transactions || []);
      setBudgetData(budRes);
      setGoalsData(goalRes);
      setBillsData(billRes);
      setInsightsData(insRes);
      setSettings(setRes.settings || {});
      setDailyBudget(setRes.dailyBudget || txRes.dailyBudget || null);
      setAlarms(setRes.alarms || []);
      if (diagRes) setSyncDiagnostics(diagRes);
      setLoadError('');
    } catch (err) {
      if (err?.message === 'VAULT_LOCKED') {
        handleLockNow();
        return;
      }
      setLoadError(err?.message || 'Tidak dapat terhubung ke server RUMY WALLET.');
    } finally {
      setLoading(false);
    }
  }, [month, insightsFilter, handleLockNow]);

  useEffect(() => {
    if (!unlocked) return;
    setLoading(true);
    refreshAll(month, insightsFilter);
  }, [unlocked, month, insightsFilter, refreshAll]);

  // Network online/offline tracking & auto-flush queued writes on reconnect
  useEffect(() => {
    const onOnline = async () => {
      setIsOnline(true);
      if (!isVaultUnlocked()) return;
      try {
        await api.syncTwoWay();
        await refreshAll(month, insightsFilter);
        notify('Koneksi kembali aktif. Sinkronisasi Google Sheets diperbarui.', 'success');
      } catch (err) {
        recordErrorLog('App.onlineReconnect', err, { level: 'warn' });
      }
    };
    const onOffline = () => {
      setIsOnline(false);
      notify('Perangkat sedang offline. Perubahan disimpan terenkripsi dan diantrekan otomatis.', 'warning');
    };
    const onSwUpdate = (ev) => {
      setSwUpdateReg(ev?.detail?.registration || null);
    };
    window.addEventListener('online', onOnline);
    window.addEventListener('offline', onOffline);
    window.addEventListener('rumy-sw-update', onSwUpdate);
    return () => {
      window.removeEventListener('online', onOnline);
      window.removeEventListener('offline', onOffline);
      window.removeEventListener('rumy-sw-update', onSwUpdate);
    };
  }, [month, insightsFilter, refreshAll, notify]);

  // 15-minute idle auto-lock when unlocked
  const idleTimerRef = useRef(null);
  useEffect(() => {
    if (!unlocked) return undefined;
    const resetIdleTimer = () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      idleTimerRef.current = setTimeout(() => {
        handleLockNow('Aplikasi dikunci otomatis setelah 15 menit tidak ada aktivitas.');
      }, IDLE_LOCK_MS);
    };
    resetIdleTimer();
    const events = ['pointerdown', 'keydown', 'touchstart', 'scroll'];
    for (const ev of events) {
      window.addEventListener(ev, resetIdleTimer, { passive: true });
    }
    return () => {
      if (idleTimerRef.current) clearTimeout(idleTimerRef.current);
      for (const ev of events) {
        window.removeEventListener(ev, resetIdleTimer);
      }
    };
  }, [unlocked, handleLockNow]);

  // Auto-sync across devices (Android / iPhone / PC / Mac) on tab focus & every 30s
  useEffect(() => {
    if (!unlocked) return undefined;
    let active = true;
    async function backgroundPull() {
      if (!isVaultUnlocked() || document.visibilityState !== 'visible') return;
      try {
        const res = await api.pullSheets({ force: false });
        if (active && res && !res.skipped) {
          await refreshAll(month, insightsFilter);
        }
      } catch (err) {
        recordErrorLog('App.backgroundPull', err, { level: 'warn' });
      }
    }
    const onFocusOrVisible = () => {
      if (document.visibilityState === 'visible') {
        backgroundPull();
      }
    };
    window.addEventListener('focus', onFocusOrVisible);
    document.addEventListener('visibilitychange', onFocusOrVisible);
    const intervalId = setInterval(backgroundPull, 30000);
    return () => {
      active = false;
      window.removeEventListener('focus', onFocusOrVisible);
      document.removeEventListener('visibilitychange', onFocusOrVisible);
      clearInterval(intervalId);
    };
  }, [unlocked, month, insightsFilter, refreshAll]);

  function handleOpenQuickLog(type = 'expense', defaultAccountId = '') {
    setQuickLogState({ open: true, type, defaultAccountId: typeof defaultAccountId === 'string' ? defaultAccountId : '', editingTx: null });
  }

  function handleEditTransaction(tx) {
    setQuickLogState({ open: true, type: tx.type, defaultAccountId: '', editingTx: tx });
  }

  async function handleSubmitTransaction(payload, editingId) {
    const fee = !editingId && payload.type === 'transfer' ? Math.max(0, Number(payload.transfer_fee) || 0) : 0;
    const cleanPayload = { ...payload };
    delete cleanPayload.transfer_fee;

    const res = editingId
      ? await api.updateTransaction(editingId, cleanPayload)
      : await api.createTransaction(cleanPayload);

    if (fee > 0) {
      await api.createTransaction({
        type: 'expense',
        amount: fee,
        category: 'Biaya Admin Transfer',
        account_id: cleanPayload.account_id,
        occurred_date: cleanPayload.occurred_date,
        note: `Biaya admin transfer${cleanPayload.note ? ` (${cleanPayload.note})` : ''}`
      });
    }

    await refreshAll(month);

    if (res.dailyBudget?.alarmTriggered) {
      playAlarmSound(res.dailyBudget.sound, res.dailyBudget.volume);
      notifyBrowserAlarm(formatRp(res.dailyBudget.spent), formatRp(res.dailyBudget.limit));
      setAlarmModalOpen(true);
    } else if (res.dailyBudget?.warning80Triggered) {
      playWarningPing(res.dailyBudget.volume);
      notify(`Peringatan: Belanja hari ini mencapai ${res.dailyBudget.percent}% dari batas harian.`, 'warning');
    } else if (cleanPayload.type === 'transfer') {
      notify('Transfer antar dompet dicatat (saldo berpindah tanpa menggandakan total dana).', 'success');
    } else {
      notify(editingId ? 'Transaksi berhasil diperbarui.' : 'Transaksi berhasil dicatat.', 'success');
    }
  }

  async function handleAddCustomCategory(categoryName, categoryType = 'expense') {
    const clean = String(categoryName || '').trim();
    if (!clean) return;
    const key = categoryType === 'income' ? 'custom_income_categories' : 'custom_expense_categories';
    const existing = Array.isArray(settings?.[key]) ? settings[key] : [];
    if (existing.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      notify(`Kategori "${clean}" sudah ada.`, 'info');
      return;
    }
    const updatedList = [...existing, clean];
    const res = await api.updateSettings({ [key]: updatedList });
    setSettings(res.settings || {});
    notify(`Kategori "${clean}" berhasil ditambahkan.`, 'success');
  }

  async function handleRemoveCustomCategory(categoryName, categoryType = 'expense') {
    const key = categoryType === 'income' ? 'custom_income_categories' : 'custom_expense_categories';
    const existing = Array.isArray(settings?.[key]) ? settings[key] : [];
    const updatedList = existing.filter((c) => c !== categoryName);
    const res = await api.updateSettings({ [key]: updatedList });
    setSettings(res.settings || {});
    notify(`Kategori "${categoryName}" dihapus.`, 'info');
  }

  async function handleDeleteTransaction(id) {
    await api.deleteTransaction(id);
    await refreshAll(month);
    notify('Transaksi dihapus dan saldo dikembalikan.', 'success');
  }

  async function handleCleanupAudit(opts = { removeDuplicates: true, convertTransfers: true }) {
    const res = await api.cleanupAuditIssues(opts);
    await refreshAll(month);
    notify(
      `Pembersihan selesai: ${res.deletedCount || 0} duplikat/bolak-balik dihapus, ${res.convertedCount || 0} transaksi diubah jadi Transfer Akun.`,
      'success'
    );
  }

  async function handleReconcileWalletBalance(accountId, actualBalance) {
    const res = await api.reconcileWalletActualBalance(accountId, actualBalance);
    await refreshAll(month);
    notify(
      `Saldo ${res.account?.name || 'dompet'} disamakan langsung ke ${formatRp(actualBalance)} tanpa membuat transaksi tambahan.`,
      'success'
    );
  }

  async function handleImportMutationsBatch(payload) {
    const res = await api.importTransactionsBatch(payload);
    await refreshAll(month);
    const skipNote = res.skippedCount > 0 ? ` (${res.skippedCount} duplikat/sudah dirapikan dilewati)` : '';
    notify(`${res.importedCount || 0} mutasi rekening berhasil diimpor${skipNote}.`, 'success');
  }

  async function handleSaveAccount(payload, editingId) {
    if (editingId) {
      await api.updateAccount(editingId, payload);
      notify('Dompet berhasil diperbarui.', 'success');
    } else {
      await api.createAccount(payload);
      notify(`Dompet baru atas nama ${payload.owner || 'Anda'} ditambahkan.`, 'success');
    }
    await refreshAll(month);
  }

  async function handleSetupCoupleWallets(customOwners) {
    const ownersToCreate = Array.isArray(customOwners) && customOwners.length > 0
      ? customOwners
      : ['Taka', 'Salsa'];
    const res = await api.createCouplePresetAccounts(ownersToCreate);
    await refreshAll(month);
    if (res.createdCount > 0) {
      notify(
        `${res.createdCount} dompet (BCA, SeaBank, GoPay, DANA, & Cash Tunai) untuk ${ownersToCreate.join(' & ')} berhasil dibuat! Tinggal sesuaikan saldonya.`,
        'success'
      );
    } else {
      notify('Seluruh paket dompet BCA, SeaBank, GoPay, DANA, dan Cash untuk Taka & Salsa sudah lengkap.', 'info');
    }
  }

  async function handleDeleteAccount(id) {
    try {
      await api.deleteAccount(id, false);
    } catch (err) {
      if (err.message.includes('memiliki')) {
        await api.deleteAccount(id, true);
      } else {
        throw err;
      }
    }
    await refreshAll(month);
    notify('Dompet berhasil dihapus.', 'success');
  }

  async function handleSaveBudget(payload) {
    await api.saveBudget(payload);
    await refreshAll(month);
    notify('Anggaran kategori disimpan.', 'success');
  }

  async function handleDeleteBudget(id) {
    await api.deleteBudget(id);
    await refreshAll(month);
    notify('Kategori anggaran dihapus.', 'success');
  }

  async function handleCreateGoal(payload) {
    await api.createGoal(payload);
    await refreshAll(month);
    notify('Target tabungan baru dibuat.', 'success');
  }

  async function handleUpdateGoal(id, payload) {
    await api.updateGoal(id, payload);
    await refreshAll(month);
    notify('Target tabungan diperbarui.', 'success');
  }

  async function handleContributeGoal(id, payload) {
    await api.contributeGoal(id, payload);
    await refreshAll(month);
    notify('Setoran tabungan berhasil dicatat.', 'success');
  }

  async function handleDeleteGoal(id) {
    await api.deleteGoal(id);
    await refreshAll(month);
    notify('Target tabungan dihapus.', 'success');
  }

  async function handleCreateBill(payload) {
    await api.createBill(payload);
    await refreshAll(month);
    notify('Jadwal cicilan / tagihan ditambahkan.', 'success');
  }

  async function handlePayBill(id, accountId) {
    await api.payBill(id, accountId);
    await refreshAll(month);
    notify('Pembayaran tagihan dicatat & saldo dompet diperbarui.', 'success');
  }

  async function handleDeleteBill(id) {
    await api.deleteBill(id);
    await refreshAll(month);
    notify('Jadwal tagihan dihapus.', 'info');
  }

  async function handleSaveSettings(payload) {
    const res = await api.updateSettings(payload);
    setSettings(res.settings || {});
    setDailyBudget(res.dailyBudget || null);
    await refreshAll(month);
  }

  function handleTestAlarm(soundOverride, volOverride) {
    unlockAudio();
    const s = soundOverride || dailyBudget?.sound || settings?.daily_alarm_sound || 'chime';
    const v = volOverride ?? dailyBudget?.volume ?? settings?.daily_alarm_volume ?? 0.8;
    playAlarmSound(s, v);
    notify('Suara alarm batas harian diputar.', 'info');
  }

  async function handleMuteToday() {
    stopAlarmSound();
    await api.muteAlarmToday();
    setAlarmModalOpen(false);
    await refreshAll(month);
    notify('Alarm batas harian dimatikan untuk hari ini.', 'info');
  }

  async function handleUnmute() {
    await api.unmuteAlarm();
    await refreshAll(month);
    notify('Alarm batas harian diaktifkan kembali.', 'success');
  }

  async function handleSyncNow() {
    setSyncing(true);
    try {
      const res = await api.syncTwoWay();
      await refreshAll(month);
      if (res.mode === 'pull' && !res.pushedBackfill) {
        notify(`Sinkron selesai: ${res.imported?.Dompet || 0} dompet, ${res.imported?.Transaksi || 0} transaksi, ${res.imported?.Tagihan || 0} tagihan, ${res.imported?.Target_Tabungan || 0} target.`, 'success');
      } else {
        notify(`Data dari perangkat ini berhasil dikirim ke Google Sheets (${res.counts?.Transaksi ?? res.imported?.Transaksi ?? 0} transaksi, ${res.imported?.Tagihan ?? billsData?.bills?.length ?? 0} tagihan).`, 'success');
      }
    } catch (err) {
      await refreshAll(month);
      notify(err?.message || 'Sinkronisasi ke Google Sheets gagal.', 'error');
    } finally {
      setSyncing(false);
    }
  }

  async function handlePullSheets() {
    setSyncing(true);
    try {
      const res = await api.pullSheets();
      await refreshAll(month);
      notify(`Berhasil menarik ${res.imported?.Transaksi || 0} transaksi dari Google Sheets.`, 'success');
    } catch (err) {
      notify(err?.message || 'Gagal menarik data dari Google Sheets.', 'error');
    } finally {
      setSyncing(false);
    }
  }

  async function handleLoadDemo() {
    await api.loadDemo();
    await refreshAll(month);
    notify('Data contoh berhasil dimuat untuk simulasi.', 'success');
  }

  async function handleClearDemo() {
    await api.clearDemo();
    await refreshAll(month);
    notify('Seluruh data contoh telah dibersihkan.', 'success');
  }

  async function handleExportFullBackup() {
    const snapshot = await api.exportFullBackup();
    const json = JSON.stringify(snapshot, null, 2);
    const blob = new Blob([json], { type: 'application/json;charset=utf-8;' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `rumy-wallet-backup-${getTodayDate()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    notify(`Backup lengkap diunduh (${snapshot.data?.transactions?.length || 0} transaksi, ${snapshot.data?.accounts?.length || 0} dompet).`, 'success');
  }

  async function handleRestoreFullBackup(rawBackup) {
    const res = await api.restoreFullBackup(rawBackup);
    await refreshAll(month);
    notify(
      `Pemulihan berhasil: ${res.restored?.accounts || 0} dompet, ${res.restored?.transactions || 0} transaksi, ${res.restored?.budgets || 0} anggaran, ${res.restored?.goals || 0} target.`,
      'success'
    );
  }

  async function handleRestoreCheckpoint() {
    const res = await api.restoreLatestCheckpoint();
    await refreshAll(month);
    notify(
      `Checkpoint dipulihkan (${res.counts?.accounts || 0} dompet, ${res.counts?.transactions || 0} transaksi).`,
      'success'
    );
  }

  async function handleConfirmResetAll() {
    setResetting(true);
    try {
      await api.resetAllData();
      setResetModalOpen(false);
      await refreshAll(month);
      notify('Seluruh data dompet, transaksi, tagihan, anggaran, dan target berhasil direset.', 'success');
    } catch (err) {
      notify(err?.message || 'Gagal mereset data.', 'error');
    } finally {
      setResetting(false);
    }
  }

  if (!unlocked) {
    return (
      <MotionConfig reducedMotion="user">
        <SecurityGate
          pairToken={pairToken}
          lockMessage={lockMessage}
          onClearPairToken={() => setPairToken('')}
          onUnlocked={() => {
            setLockMessage('');
            setUnlocked(true);
          }}
        />
      </MotionConfig>
    );
  }

  const activeHistoryAccount = historyAccount
    ? (accounts.find((a) => a.id === historyAccount.id) || historyAccount)
    : null;
  const unpaidBillsCount = Array.isArray(billsData?.bills)
    ? billsData.bills.filter((b) => !b.is_paid).length
    : 0;

  return (
    <MotionConfig reducedMotion="user">
      <AppShell
        activeTab={activeTab}
        activeView={activeView}
        onSelectTab={setActiveTab}
        onSelectView={setActiveView}
        onOpenQuickLog={handleOpenQuickLog}
        onOpenImport={() => setImportModalOpen(true)}
        onAddAccount={() => setAccountModalState({ open: true, editingAccount: null, defaultOwner: '' })}
        onSetupCoupleWallets={handleSetupCoupleWallets}
        dailyBudget={dailyBudget}
        settings={settings}
        transactionsCount={transactions.length}
        unpaidBillsCount={unpaidBillsCount}
        onClearDemo={handleClearDemo}
        onSyncNow={handleSyncNow}
        onLockNow={() => handleLockNow('Aplikasi dikunci secara manual.')}
        syncing={syncing}
        isOnline={isOnline}
        hasPendingSync={Boolean(syncDiagnostics?.hasPendingChanges)}
      >
        {loading ? (
          <LoadingState />
        ) : loadError ? (
          <ErrorState message={loadError} onRetry={() => refreshAll(month)} />
        ) : (
          <AnimatePresence mode="wait">
            <motion.div
              key={`${activeTab}-${activeView}`}
              initial={{ opacity: 0, y: 8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -6 }}
              transition={{ duration: 0.16 }}
            >
              {activeTab !== 'settings' && (
                <WalletPage
                  activeView={activeView}
                  onSelectView={setActiveView}
                  accounts={accounts}
                  accountSummary={accountSummary}
                  transactions={transactions}
                  dailyBudget={dailyBudget}
                  insights={insightsData}
                  insightsFilter={insightsFilter}
                  onChangeInsightsFilter={setInsightsFilter}
                  month={month}
                  onChangeMonth={(nextM) => {
                    setMonth(nextM);
                    setInsightsFilter((prev) => ({ ...prev, month: nextM, year: nextM.slice(0, 4) }));
                  }}
                  budgetData={budgetData}
                  goalsData={goalsData}
                  billsData={billsData}
                  settings={settings}
                  theme={theme}
                  hideBalances={hideBalances}
                  onToggleHide={() => setHideBalances((v) => !v)}
                  onAddAccount={(ownerName = '') => setAccountModalState({ open: true, editingAccount: null, defaultOwner: ownerName })}
                  onEditAccount={(acc) => setAccountModalState({ open: true, editingAccount: acc, defaultOwner: acc.owner || '' })}
                  onViewWalletHistory={(acc) => setHistoryAccount(acc)}
                  onSetupCoupleWallets={handleSetupCoupleWallets}
                  onOpenQuickLog={handleOpenQuickLog}
                  onOpenImport={() => setImportModalOpen(true)}
                  onEditTransaction={handleEditTransaction}
                  onDeleteTransaction={handleDeleteTransaction}
                  onCleanupAudit={handleCleanupAudit}
                  onReconcileWalletBalance={handleReconcileWalletBalance}
                  onConvertToTransfer={async (tx, targetAccountId) => {
                    await handleSubmitTransaction(
                      {
                        type: 'transfer',
                        amount: Number(tx.amount),
                        category: 'Transfer Saldo',
                        account_id: tx.account_id,
                        to_account_id: targetAccountId,
                        occurred_date: tx.occurred_date,
                        note: tx.note || ''
                      },
                      tx.id
                    );
                  }}
                  onAddCustomCategory={handleAddCustomCategory}
                  onSaveBudget={handleSaveBudget}
                  onDeleteBudget={handleDeleteBudget}
                  onCreateGoal={handleCreateGoal}
                  onUpdateGoal={handleUpdateGoal}
                  onContributeGoal={handleContributeGoal}
                  onDeleteGoal={handleDeleteGoal}
                  onCreateBill={handleCreateBill}
                  onPayBill={handlePayBill}
                  onDeleteBill={handleDeleteBill}
                  onNavigate={setActiveTab}
                  onSyncNow={handleSyncNow}
                  syncing={syncing}
                  isOnline={isOnline}
                  hasPendingSync={Boolean(syncDiagnostics?.hasPendingChanges)}
                  onTestAlarm={() => handleTestAlarm()}
                  onMuteToday={handleMuteToday}
                  onUnmute={handleUnmute}
                  onLoadDemo={handleLoadDemo}
                  onRequestResetAll={() => setResetModalOpen(true)}
                />
              )}

              {activeTab === 'settings' && (
                <Suspense fallback={<LoadingState label="Memuat halaman pengaturan..." />}>
                  <SettingsPage
                    settings={settings}
                    transactions={transactions}
                    alarms={alarms}
                    onSaveSettings={handleSaveSettings}
                    onAddCustomCategory={handleAddCustomCategory}
                    onRemoveCustomCategory={handleRemoveCustomCategory}
                    onSetupCoupleWallets={handleSetupCoupleWallets}
                    onTestAlarm={handleTestAlarm}
                    onSyncNow={handleSyncNow}
                    onPullSheets={handlePullSheets}
                    onLoadDemo={handleLoadDemo}
                    onClearDemo={handleClearDemo}
                    onExportFullBackup={handleExportFullBackup}
                    onRestoreFullBackup={handleRestoreFullBackup}
                    onRestoreCheckpoint={handleRestoreCheckpoint}
                    syncDiagnostics={syncDiagnostics}
                    onRequestResetAll={() => setResetModalOpen(true)}
                    onNotify={notify}
                  />
                </Suspense>
              )}
            </motion.div>
          </AnimatePresence>
        )}
      </AppShell>

      <QuickLogModal
        open={quickLogState.open}
        initialType={quickLogState.type}
        defaultAccountId={quickLogState.defaultAccountId}
        editingTx={quickLogState.editingTx}
        accounts={accounts}
        dailyBudget={dailyBudget}
        settings={settings}
        onAddCustomCategory={handleAddCustomCategory}
        onClose={() => setQuickLogState((s) => ({ ...s, open: false, defaultAccountId: '', editingTx: null }))}
        onSubmit={handleSubmitTransaction}
      />

      <AccountModal
        open={accountModalState.open}
        editingAccount={accountModalState.editingAccount}
        defaultOwner={accountModalState.defaultOwner}
        settings={settings}
        accounts={accounts}
        onClose={() => setAccountModalState({ open: false, editingAccount: null, defaultOwner: '' })}
        onSave={handleSaveAccount}
        onDelete={handleDeleteAccount}
      />

      <Suspense fallback={null}>
        {importModalOpen && (
          <MutationImportModal
            open={importModalOpen}
            accounts={accounts}
            existingTransactions={transactions}
            settings={settings}
            onClose={() => setImportModalOpen(false)}
            onImportBatch={handleImportMutationsBatch}
          />
        )}

        {activeHistoryAccount && (
          <WalletDetailSheet
            account={activeHistoryAccount}
            accounts={accounts}
            transactions={transactions}
            initialMonth={month}
            hideBalances={hideBalances}
            onClose={() => setHistoryAccount(null)}
            onEditAccount={(acc) => setAccountModalState({ open: true, editingAccount: acc, defaultOwner: acc.owner || '' })}
            onEditTransaction={(tx) => handleEditTransaction(tx)}
            onDeleteTransaction={handleDeleteTransaction}
            onOpenTransfer={(accId) => handleOpenQuickLog('transfer', accId)}
            onOpenAddTx={(accId) => handleOpenQuickLog('expense', accId)}
            onOpenImport={() => setImportModalOpen(true)}
          />
        )}

        {alarmModalOpen && (
          <DailyAlarmModal
            open={alarmModalOpen}
            dailyBudget={dailyBudget}
            onClose={() => {
              stopAlarmSound();
              setAlarmModalOpen(false);
            }}
            onMuteToday={handleMuteToday}
            onOpenSettings={() => {
              stopAlarmSound();
              setAlarmModalOpen(false);
              setActiveTab('settings');
            }}
          />
        )}
      </Suspense>

      <Modal
        open={resetModalOpen}
        onClose={() => setResetModalOpen(false)}
        title="Reset Semua Data?"
        subtitle="Tindakan ini akan menghapus seluruh dompet, transaksi, jadwal cicilan/tagihan, anggaran, dan target tabungan yang ada."
        maxWidth="max-w-md"
      >
        <div className="space-y-4">
          <div
            className="rounded-2xl p-3.5 border text-xs leading-relaxed"
            style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }}
          >
            Semua catatan keuangan yang ada akan dikosongkan dan langsung disinkronkan ke Google Spreadsheet jika sinkronisasi otomatis aktif. Pastikan Anda sudah yakin sebelum melanjutkan.
          </div>
          <div className="flex items-center justify-end gap-2">
            <button
              type="button"
              onClick={() => setResetModalOpen(false)}
              className="min-h-10 px-4 rounded-xl text-xs sm:text-sm font-semibold border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              Batal
            </button>
            <button
              type="button"
              disabled={resetting}
              onClick={handleConfirmResetAll}
              className="min-h-10 px-4 rounded-xl text-xs sm:text-sm font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--danger)' }}
            >
              {resetting ? 'Mereset...' : 'Ya, Hapus Semua Data'}
            </button>
          </div>
        </div>
      </Modal>

      {/* PWA Update Available Banner */}
      {swUpdateReg && (
        <div
          role="status"
          className="fixed bottom-24 sm:bottom-6 right-4 z-[70] max-w-sm rounded-2xl px-4 py-3 border flex items-center justify-between gap-3"
          style={{
            backgroundColor: 'var(--bg-surface)',
            borderColor: 'var(--sage-600)',
            color: 'var(--text-primary)',
            boxShadow: 'var(--shadow-lift)'
          }}
        >
          <span className="text-xs font-semibold">Pembaruan aplikasi tersedia.</span>
          <button
            type="button"
            onClick={() => {
              const waiting = swUpdateReg?.waiting;
              if (waiting) {
                navigator.serviceWorker?.addEventListener('controllerchange', () => window.location.reload(), { once: true });
                waiting.postMessage({ type: 'SKIP_WAITING' });
              } else {
                window.location.reload();
              }
            }}
            className="min-h-9 px-3 py-1.5 rounded-xl text-xs font-bold text-white shrink-0"
            style={{ backgroundColor: 'var(--sage-btn)' }}
          >
            Muat Ulang
          </button>
        </div>
      )}

      {/* Accessible Status Toast */}
      <AnimatePresence>
        {toast && (
          <motion.div
            role="status"
            aria-live="polite"
            initial={{ opacity: 0, y: -14 }}
            animate={{ opacity: 1, y: 0 }}
            exit={{ opacity: 0, y: -12 }}
            className="fixed top-4 right-4 z-[70] max-w-sm rounded-2xl px-4 py-3 border flex items-center justify-between gap-3"
            style={{
              backgroundColor:
                toast.tone === 'error'
                  ? 'var(--danger-bg)'
                  : toast.tone === 'warning'
                    ? 'var(--warning-bg)'
                    : 'var(--bg-surface)',
              borderColor:
                toast.tone === 'error'
                  ? 'var(--danger)'
                  : toast.tone === 'warning'
                    ? 'var(--warning)'
                    : 'var(--sage-600)',
              color:
                toast.tone === 'error'
                  ? 'var(--danger-ink)'
                  : toast.tone === 'warning'
                    ? 'var(--warning-ink)'
                    : 'var(--text-primary)',
              boxShadow: 'var(--shadow-lift)'
            }}
          >
            <span className="text-xs sm:text-sm font-semibold">{toast.message}</span>
            <button
              type="button"
              onClick={() => setToast(null)}
              aria-label="Tutup notifikasi"
              className="min-w-8 min-h-8 flex items-center justify-center rounded-lg"
            >
              <CloseIcon size={15} />
            </button>
          </motion.div>
        )}
      </AnimatePresence>
    </MotionConfig>
  );
}
