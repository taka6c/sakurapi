import { useState, useEffect } from 'react';
import { api } from '../lib/api.js';
import { formatRp } from '../lib/formatters.js';
import { BellAlarmIcon, CheckIcon, CopyIcon, DownloadIcon, SyncIcon } from '../components/Icons.jsx';

export default function SettingsPage({
  settings,
  alarms = [],
  theme,
  onToggleTheme,
  onSaveSettings,
  onTestAlarm,
  onSyncNow,
  onPullSheets,
  onLoadDemo,
  onClearDemo,
  onNotify
}) {
  const [profileName, setProfileName] = useState(settings?.profile_name || 'Pengguna SakuRapi');
  const [profileInitials, setProfileInitials] = useState(settings?.profile_initials || 'SR');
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
  const [saving, setSaving] = useState(false);
  const [testingSheets, setTestingSheets] = useState(false);
  const [sheetsTestMsg, setSheetsTestMsg] = useState('');
  const [notifPerm, setNotifPerm] = useState(
    typeof window !== 'undefined' && 'Notification' in window ? Notification.permission : 'unsupported'
  );

  useEffect(() => {
    if (!settings) return;
    setProfileName(settings.profile_name || 'Pengguna SakuRapi');
    setProfileInitials(settings.profile_initials || 'SR');
    setProfileAvatar(settings.profile_avatar || '');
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
    if (file.size > 350000) {
      onNotify('Ukuran foto maksimal 350 KB agar tetap ringan.', 'error');
      return;
    }
    const reader = new FileReader();
    reader.onload = () => {
      if (typeof reader.result === 'string') {
        setProfileAvatar(reader.result);
      }
    };
    reader.readAsDataURL(file);
  }

  async function handleSaveAll(e) {
    e.preventDefault();
    setSaving(true);
    try {
      await onSaveSettings({
        profile_name: profileName.trim() || 'Pengguna SakuRapi',
        profile_initials: (profileInitials.trim() || 'SR').slice(0, 4).toUpperCase(),
        profile_avatar: profileAvatar,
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
      setPrivateKey('');
      onNotify('Semua pengaturan berhasil disimpan.', 'success');
    } catch (err) {
      onNotify(err?.message || 'Gagal menyimpan pengaturan.', 'error');
    } finally {
      setSaving(false);
    }
  }

  async function handleShowAppsScript() {
    if (!appsScriptCode) {
      try {
        const res = await api.getAppsScript();
        setAppsScriptCode(res.script || '');
      } catch (err) {
        onNotify(err?.message || 'Gagal memuat kode Code.gs.', 'error');
        return;
      }
    }
    setShowScript((s) => !s);
  }

  async function handleCopyScript() {
    let scriptText = appsScriptCode;
    if (!scriptText) {
      const res = await api.getAppsScript();
      scriptText = res.script || '';
      setAppsScriptCode(scriptText);
    }
    await navigator.clipboard.writeText(scriptText);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
    onNotify('Kode Google Apps Script disalin ke clipboard.', 'success');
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
              Profil & Tampilan
            </h2>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Atur nama tampilan, foto profil dompet, serta tema siang/malam
            </p>
          </div>

          <button
            type="button"
            onClick={onToggleTheme}
            className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            Tema Aktif: {theme === 'dark' ? 'Mode Gelap' : 'Mode Terang'} (Ubah)
          </button>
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

          <button
            type="button"
            onClick={() => onTestAlarm(alarmSound, Number(alarmVolume))}
            className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold text-white"
            style={{ backgroundColor: 'var(--sage-btn)' }}
          >
            Uji Suara Alarm Sekarang
          </button>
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
              onChange={(e) => setDailyLimit(e.target.value)}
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
              onChange={(e) => setAlarmSound(e.target.value)}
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
              onChange={(e) => setAlarmVolume(e.target.value)}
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
              onChange={(e) => setAlarmEnabled(e.target.checked)}
              className="w-5 h-5 accent-[var(--sage-600)]"
            />
            <span>Aktifkan alarm suara saat mencapai 100% batas harian</span>
          </label>

          <label htmlFor="set-warn-80" className="inline-flex items-center gap-2.5 min-h-11 text-sm font-medium">
            <input
              id="set-warn-80"
              type="checkbox"
              checked={warning80}
              onChange={(e) => setWarning80(e.target.checked)}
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
              <p>1. Buka Google Spreadsheet Anda lalu pilih menu Extensions -&gt; Apps Script.</p>
              <p>2. Salin kode dari tombol di bawah, tempel ke editor Apps Script, lalu klik Deploy -&gt; New deployment -&gt; Web app (Who has access: Anyone).</p>
              <p>3. Tempel URL Web App yang muncul ke kolom di bawah ini lalu klik Simpan &amp; Tes Koneksi.</p>
            </div>

            <div className="flex flex-wrap gap-2">
              <button
                type="button"
                onClick={handleCopyScript}
                className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--sage-btn)' }}
              >
                {copied ? <CheckIcon size={15} /> : <CopyIcon size={15} />}
                <span>{copied ? 'Script Tersalin' : 'Salin Kode Code.gs'}</span>
              </button>
              <button
                type="button"
                onClick={handleShowAppsScript}
                className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-semibold border"
                style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                {showScript ? 'Sembunyikan Kode' : 'Lihat Kode Code.gs'}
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
          <a
            href="/api/settings/export/csv"
            download="sakurapi-transaksi.csv"
            className="min-h-11 px-4 py-2 rounded-xl text-xs font-bold border inline-flex items-center gap-1.5"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
          >
            <DownloadIcon size={15} />
            <span>Ekspor Semua Transaksi (.csv)</span>
          </a>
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
