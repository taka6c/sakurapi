import { useState, useEffect, useRef } from 'react';
import { motion } from 'framer-motion';
import { api } from '../lib/api.js';
import {
  DEFAULT_WALLET_OWNERS,
  EXPENSE_CATEGORIES,
  INCOME_CATEGORIES,
  exportTransactionsToCsv,
  formatRp,
  getWalletOwners
} from '../lib/formatters.js';
import {
  changeVaultPassphrase,
  createEncryptedPairingLink,
  generateRandomAccessToken,
  getInMemorySecrets,
  isVaultUnlocked
} from '../lib/securityVault.js';
import { BellAlarmIcon, CheckIcon, CloseIcon, CopyIcon, DownloadIcon, KeyIcon, LockIcon, PlusIcon, SyncIcon } from '../components/Icons.jsx';
import { clearErrorLogs, formatErrorLogsReport, getErrorLogs } from '../lib/errorTracker.js';

const QUICK_CUSTOM_PRESETS = [
  'Cicilan Motor Leasing',
  'Cicilan Mobil',
  'Cicilan KPR',
  'Paylater & Pinjaman',
  'Asuransi & BPJS',
  'Zakat & Infaq',
  'Langganan Digital'
];

export default function SettingsPage({
  settings,
  transactions = [],
  alarms = [],
  onSaveSettings,
  onAddCustomCategory,
  onRemoveCustomCategory,
  onSetupCoupleWallets,
  onTestAlarm,
  onSyncNow,
  onPullSheets,
  onLoadDemo,
  onClearDemo,
  onExportFullBackup,
  onRestoreFullBackup,
  onRestoreCheckpoint,
  syncDiagnostics = null,
  onRequestResetAll,
  onNotify
}) {
  const [newCategoryInput, setNewCategoryInput] = useState('');
  const [newCategoryType, setNewCategoryType] = useState('expense');
  const [newOwnerName, setNewOwnerName] = useState('');
  const [walletOwners, setWalletOwners] = useState(() => getWalletOwners(settings));
  const [profileName, setProfileName] = useState(settings?.profile_name || 'Taka & Salsa');
  const [profileInitials, setProfileInitials] = useState(settings?.profile_initials || 'TS');
  const [profileAvatar, setProfileAvatar] = useState(settings?.profile_avatar || '');

  const [dailyLimit, setDailyLimit] = useState(String(settings?.daily_budget_limit ?? 150000));
  const [alarmEnabled, setAlarmEnabled] = useState(Boolean(settings?.daily_alarm_enabled));
  const [warning80, setWarning80] = useState(Boolean(settings?.daily_alarm_warning_80));
  const [alarmSound, setAlarmSound] = useState(settings?.daily_alarm_sound || 'chime');
  const [alarmVolume, setAlarmVolume] = useState(String(settings?.daily_alarm_volume ?? 0.8));

  const [sheetsMode, setSheetsMode] = useState(settings?.sheets_mode || 'none');
  const [webhookUrl, setWebhookUrl] = useState(settings?.sheets_webhook_url || '');
  const [spreadsheetId, setSpreadsheetId] = useState(settings?.sheets_spreadsheet_id || '');
  const [serviceEmail, setServiceEmail] = useState(settings?.sheets_service_email || '');
  const [privateKey, setPrivateKey] = useState('');
  const [autoSync, setAutoSync] = useState(Boolean(settings?.sheets_auto_sync));

  const [appsScriptCode, setAppsScriptCode] = useState('');
  const [showScript, setShowScript] = useState(false);
  const [copied, setCopied] = useState(false);

  // Security & Pairing controls
  const [apiTokenInput, setApiTokenInput] = useState(() => (isVaultUnlocked() ? getInMemorySecrets().apiToken : ''));
  const [showApiToken, setShowApiToken] = useState(false);
  const [savingToken, setSavingToken] = useState(false);
  const [pairPassphrase, setPairPassphrase] = useState('');
  const [pairingLink, setPairingLink] = useState('');
  const [copiedPairing, setCopiedPairing] = useState(false);
  const [oldPassInput, setOldPassInput] = useState('');
  const [newPassInput, setNewPassInput] = useState('');
  const [confirmNewPassInput, setConfirmNewPassInput] = useState('');
  const [changingPass, setChangingPass] = useState(false);

  // Backup / Restore & Diagnostic Error Logs
  const [pendingRestore, setPendingRestore] = useState(null);
  const [restoringBackup, setRestoringBackup] = useState(false);
  const [restoringCheckpoint, setRestoringCheckpoint] = useState(false);
  const [diagnosticLogs, setDiagnosticLogs] = useState(() => getErrorLogs());
  const [copiedLogs, setCopiedLogs] = useState(false);

  const [saving, setSaving] = useState(false);
  const [savingDaily, setSavingDaily] = useState(false);
  const formDirtyRef = useRef(false);
  const [testingSheets, setTestingSheets] = useState(false);
  const [sheetsTestMsg, setSheetsTestMsg] = useState('');
  const [notifPerm, setNotifPerm] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  useEffect(() => {
    if (!settings || formDirtyRef.current) return;
    setProfileName(settings.profile_name || 'Taka & Salsa');
    setProfileInitials(settings.profile_initials || 'TS');
    setProfileAvatar(settings.profile_avatar || '');
    setWalletOwners(getWalletOwners(settings));
    setDailyLimit(String(settings.daily_budget_limit ?? 150000));
    setAlarmEnabled(Boolean(settings.daily_alarm_enabled));
    setWarning80(Boolean(settings.daily_alarm_warning_80));
    setAlarmSound(settings.daily_alarm_sound || 'chime');
    setAlarmVolume(String(settings.daily_alarm_volume ?? 0.8));
    setSheetsMode(settings.sheets_mode || 'none');
    setWebhookUrl(settings.sheets_webhook_url || '');
    setSpreadsheetId(settings.sheets_spreadsheet_id || '');
    setServiceEmail(settings.sheets_service_email || '');
    setAutoSync(Boolean(settings.sheets_auto_sync));
  }, [settings]);

  async function handleAvatarUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 5 * 1024 * 1024) {
      onNotify('Ukuran file foto mentah maksimal 5 MB.', 'error');
      return;
    }
    try {
      const dataUrl = await new Promise((resolve, reject) => {
        const img = new Image();
        const objectUrl = URL.createObjectURL(file);
        img.onload = () => {
          URL.revokeObjectURL(objectUrl);
          const maxDim = 256;
          const scale = Math.min(1, maxDim / Math.max(img.width || 1, img.height || 1));
          const canvas = document.createElement('canvas');
          canvas.width = Math.max(1, Math.round((img.width || 256) * scale));
          canvas.height = Math.max(1, Math.round((img.height || 256) * scale));
          const ctx = canvas.getContext('2d');
          ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
          resolve(canvas.toDataURL('image/jpeg', 0.78));
        };
        img.onerror = () => {
          URL.revokeObjectURL(objectUrl);
          reject(new Error('Gagal memproses gambar.'));
        };
        img.src = objectUrl;
      });
      formDirtyRef.current = true;
      setProfileAvatar(dataUrl);
      onNotify('Foto profil dikompresi otomatis agar brankas lokal tetap ringan.', 'info');
    } catch {
      onNotify('Gagal membaca file gambar.', 'error');
    }
  }

  async function handleSaveDailyOnly() {
    setSavingDaily(true);
    try {
      await onSaveSettings({
        daily_budget_limit: Math.max(0, Number(dailyLimit) || 0),
        daily_alarm_enabled: alarmEnabled,
        daily_alarm_warning_80: warning80,
        daily_alarm_sound: alarmSound,
        daily_alarm_volume: Number(alarmVolume) || 0.8
      });
      formDirtyRef.current = false;
      onNotify('Batas belanja harian dan pengaturan alarm berhasil disimpan.', 'success');
    } catch (err) {
      onNotify(err?.message || 'Gagal menyimpan batas harian.', 'error');
    } finally {
      setSavingDaily(false);
    }
  }

  async function handleSaveAll(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        profile_name: profileName.trim() || 'Taka & Salsa',
        profile_initials: (profileInitials.trim() || 'TS').slice(0, 4).toUpperCase(),
        profile_avatar: profileAvatar,
        wallet_owners: walletOwners.length > 0 ? walletOwners : DEFAULT_WALLET_OWNERS,
        daily_budget_limit: Math.max(0, Number(dailyLimit) || 0),
        daily_alarm_enabled: alarmEnabled,
        daily_alarm_warning_80: warning80,
        daily_alarm_sound: alarmSound,
        daily_alarm_volume: Number(alarmVolume) || 0.8,
        sheets_mode: sheetsMode,
        sheets_webhook_url: webhookUrl.trim(),
        sheets_spreadsheet_id: spreadsheetId.trim(),
        sheets_service_email: serviceEmail.trim(),
        ...(privateKey.trim() ? { sheets_private_key: privateKey.trim() } : {}),
        sheets_auto_sync: autoSync
      });
      formDirtyRef.current = false;
      setPrivateKey('');
      onNotify('Semua pengaturan berhasil disimpan.', 'success');
    } catch (err) {
      onNotify(err?.message || 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleSaveSecurityToken() {
    const clean = apiTokenInput.trim();
    if (!clean) {
      onNotify('Token Rahasia Apps Script tidak boleh kosong.', 'error');
      return;
    }
    setSavingToken(true);
    try {
      await onSaveSettings({
        sheets_webhook_url: webhookUrl.trim(),
        sheets_api_token: clean
      });
      const res = await api.getAppsScript();
      setAppsScriptCode(res.script || '');
      onNotify('Token Rahasia disimpan & disuntikkan ke template Code.gs. Jangan lupa Deploy versi baru di Apps Script.', 'success');
    } catch (err) {
      onNotify(err?.message || 'Gagal menyimpan Token Rahasia.', 'error');
    } finally {
      setSavingToken(false);
    }
  }

  async function handleGeneratePairingLink() {
    if (!webhookUrl.trim()) {
      onNotify('Isi URL Web App Google Apps Script terlebih dahulu sebelum membuat link pairing.', 'error');
      return;
    }
    const cleanToken = apiTokenInput.trim();
    if (!cleanToken) {
      onNotify('Token Rahasia wajib diisi sebelum membuat link pairing.', 'error');
      return;
    }
    if (pairPassphrase.length < 4) {
      onNotify('Masukkan Passphrase minimal 4 karakter untuk mengenkripsi link pairing.', 'error');
      return;
    }
    try {
      const link = await createEncryptedPairingLink({
        passphrase: pairPassphrase,
        webhookUrl: webhookUrl.trim(),
        apiToken: cleanToken
      });
      setPairingLink(link);
      await navigator.clipboard.writeText(link);
      setCopiedPairing(true);
      setTimeout(() => setCopiedPairing(false), 2500);
      onNotify('Link Pairing terenkripsi disalin! Buka link ini di HP/PC lain lalu masukkan Passphrase.', 'success');
    } catch (err) {
      onNotify(err?.message || 'Gagal membuat link pairing.', 'error');
    }
  }

  async function handleChangePassphrase() {
    if (!oldPassInput || newPassInput.length < 4) {
      onNotify('Masukkan Passphrase lama dan Passphrase baru minimal 4 karakter.', 'error');
      return;
    }
    if (newPassInput !== confirmNewPassInput) {
      onNotify('Konfirmasi Passphrase baru tidak cocok.', 'error');
      return;
    }
    setChangingPass(true);
    try {
      await changeVaultPassphrase(oldPassInput, newPassInput);
      setOldPassInput('');
      setNewPassInput('');
      setConfirmNewPassInput('');
      onNotify('Passphrase brankas lokal berhasil diperbarui.', 'success');
    } catch (err) {
      onNotify(err?.message || 'Gagal mengubah Passphrase.', 'error');
    } finally {
      setChangingPass(false);
    }
  }

  async function handleShowAppsScript() {
    try {
      const res = await api.getAppsScript();
      setAppsScriptCode(res.script || '');
    } catch (err) {
      onNotify(err?.message || 'Gagal memuat kode Code.gs.', 'error');
      return;
    }
    setShowScript((s) => !s);
  }

  async function handleCopyScript() {
    const res = await api.getAppsScript();
    const scriptText = res.script || appsScriptCode || '';
    setAppsScriptCode(scriptText);
    await navigator.clipboard.writeText(scriptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onNotify('Kode Google Apps Script (dengan Token Rahasia Anda) disalin ke clipboard.', 'success');
  }

  async function handleTestSheets() {
    setTestingSheets(true);
    setSheetsTestMsg('');
    try {
      const res = await api.testSheets({
        sheets_mode: sheetsMode,
        sheets_webhook_url: webhookUrl.trim(),
        sheets_spreadsheet_id: spreadsheetId.trim(),
        sheets_service_email: serviceEmail.trim(),
        ...(privateKey.trim() ? { sheets_private_key: privateKey.trim() } : {})
      });
      setSheetsTestMsg(res.message || 'Koneksi berhasil.');
      onNotify(res.message || 'Terhubung ke Google Spreadsheet.', 'success');
    } catch (err) {
      setSheetsTestMsg(err?.message || 'Koneksi gagal.');
      onNotify(err?.message || 'Koneksi ke Google Spreadsheet gagal.', 'error');
    } finally {
      setTestingSheets(false);
    }
  }

  async function handleRequestBrowserNotification() {
    if (typeof window === 'undefined' || !('Notification' in window)) return;
    const perm = await Notification.requestPermission();
    setNotifPerm(perm);
    if (perm === 'granted') {
      onNotify('Notifikasi browser aktif untuk alarm budget harian.', 'success');
    }
  }

  return (
    <form onSubmit={handleSaveAll} className="space-y-5">
      {/* Section 1: Profil & Tampilan */}
      <section
        aria-label="Profil dan tampilan"
        className="rounded-3xl p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
              Profil &amp; Identitas Dompet
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Atur nama tampilan serta foto profil dompet pasangan Anda
            </p>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div className="sm:col-span-2">
            <label htmlFor="set-name" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Nama Tampilan
            </label>
            <input
              id="set-name"
              type="text"
              value={profileName}
              onChange={(e) => setProfileName(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
          <div>
            <label htmlFor="set-initials" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Inisial Dompet (2 Huruf)
            </label>
            <input
              id="set-initials"
              type="text"
              maxLength={4}
              value={profileInitials}
              onChange={(e) => setProfileInitials(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-bold uppercase"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-3">
          <div>
            <label htmlFor="set-avatar" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Unggah Foto Profil (Opsional, maks 350 KB)
            </label>
            <input
              id="set-avatar"
              type="file"
              accept="image/*"
              onChange={handleAvatarUpload}
              className="text-xs file:mr-3 file:py-2 file:px-3 file:rounded-xl file:border-0 file:font-semibold file:bg-[var(--sage-btn)] file:text-white"
            />
          </div>
          {profileAvatar && (
            <button
              type="button"
              onClick={() => setProfileAvatar('')}
              className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-semibold border"
              style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }}
            >
              Hapus Foto
            </button>
          )}
        </div>
      </section>

      {/* Section 1A: Daftar Pemilik Dompet Pasangan (Taka, Salsa, Bersama) */}
      <section
        aria-label="Pemilik dompet pasangan"
        className="rounded-3xl p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
              Pemilik Dompet &amp; Pasangan (Atas Nama)
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Atur daftar nama pemilik dompet agar masing-masing orang bisa memiliki rekening BCA, SeaBank, GoPay, DANA, serta Cash Tunai terpisah
            </p>
          </div>

          <button
            type="button"
            onClick={() => onSetupCoupleWallets && onSetupCoupleWallets(walletOwners.filter((o) => o.toLowerCase() !== 'bersama'))}
            className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--sage-btn)' }}
          >
            + Buat Paket Rekening &amp; Cash Pasangan
          </button>
        </div>

        <div className="flex flex-wrap gap-2">
          {walletOwners.map((person) => (
            <span
              key={person}
              className="inline-flex items-center gap-2 pl-3.5 pr-2 py-1.5 rounded-xl text-xs sm:text-sm font-bold border"
              style={{ backgroundColor: 'var(--sage-soft)', borderColor: 'var(--sage-600)', color: 'var(--text-primary)' }}
            >
              <span>{person}</span>
              {walletOwners.length > 1 && (
                <button
                  type="button"
                  onClick={async () => {
                    const next = walletOwners.filter((p) => p !== person);
                    setWalletOwners(next);
                    await onSaveSettings({ wallet_owners: next });
                    onNotify(`Nama pemilik "${person}" dihapus dari daftar pilihan.`, 'info');
                  }}
                  aria-label={`Hapus pemilik ${person}`}
                  className="w-6 h-6 rounded-lg flex items-center justify-center hover:bg-black/10"
                >
                  <CloseIcon size={13} />
                </button>
              )}
            </span>
          ))}
        </div>

        <div className="flex flex-wrap items-center gap-2.5">
          <label htmlFor="new-owner-input" className="sr-only">Nama pemilik dompet baru</label>
          <input
            id="new-owner-input"
            type="text"
            maxLength={40}
            placeholder="Tambah nama pemilik dompet (contoh: Taka, Salsa, Bersama)"
            value={newOwnerName}
            onChange={(e) => setNewOwnerName(e.target.value)}
            className="flex-1 min-w-[220px] min-h-11 px-3.5 rounded-xl border text-sm font-medium"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          />
          <button
            type="button"
            onClick={async () => {
              const clean = newOwnerName.trim();
              if (!clean) return;
              if (walletOwners.some((o) => o.toLowerCase() === clean.toLowerCase())) {
                onNotify(`Nama "${clean}" sudah terdaftar.`, 'info');
                return;
              }
              const next = [...walletOwners, clean];
              setWalletOwners(next);
              setNewOwnerName('');
              await onSaveSettings({ wallet_owners: next });
              onNotify(`Nama pemilik "${clean}" berhasil ditambahkan.`, 'success');
            }}
            className="min-h-11 px-4 py-2 rounded-xl text-xs sm:text-sm font-bold border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            + Tambah Nama Orang
          </button>
        </div>
      </section>

      {/* Section 1B: Setup Manual Kategori Pengeluaran & Pemasukan */}
      <section
        aria-label="Setup manual kategori pengeluaran dan pemasukan"
        className="rounded-3xl p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
            Kategori Pengeluaran &amp; Pemasukan (Setup Manual)
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Tambahkan kategori khusus sesuai kebutuhan Anda seperti Cicilan di Leasing, KPR, Paylater, atau sumber pemasukan baru
          </p>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-end">
          <div className="sm:col-span-3">
            <label htmlFor="custom-cat-type" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Jenis Kategori
            </label>
            <select
              id="custom-cat-type"
              value={newCategoryType}
              onChange={(e) => setNewCategoryType(e.target.value)}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <option value="expense">Pengeluaran</option>
              <option value="income">Pemasukan</option>
            </select>
          </div>

          <div className="sm:col-span-6">
            <label htmlFor="custom-cat-name" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Nama Kategori Baru
            </label>
            <input
              id="custom-cat-name"
              type="text"
              maxLength={50}
              placeholder="Contoh: Cicilan Motor Leasing / FIF / Adira"
              value={newCategoryInput}
              onChange={(e) => setNewCategoryInput(e.target.value)}
              onKeyDown={(e) => {
                if (e.key === 'Enter') {
                  e.preventDefault();
                  if (newCategoryInput.trim() && onAddCustomCategory) {
                    onAddCustomCategory(newCategoryInput.trim(), newCategoryType);
                    setNewCategoryInput('');
                  }
                }
              }}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          <div className="sm:col-span-3">
            <motion.button
              type="button"
              whileTap={{ scale: 0.96 }}
              onClick={() => {
                if (!newCategoryInput.trim()) {
                  onNotify('Ketik nama kategori terlebih dahulu.', 'error');
                  return;
                }
                if (onAddCustomCategory) {
                  onAddCustomCategory(newCategoryInput.trim(), newCategoryType);
                  setNewCategoryInput('');
                }
              }}
              className="w-full min-h-11 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold text-white flex items-center justify-center gap-1.5"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              <PlusIcon size={16} />
              <span>Tambah Kategori</span>
            </motion.button>
          </div>
        </div>

        {/* 1-Click Preset Chips for Leasing & Installments */}
        <div>
          <p className="text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
            Tambah Cepat Kategori Cicilan &amp; Tagihan:
          </p>
          <div className="flex flex-wrap gap-2">
            {QUICK_CUSTOM_PRESETS.map((preset) => {
              const alreadyAdded = (settings?.custom_expense_categories || []).some(
                (c) => c.toLowerCase() === preset.toLowerCase()
              );
              return (
                <motion.button
                  key={preset}
                  type="button"
                  whileTap={{ scale: 0.95 }}
                  disabled={alreadyAdded}
                  onClick={() => onAddCustomCategory && onAddCustomCategory(preset, 'expense')}
                  className="min-h-9 px-3 py-1.5 rounded-xl text-xs font-semibold border transition-opacity disabled:opacity-50"
                  style={{
                    backgroundColor: alreadyAdded ? 'var(--sage-soft)' : 'var(--bg-subtle)',
                    borderColor: alreadyAdded ? 'var(--sage-600)' : 'var(--border-subtle)',
                    color: 'var(--text-primary)'
                  }}
                >
                  {alreadyAdded ? `Aktif: ${preset}` : `+ ${preset}`}
                </motion.button>
              );
            })}
          </div>
        </div>

        {/* Active Custom Categories List */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
          <div>
            <p className="text-xs font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
              Daftar Kategori Pengeluaran Aktif
            </p>
            <div className="flex flex-wrap gap-1.5">
              {EXPENSE_CATEGORIES.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium border"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  {cat}
                </span>
              ))}
              {(settings?.custom_expense_categories || []).map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg text-xs font-bold border"
                  style={{ backgroundColor: 'var(--sage-soft)', borderColor: 'var(--sage-600)', color: 'var(--text-primary)' }}
                >
                  <span>{cat}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveCustomCategory && onRemoveCustomCategory(cat, 'expense')}
                    aria-label={`Hapus kategori kustom ${cat}`}
                    className="w-5 h-5 rounded-md flex items-center justify-center hover:bg-black/10"
                  >
                    <CloseIcon size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>

          <div>
            <p className="text-xs font-bold mb-2" style={{ color: 'var(--text-primary)' }}>
              Daftar Kategori Pemasukan Aktif
            </p>
            <div className="flex flex-wrap gap-1.5">
              {INCOME_CATEGORIES.map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center px-2.5 py-1 rounded-lg text-xs font-medium border"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                >
                  {cat}
                </span>
              ))}
              {(settings?.custom_income_categories || []).map((cat) => (
                <span
                  key={cat}
                  className="inline-flex items-center gap-1.5 pl-2.5 pr-1.5 py-1 rounded-lg text-xs font-bold border"
                  style={{ backgroundColor: 'var(--income-bg)', borderColor: 'var(--income)', color: 'var(--income)' }}
                >
                  <span>{cat}</span>
                  <button
                    type="button"
                    onClick={() => onRemoveCustomCategory && onRemoveCustomCategory(cat, 'income')}
                    aria-label={`Hapus kategori pemasukan ${cat}`}
                    className="w-5 h-5 rounded-md flex items-center justify-center hover:bg-black/10"
                  >
                    <CloseIcon size={12} />
                  </button>
                </span>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Section 2: Alarm Budget Harian */}
      <section
        aria-label="Pengaturan alarm batas budget harian"
        className="rounded-3xl p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-3">
            <span
              className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
              style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage-600)' }}
            >
              <BellAlarmIcon size={20} />
            </span>
            <div>
              <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
                Alarm Batas Budget Harian
              </h2>
              <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                Suara alarm dan peringatan muncul otomatis saat pengeluaran harian mencapai batas maksimal
              </p>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <button
              type="button"
              onClick={() => onTestAlarm(alarmSound, Number(alarmVolume))}
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              Uji Suara Alarm
            </button>
            <button
              type="button"
              disabled={savingDaily}
              onClick={handleSaveDailyOnly}
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {savingDaily ? 'Menyimpan...' : 'Simpan Batas Harian'}
            </button>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
          <div>
            <label htmlFor="set-daily-limit" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Batas Maksimal Harian (Rp)
            </label>
            <input
              id="set-daily-limit"
              type="number"
              min="0"
              step="any"
              value={dailyLimit}
              onChange={(e) => {
                formDirtyRef.current = true;
                setDailyLimit(e.target.value);
              }}
              className="w-full min-h-11 px-3.5 rounded-xl border text-base font-bold tabular-nums"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>

          <div>
            <label htmlFor="set-alarm-sound" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Nada Alarm
            </label>
            <select
              id="set-alarm-sound"
              value={alarmSound}
              onChange={(e) => {
                formDirtyRef.current = true;
                setAlarmSound(e.target.value);
              }}
              className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <option value="chime">Lonceng Lembut (Chime)</option>
              <option value="bell">Bel Meja (Bell)</option>
              <option value="alert">Alarm Tegas (Alert)</option>
            </select>
          </div>

          <div>
            <label htmlFor="set-alarm-vol" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
              Volume ({Math.round(Number(alarmVolume) * 100)}%)
            </label>
            <input
              id="set-alarm-vol"
              type="range"
              min="0.1"
              max="1"
              step="0.1"
              value={alarmVolume}
              onChange={(e) => {
                formDirtyRef.current = true;
                setAlarmVolume(e.target.value);
              }}
              className="w-full min-h-11 accent-[var(--sage-600)]"
            />
          </div>
        </div>

        <div className="flex flex-wrap gap-4 pt-1">
          <label htmlFor="set-alarm-on" className="inline-flex items-center gap-2.5 min-h-11 text-sm font-medium">
            <input
              id="set-alarm-on"
              type="checkbox"
              checked={alarmEnabled}
              onChange={(e) => {
                formDirtyRef.current = true;
                setAlarmEnabled(e.target.checked);
              }}
              className="w-5 h-5 accent-[var(--sage-600)]"
            />
            <span>Aktifkan alarm suara saat mencapai 100% batas harian</span>
          </label>

          <label htmlFor="set-warn-80" className="inline-flex items-center gap-2.5 min-h-11 text-sm font-medium">
            <input
              id="set-warn-80"
              type="checkbox"
              checked={warning80}
              onChange={(e) => {
                formDirtyRef.current = true;
                setWarning80(e.target.checked);
              }}
              className="w-5 h-5 accent-[var(--sage-600)]"
            />
            <span>Berikan tanda peringatan saat mencapai 80% batas harian</span>
          </label>
        </div>

        {notifPerm !== 'unsupported' && (
          <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Izin Notifikasi Browser/HP: <strong>{notifPerm === 'granted' ? 'Aktif' : notifPerm === 'denied' ? 'Diblokir oleh browser' : 'Belum diizinkan'}</strong>
            </p>
            {notifPerm !== 'granted' && notifPerm !== 'denied' && (
              <button
                type="button"
                onClick={handleRequestBrowserNotification}
                className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-semibold border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                Izinkan Notifikasi Perangkat
              </button>
            )}
          </div>
        )}

        {alarms.length > 0 && (
          <div className="pt-3 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
            <p className="text-xs font-semibold mb-2" style={{ color: 'var(--text-secondary)' }}>
              Riwayat Alarm Terakhir
            </p>
            <ul className="space-y-1.5 text-xs">
              {alarms.slice(0, 5).map((al) => (
                <li
                  key={al.id}
                  className="rounded-xl px-3 py-2 flex items-center justify-between gap-2 tabular-nums"
                  style={{ backgroundColor: 'var(--bg-subtle)' }}
                >
                  <span>Tanggal {al.triggered_date}</span>
                  <span style={{ color: 'var(--danger-ink)' }}>
                    Belanja {formatRp(al.spent_amount)} / Batas {formatRp(al.daily_limit)}
                  </span>
                </li>
              ))}
            </ul>
          </div>
        )}
      </section>

      {/* Section 3: Google Spreadsheet Sync */}
      <section
        aria-label="Sinkronisasi Google Spreadsheet"
        className="rounded-3xl p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
              Sinkronisasi Google Spreadsheet
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Simpan semua transaksi, dompet, anggaran, target, dan log alarm otomatis ke Google Sheets Anda
            </p>
          </div>
          {settings?.sheets_last_sync && (
            <span className="text-xs font-semibold px-3 py-1 rounded-xl" style={{ backgroundColor: 'var(--income-bg)', color: 'var(--income)' }}>
              Terakhir sync: {new Date(settings.sheets_last_sync).toLocaleString('id-ID')}
            </span>
          )}
        </div>

        <div>
          <label htmlFor="set-sheets-mode" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
            Metode Koneksi Google Spreadsheet
          </label>
          <select
            id="set-sheets-mode"
            value={sheetsMode}
            onChange={(e) => setSheetsMode(e.target.value)}
            className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <option value="none">Nonaktif (Hanya Database SQLite Lokal)</option>
            <option value="apps_script">Google Apps Script Webhook (Tercepat, tanpa Google Cloud)</option>
            <option value="sheets_api">Google Sheets API v4 (Service Account JSON)</option>
          </select>
        </div>

        {sheetsMode === 'apps_script' && (
          <div className="space-y-3 rounded-2xl p-4 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
            <div className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
              <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                Panduan Pasang 2 Menit (Tanpa Google Cloud):
              </p>
              <p>1. Buka Google Spreadsheet Anda lalu pilih menu <strong>Extensions -&gt; Apps Script</strong>.</p>
              <p>2. Klik <strong>Salin Kode Apps Script v2</strong> di bawah, ganti seluruh kode lama di editor, simpan (Ctrl+S), lalu klik <strong>Deploy -&gt; Manage deployments -&gt; ikon Edit -&gt; Version: New version -&gt; Deploy</strong>.</p>
              <p>3. Kembali ke RUMY WALLET lalu klik <strong>Sinkron</strong> agar 7 tab rapi &amp; berwarna (Ringkasan, Dompet, Transaksi, Tenggat_Tagihan, Anggaran, Target_Tabungan, Pengaturan_Alarm) langsung terbentuk.</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyScript}
                className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--sage-btn)' }}
              >
                {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                <span>{copied ? 'Script v2 Tersalin' : 'Salin Kode Apps Script v2'}</span>
              </button>
              <button
                type="button"
                onClick={handleShowAppsScript}
                className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-semibold border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {showScript ? 'Sembunyikan Kode' : 'Lihat Kode Apps Script v2'}
              </button>
            </div>

            {showScript && appsScriptCode && (
              <pre
                className="p-3 rounded-xl text-[11px] overflow-x-auto max-h-60 border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <code>{appsScriptCode}</code>
              </pre>
            )}

            <div>
              <label htmlFor="set-webhook" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                URL Web App Google Apps Script
              </label>
              <input
                id="set-webhook"
                type="url"
                placeholder="https://script.google.com/macros/s/.../exec"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>
        )}

        {sheetsMode === 'sheets_api' && (
          <div className="space-y-3 rounded-2xl p-4 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
            <div>
              <label htmlFor="set-ssid" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Spreadsheet ID (dari URL docs.google.com/spreadsheets/d/ID/edit)
              </label>
              <input
                id="set-ssid"
                type="text"
                placeholder="1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs74OgvE2upms"
                value={spreadsheetId}
                onChange={(e) => setSpreadsheetId(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label htmlFor="set-sa-email" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Service Account Email (Bagikan akses Editor spreadsheet ke email ini)
              </label>
              <input
                id="set-sa-email"
                type="email"
                placeholder="sakurapi@project-id.iam.gserviceaccount.com"
                value={serviceEmail}
                onChange={(e) => setServiceEmail(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label htmlFor="set-sa-key" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Private Key PEM {settings?.sheets_private_key_configured ? '(Sudah tersimpan; kosongkan jika tidak ingin mengubah)' : ''}
              </label>
              <textarea
                id="set-sa-key"
                rows={3}
                placeholder="-----BEGIN PRIVATE KEY-----..."
                value={privateKey}
                onChange={(e) => setPrivateKey(e.target.value)}
                className="w-full p-3 rounded-xl border text-xs font-mono"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>
          </div>
        )}

        {sheetsMode !== 'none' && (
          <div className="space-y-3">
            <label htmlFor="set-autosync" className="inline-flex items-center gap-2.5 min-h-11 text-sm font-medium">
              <input
                id="set-autosync"
                type="checkbox"
                checked={autoSync}
                onChange={(e) => setAutoSync(e.target.checked)}
                className="w-5 h-5 accent-[var(--sage-600)]"
              />
              <span>Sinkronkan otomatis setiap kali menambah, mengubah, atau menghapus data</span>
            </label>

            <div className="flex flex-wrap gap-2.5">
              <button
                type="button"
                onClick={handleTestSheets}
                disabled={testingSheets}
                className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {testingSheets ? 'Menguji...' : 'Tes Koneksi'}
              </button>
              <button
                type="button"
                onClick={onSyncNow}
                className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--sage-btn)' }}
              >
                <SyncIcon size={15} />
                <span>Kirim Semua Data ke Sheets</span>
              </button>
              <button
                type="button"
                onClick={onPullSheets}
                className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                Tarik Data dari Sheets
              </button>
            </div>

            {sheetsTestMsg && (
              <p className="text-xs font-semibold" style={{ color: 'var(--sage-600)' }}>
                {sheetsTestMsg}
              </p>
            )}
            {settings?.sheets_last_error && (
              <p className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
                Catatan sync terakhir: {settings.sheets_last_error}
              </p>
            )}
          </div>
        )}
      </section>

      {/* Primary Save Button */}
      <div className="flex justify-end">
        <button
          type="submit"
          disabled={saving}
          className="min-h-12 px-6 py-3 rounded-2xl text-sm font-bold text-white transition-opacity disabled:opacity-60"
          style={{ backgroundColor: 'var(--sage-btn)' }}
        >
          {saving ? 'Menyimpan Pengaturan...' : 'Simpan Semua Pengaturan'}
        </button>
      </div>

      {/* Section 3B: Keamanan Brankas, Token Apps Script, & Link Pairing Perangkat */}
      <section
        aria-label="Keamanan brankas dan sambungkan perangkat"
        className="rounded-3xl p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div className="flex items-center gap-3">
          <span
            className="w-10 h-10 rounded-2xl flex items-center justify-center shrink-0"
            style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage-600)' }}
          >
            <KeyIcon size={20} />
          </span>
          <div>
            <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
              Keamanan, Token Rahasia &amp; Pairing Perangkat (100% Gratis)
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Lindungi Google Apps Script dengan Token Rahasia dan hubungkan HP/PC lain memakai Link Pairing terenkripsi
            </p>
          </div>
        </div>

        {/* Access Token Control */}
        <div className="rounded-2xl p-4 border space-y-3" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
          <div className="flex flex-wrap items-center justify-between gap-2">
            <label htmlFor="sec-api-token" className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              Token Rahasia Apps Script (auth_token)
            </label>
            <div className="flex items-center gap-3 text-xs">
              <button
                type="button"
                onClick={() => setShowApiToken((v) => !v)}
                className="font-semibold"
                style={{ color: 'var(--text-secondary)' }}
              >
                {showApiToken ? 'Sembunyikan' : 'Tampilkan'}
              </button>
              <button
                type="button"
                onClick={() => setApiTokenInput(generateRandomAccessToken(24))}
                className="font-bold"
                style={{ color: 'var(--sage-600)' }}
              >
                Acak Token Baru
              </button>
            </div>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              id="sec-api-token"
              type={showApiToken ? 'text' : 'password'}
              value={apiTokenInput}
              onChange={(e) => setApiTokenInput(e.target.value)}
              placeholder="Masukkan atau acak Token Rahasia..."
              className="flex-1 min-w-[220px] min-h-11 px-3.5 rounded-xl border text-xs font-mono"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <button
              type="button"
              disabled={savingToken}
              onClick={handleSaveSecurityToken}
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {savingToken ? 'Menyimpan...' : 'Simpan Token'}
            </button>
          </div>
          <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
            Setelah menyimpan Token baru, klik <strong>Salin Kode Apps Script v2</strong> di atas dan pilih <strong>Deploy -&gt; New deployment</strong> di Google Apps Script agar endpoint lama mati.
          </p>
        </div>

        {/* Encrypted Cross-Device Pairing */}
        <div className="rounded-2xl p-4 border space-y-3" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
          <div>
            <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              Buat Link Pairing Terenkripsi untuk Android / iPhone / PC Lain
            </p>
            <p className="text-[11px] mt-0.5" style={{ color: 'var(--text-secondary)' }}>
              URL Spreadsheet &amp; Token Rahasia akan dikunci dengan AES-GCM-256 ke dalam URL `#pair=...` agar bisa dikirim aman tanpa membocorkan URL Anda.
            </p>
          </div>
          <div className="flex flex-wrap gap-2">
            <input
              type="password"
              aria-label="Passphrase untuk enkripsi link pairing"
              placeholder="Masukkan Passphrase untuk mengunci Link Pairing..."
              value={pairPassphrase}
              onChange={(e) => setPairPassphrase(e.target.value)}
              className="flex-1 min-w-[220px] min-h-11 px-3.5 rounded-xl border text-xs font-medium"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <button
              type="button"
              onClick={handleGeneratePairingLink}
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {copiedPairing ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
              <span>{copiedPairing ? 'Link Pairing Tersalin' : 'Buat & Salin Link Pairing'}</span>
            </button>
          </div>
          {pairingLink && (
            <input
              type="text"
              readOnly
              value={pairingLink}
              onFocus={(e) => e.target.select()}
              aria-label="Hasil Link Pairing terenkripsi"
              className="w-full min-h-10 px-3 rounded-xl border text-[11px] font-mono"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
            />
          )}
        </div>

        {/* Change Vault Passphrase */}
        <div className="rounded-2xl p-4 border space-y-3" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
          <div className="flex items-center gap-2">
            <LockIcon size={15} className="text-emerald-400" />
            <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
              Ubah Passphrase / PIN Brankas Perangkat Ini
            </p>
          </div>
          <div className="grid grid-cols-1 sm:grid-cols-3 gap-2">
            <input
              type="password"
              placeholder="Passphrase saat ini"
              value={oldPassInput}
              onChange={(e) => setOldPassInput(e.target.value)}
              className="min-h-11 px-3 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <input
              type="password"
              placeholder="Passphrase baru (min 4)"
              value={newPassInput}
              onChange={(e) => setNewPassInput(e.target.value)}
              className="min-h-11 px-3 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
            <input
              type="password"
              placeholder="Ulangi Passphrase baru"
              value={confirmNewPassInput}
              onChange={(e) => setConfirmNewPassInput(e.target.value)}
              className="min-h-11 px-3 rounded-xl border text-xs"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            />
          </div>
          <div className="flex justify-end">
            <button
              type="button"
              disabled={changingPass}
              onClick={handleChangePassphrase}
              className="min-h-10 px-4 py-1.5 rounded-xl text-xs font-bold border disabled:opacity-60"
              style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              {changingPass ? 'Memproses...' : 'Perbarui Passphrase'}
            </button>
          </div>
        </div>
      </section>

      {/* Section 4: Data, Simulasi & Install di Android / iPhone / PC */}
      <section
        aria-label="Manajemen data dan pemasangan perangkat"
        className="rounded-3xl p-5 sm:p-6 border space-y-4"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
      >
        <div>
          <h2 className="font-display font-bold text-lg" style={{ color: 'var(--text-primary)' }}>
            Data, Ekspor & Pasang di HP / PC
          </h2>
          <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
            Uji tampilan dengan data simulasi, unduh arsip CSV, atau pasang sebagai aplikasi di Android, iPhone, dan PC
          </p>
        </div>

        <div className="flex flex-wrap gap-2.5">
          <button
            type="button"
            onClick={onLoadDemo}
            className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            Muat Data Contoh (Simulasi)
          </button>
          <button
            type="button"
            onClick={onClearDemo}
            className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border"
            style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }}
          >
            Bersihkan Data Contoh
          </button>
          <button
            type="button"
            onClick={onRequestResetAll}
            className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border"
            style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }}
          >
            Reset Semua Data
          </button>
          <button
            type="button"
            onClick={() => {
              exportTransactionsToCsv(transactions, 'rumy-wallet-transaksi.csv');
              onNotify(`Berhasil mengekspor ${transactions.length} transaksi ke file CSV.`, 'success');
            }}
            className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <DownloadIcon size={15} />
            <span>Ekspor Transaksi (.csv)</span>
          </button>
          {onExportFullBackup && (
            <button
              type="button"
              onClick={onExportFullBackup}
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              <DownloadIcon size={15} />
              <span>Unduh Backup Lengkap (.json)</span>
            </button>
          )}
          {onRestoreFullBackup && (
            <label
              className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5 cursor-pointer"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              <span>Pulihkan dari Backup (.json)</span>
              <input
                type="file"
                accept="application/json,.json"
                className="sr-only"
                onChange={async (e) => {
                  const file = e.target.files?.[0];
                  e.target.value = '';
                  if (!file) return;
                  try {
                    const text = await file.text();
                    const parsed = JSON.parse(text);
                    const dataObj = parsed?.data || parsed;
                    if (!Array.isArray(dataObj?.accounts) && !Array.isArray(dataObj?.transactions)) {
                      onNotify('File JSON bukan backup RUMY WALLET yang valid.', 'error');
                      return;
                    }
                    setPendingRestore({ fileName: file.name, payload: parsed, counts: {
                      accounts: (dataObj.accounts || []).length,
                      transactions: (dataObj.transactions || []).length,
                      budgets: (dataObj.budgets || []).length,
                      goals: (dataObj.goals || []).length
                    }});
                  } catch {
                    onNotify('Gagal membaca file backup JSON.', 'error');
                  }
                }}
              />
            </label>
          )}
        </div>

        {pendingRestore && (
          <div
            className="rounded-2xl p-4 border space-y-2.5"
            style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }}
          >
            <p className="text-xs font-bold">
              Konfirmasi Pemulihan Data dari &quot;{pendingRestore.fileName}&quot;
            </p>
            <p className="text-xs">
              Data saat ini akan diganti dengan {pendingRestore.counts.accounts} dompet, {pendingRestore.counts.transactions} transaksi, {pendingRestore.counts.budgets} anggaran, dan {pendingRestore.counts.goals} target tabungan (koneksi Google Sheets tetap dipertahankan).
            </p>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                disabled={restoringBackup}
                onClick={async () => {
                  setRestoringBackup(true);
                  try {
                    await onRestoreFullBackup(pendingRestore.payload);
                    setPendingRestore(null);
                  } catch (err) {
                    onNotify(err?.message || 'Pemulihan backup gagal.', 'error');
                  } finally {
                    setRestoringBackup(false);
                  }
                }}
                className="min-h-10 px-4 py-1.5 rounded-xl text-xs font-bold text-white disabled:opacity-60"
                style={{ backgroundColor: 'var(--sage-btn)' }}
              >
                {restoringBackup ? 'Memulihkan...' : 'Ya, Pulihkan Data Sekarang'}
              </button>
              <button
                type="button"
                onClick={() => setPendingRestore(null)}
                className="min-h-10 px-4 py-1.5 rounded-xl text-xs font-semibold border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                Batal
              </button>
            </div>
          </div>
        )}

        {/* Sync Health, Storage Quota & Rolling Recovery Checkpoint */}
        <div
          className="rounded-2xl p-4 border space-y-3"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                Kesehatan Sync, Kuota Brankas, &amp; Checkpoint Pemulihan
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Statistik keandalan sinkronisasi &amp; snapshot darurat sebelum reset/pemulihan/merge bentrok
              </p>
            </div>
            {onRestoreCheckpoint && syncDiagnostics?.hasRecoveryCheckpoint && (
              <button
                type="button"
                disabled={restoringCheckpoint}
                onClick={async () => {
                  setRestoringCheckpoint(true);
                  try {
                    await onRestoreCheckpoint();
                  } catch (err) {
                    onNotify(err?.message || 'Gagal memulihkan checkpoint.', 'error');
                  } finally {
                    setRestoringCheckpoint(false);
                  }
                }}
                className="min-h-9 px-3.5 rounded-xl text-xs font-bold border disabled:opacity-60"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {restoringCheckpoint ? 'Memulihkan...' : 'Pulihkan Checkpoint Terakhir'}
              </button>
            )}
          </div>
          <div className="grid grid-cols-2 sm:grid-cols-5 gap-2 text-center text-xs tabular-nums">
            <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <p className="font-bold" style={{ color: 'var(--text-primary)' }}>
                {((Number(syncDiagnostics?.storageBytes) || 0) / 1024).toFixed(1)} KB
              </p>
              <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>Kuota Brankas</p>
            </div>
            <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <p className="font-bold" style={{ color: 'var(--income)' }}>
                {Number(syncDiagnostics?.telemetry?.successCount) || 0}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>Sync Sukses</p>
            </div>
            <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <p className="font-bold" style={{ color: 'var(--danger-ink)' }}>
                {Number(syncDiagnostics?.telemetry?.failCount) || 0}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>Sync Gagal</p>
            </div>
            <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <p className="font-bold" style={{ color: 'var(--text-primary)' }}>
                {Number(syncDiagnostics?.telemetry?.conflictMergedCount) || 0}
              </p>
              <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>Bentrok Digabung</p>
            </div>
            <div className="rounded-xl p-2.5 border col-span-2 sm:col-span-1" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
              <p className="font-bold" style={{ color: 'var(--text-primary)' }}>
                {syncDiagnostics?.scriptVersion || '-'} ({Number(syncDiagnostics?.telemetry?.lastLatencyMs) || 0} ms)
              </p>
              <p className="text-[10px]" style={{ color: 'var(--text-secondary)' }}>Apps Script &amp; Latensi</p>
            </div>
          </div>
        </div>

        {/* Diagnostic Error Tracking Panel */}
        <div
          className="rounded-2xl p-4 border space-y-2.5"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div>
              <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                Log Diagnostik &amp; Pelacakan Error ({diagnosticLogs.length})
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Menangkap error UI dan kegagalan sinkronisasi secara aman tanpa menyimpan URL/Token rahasia
              </p>
            </div>
            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={() => setDiagnosticLogs(getErrorLogs())}
                className="min-h-9 px-3 rounded-xl text-xs font-semibold border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                Segarkan
              </button>
              <button
                type="button"
                onClick={async () => {
                  await navigator.clipboard.writeText(formatErrorLogsReport());
                  setCopiedLogs(true);
                  setTimeout(() => setCopiedLogs(false), 2000);
                  onNotify('Log diagnostik disalin ke clipboard.', 'info');
                }}
                className="min-h-9 px-3 rounded-xl text-xs font-bold text-white"
                style={{ backgroundColor: 'var(--sage-btn)' }}
              >
                {copiedLogs ? 'Log Tersalin' : 'Salin Log'}
              </button>
              {diagnosticLogs.length > 0 && (
                <button
                  type="button"
                  onClick={() => {
                    clearErrorLogs();
                    setDiagnosticLogs([]);
                    onNotify('Log diagnostik dibersihkan.', 'info');
                  }}
                  className="min-h-9 px-3 rounded-xl text-xs font-semibold border"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--danger-ink)' }}
                >
                  Bersihkan
                </button>
              )}
            </div>
          </div>
          {diagnosticLogs.length === 0 ? (
            <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
              Tidak ada error tercatat pada sesi ini.
            </p>
          ) : (
            <ul className="space-y-1.5 max-h-40 overflow-y-auto text-[11px] font-mono">
              {diagnosticLogs.slice(0, 10).map((log) => (
                <li
                  key={log.id}
                  className="rounded-xl px-3 py-2 border"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  <span className="font-bold text-rose-400">[{log.timeWib}] ({log.source})</span> {log.message}
                </li>
              ))}
            </ul>
          )}
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 pt-2 text-xs" style={{ color: 'var(--text-secondary)' }}>
          <div className="rounded-2xl p-3.5 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
            <p className="font-bold text-sm mb-1" style={{ color: 'var(--text-primary)' }}>Android (Chrome)</p>
            <p>Buka alamat aplikasi, ketuk menu titik tiga di kanan atas, lalu pilih Tambahkan ke Layar Utama / Install app.</p>
          </div>
          <div className="rounded-2xl p-3.5 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
            <p className="font-bold text-sm mb-1" style={{ color: 'var(--text-primary)' }}>iPhone / iPad (Safari)</p>
            <p>Buka di Safari, ketuk tombol Share di bagian bawah layar, lalu pilih Tambah ke Layar Utama (Add to Home Screen).</p>
          </div>
          <div className="rounded-2xl p-3.5 border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
            <p className="font-bold text-sm mb-1" style={{ color: 'var(--text-primary)' }}>PC (Chrome / Edge)</p>
            <p>Klik ikon pasang aplikasi (Install) di sebelah kanan bilah alamat browser agar berjalan di jendela tersendiri.</p>
          </div>
        </div>
      </section>
    </form>
  );
}
