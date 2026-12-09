import { useState, useMemo } from 'react';
import {
  createVault,
  decryptPairingToken,
  generateRandomAccessToken,
  hasVault,
  readLegacyPlaintextBackup,
  resetDeviceVault,
  unlockVault
} from '../lib/securityVault.js';
import { normalizeStateShape } from '../lib/cloudStore.js';
import { CheckIcon, CopyIcon, KeyIcon, LockIcon, RumyWalletLogo } from './Icons.jsx';

export default function SecurityGate({
  pairToken = '',
  lockMessage = '',
  onUnlocked,
  onClearPairToken
}) {
  const vaultExists = hasVault();
  const legacyBackup = useMemo(() => (vaultExists ? null : readLegacyPlaintextBackup()), [vaultExists]);
  const legacyWebhook = String(legacyBackup?.settings?.sheets_webhook_url || '').trim();
  const hasLegacyData = Boolean(
    legacyBackup &&
      ((legacyBackup.accounts || []).length > 0 ||
        (legacyBackup.transactions || []).length > 0 ||
        legacyWebhook)
  );

  const initialMode = pairToken ? 'pair' : vaultExists ? 'unlock' : 'setup';
  const [mode, setMode] = useState(initialMode);
  const [passphrase, setPassphrase] = useState('');
  const [confirmPassphrase, setConfirmPassphrase] = useState('');
  const [webhookUrl, setWebhookUrl] = useState(legacyWebhook);
  const [apiToken, setApiToken] = useState(() => generateRandomAccessToken(24));
  const [manualPairInput, setManualPairInput] = useState('');
  const [showScriptPreview, setShowScriptPreview] = useState(false);
  const [scriptPreviewText, setScriptPreviewText] = useState('');
  const [copiedScript, setCopiedScript] = useState(false);
  const [confirmReset, setConfirmReset] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  async function loadGeneratedScript() {
    const { buildAppsScriptWithToken } = await import('../lib/appsScriptV2.js');
    return buildAppsScriptWithToken(apiToken);
  }

  async function handleUnlockSubmit(e) {
    e.preventDefault();
    setError('');
    if (!passphrase) {
      setError('Masukkan Passphrase atau PIN untuk membuka brankas.');
      return;
    }
    setSubmitting(true);
    try {
      await unlockVault(passphrase);
      setPassphrase('');
      onUnlocked();
    } catch (err) {
      setError(err?.message || 'Gagal membuka brankas.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handlePairSubmit(e) {
    e.preventDefault();
    setError('');
    const rawToken = pairToken || extractPairFromInput(manualPairInput);
    if (!rawToken) {
      setError('Tempel Link Pairing (#pair=...) yang valid terlebih dahulu.');
      return;
    }
    if (passphrase.length < 4) {
      setError('Passphrase minimal 4 karakter.');
      return;
    }
    setSubmitting(true);
    try {
      const creds = await decryptPairingToken(rawToken, passphrase);
      const initialDbState = normalizeStateShape({
        settings: {
          sheets_mode: 'apps_script',
          sheets_webhook_url: creds.webhookUrl,
          sheets_auto_sync: true
        }
      });
      await createVault({
        passphrase,
        webhookUrl: creds.webhookUrl,
        apiToken: creds.apiToken,
        initialDbState
      });
      if (typeof window !== 'undefined' && window.location.hash) {
        window.history.replaceState(null, '', `${window.location.pathname}${window.location.search}`);
      }
      if (onClearPairToken) onClearPairToken();
      setPassphrase('');
      onUnlocked();
    } catch (err) {
      setError(err?.message || 'Gagal mendekripsi link pairing.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleSetupSubmit(e) {
    e.preventDefault();
    setError('');
    if (passphrase.length < 4) {
      setError('Passphrase / PIN minimal 4 karakter.');
      return;
    }
    if (passphrase !== confirmPassphrase) {
      setError('Konfirmasi Passphrase tidak cocok.');
      return;
    }
    if (!apiToken.trim()) {
      setError('Token Rahasia Apps Script wajib diisi.');
      return;
    }
    setSubmitting(true);
    try {
      const baseDb = legacyBackup ? normalizeStateShape(legacyBackup) : normalizeStateShape({});
      const cleanUrl = webhookUrl.trim();
      baseDb.settings.sheets_mode = cleanUrl ? 'apps_script' : (baseDb.settings.sheets_mode || 'apps_script');
      baseDb.settings.sheets_webhook_url = cleanUrl;
      await createVault({
        passphrase,
        webhookUrl: cleanUrl,
        apiToken: apiToken.trim(),
        initialDbState: baseDb
      });
      setPassphrase('');
      setConfirmPassphrase('');
      onUnlocked();
    } catch (err) {
      setError(err?.message || 'Gagal membuat brankas terenkripsi.');
    } finally {
      setSubmitting(false);
    }
  }

  async function handleCopyScript() {
    const code = await loadGeneratedScript();
    setScriptPreviewText(code);
    await navigator.clipboard.writeText(code);
    setCopiedScript(true);
    setTimeout(() => setCopiedScript(false), 2200);
  }

  async function handleTogglePreview() {
    if (!showScriptPreview) {
      const code = await loadGeneratedScript();
      setScriptPreviewText(code);
    }
    setShowScriptPreview((v) => !v);
  }

  async function handleResetDeviceVault() {
    await resetDeviceVault();
    setConfirmReset(false);
    setPassphrase('');
    setError('');
    setMode('setup');
  }

  return (
    <div
      className="min-h-dvh flex items-center justify-center px-4 py-8"
      style={{ backgroundColor: 'var(--bg-canvas)', color: 'var(--text-primary)' }}
    >
      <div
        className="w-full max-w-lg rounded-3xl p-6 sm:p-8 border space-y-5"
        style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', boxShadow: 'var(--shadow-lift)' }}
      >
        <div className="flex items-center gap-3">
          <RumyWalletLogo size={42} />
          <div>
            <h1 className="font-display font-bold text-xl leading-tight" style={{ color: 'var(--text-primary)' }}>
              RUMY WALLET
            </h1>
            <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
              Brankas Keuangan Terenkripsi (AES-GCM-256 Lokal + Token Apps Script)
            </p>
          </div>
        </div>

        {lockMessage && (
          <div
            className="rounded-2xl px-4 py-2.5 border text-xs font-semibold"
            style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }}
          >
            {lockMessage}
          </div>
        )}

        {mode === 'unlock' && (
          <form onSubmit={handleUnlockSubmit} className="space-y-4">
            <div className="rounded-2xl p-4 border flex items-start gap-3" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <LockIcon size={20} className="shrink-0 mt-0.5 text-emerald-400" />
              <div className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                  Aplikasi Terkunci
                </p>
                <p>
                  Demi keamanan data keuangan Anda, Passphrase diminta setiap kali membuka atau me-refresh halaman. Token &amp; data hanya disimpan di RAM saat sesi aktif.
                </p>
              </div>
            </div>

            <div>
              <label htmlFor="vault-unlock-pass" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Passphrase / PIN Brankas
              </label>
              <input
                id="vault-unlock-pass"
                type="password"
                autoFocus
                autoComplete="current-password"
                placeholder="Masukkan Passphrase atau PIN Anda..."
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                className="w-full min-h-12 px-4 rounded-xl border text-sm font-semibold"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-12 rounded-xl text-sm font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {submitting ? 'Membuka Brankas...' : 'Buka Brankas Keuangan'}
            </button>

            <div className="pt-2 border-t flex flex-wrap items-center justify-between gap-2 text-xs" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('pair');
                }}
                className="font-semibold hover:underline"
                style={{ color: 'var(--sage-600)' }}
              >
                Sambungkan ulang pakai Link Pairing
              </button>

              {!confirmReset ? (
                <button
                  type="button"
                  onClick={() => setConfirmReset(true)}
                  className="font-semibold hover:underline"
                  style={{ color: 'var(--danger-ink)' }}
                >
                  Lupa Passphrase? Reset Perangkat Ini
                </button>
              ) : (
                <div className="flex items-center gap-2">
                  <button
                    type="button"
                    onClick={() => setConfirmReset(false)}
                    className="px-2.5 py-1 rounded-lg border"
                    style={{ borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }}
                  >
                    Batal
                  </button>
                  <button
                    type="button"
                    onClick={handleResetDeviceVault}
                    className="px-2.5 py-1 rounded-lg text-white font-bold"
                    style={{ backgroundColor: 'var(--danger)' }}
                  >
                    Hapus Cache Lokal Saja
                  </button>
                </div>
              )}
            </div>
          </form>
        )}

        {mode === 'pair' && (
          <form onSubmit={handlePairSubmit} className="space-y-4">
            <div className="rounded-2xl p-4 border flex items-start gap-3" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <KeyIcon size={20} className="shrink-0 mt-0.5 text-emerald-400" />
              <div className="text-xs space-y-1" style={{ color: 'var(--text-secondary)' }}>
                <p className="font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                  Sambungkan Perangkat Baru (Pairing Terenkripsi)
                </p>
                <p>
                  Masukkan Passphrase yang Anda gunakan saat membuat Link Pairing agar URL Google Sheets &amp; Token Rahasia tersimpan aman di perangkat ini.
                </p>
              </div>
            </div>

            {!pairToken && (
              <div>
                <label htmlFor="pair-link-input" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Tempel Link Pairing (#pair=...)
                </label>
                <textarea
                  id="pair-link-input"
                  rows={2}
                  placeholder="https://taka6c.github.io/sakurapi/#pair=..."
                  value={manualPairInput}
                  onChange={(e) => setManualPairInput(e.target.value)}
                  className="w-full p-3 rounded-xl border text-xs"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
            )}

            <div>
              <label htmlFor="pair-pass" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Passphrase Pembuka Pairing
              </label>
              <input
                id="pair-pass"
                type="password"
                autoFocus
                placeholder="Masukkan Passphrase..."
                value={passphrase}
                onChange={(e) => setPassphrase(e.target.value)}
                className="w-full min-h-12 px-4 rounded-xl border text-sm font-semibold"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-12 rounded-xl text-sm font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {submitting ? 'Memverifikasi Pairing...' : 'Aktifkan & Tarik Data Sheets'}
            </button>

            <div className="pt-2 border-t text-xs flex justify-between" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode(vaultExists ? 'unlock' : 'setup');
                }}
                className="font-semibold hover:underline"
                style={{ color: 'var(--text-secondary)' }}
              >
                Kembali ke {vaultExists ? 'Layar Kunci' : 'Setup Manual'}
              </button>
            </div>
          </form>
        )}

        {mode === 'setup' && (
          <form onSubmit={handleSetupSubmit} className="space-y-4">
            {hasLegacyData && (
              <div
                className="rounded-2xl p-3.5 border text-xs space-y-1"
                style={{ backgroundColor: 'var(--income-bg)', borderColor: 'var(--income)', color: 'var(--income)' }}
              >
                <p className="font-bold">Data Lokal Lama Terdeteksi &amp; Siap Dienkripsi</p>
                <p style={{ color: 'var(--text-primary)' }}>
                  Dompet, transaksi, anggaran, dan URL Spreadsheet dari perangkat ini akan otomatis dimigrasikan ke brankas terenkripsi baru.
                </p>
              </div>
            )}

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="setup-pass" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Buat Passphrase / PIN (Min 4 karakter)
                </label>
                <input
                  id="setup-pass"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Contoh: rahasia-keluarga"
                  value={passphrase}
                  onChange={(e) => setPassphrase(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-semibold"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
              <div>
                <label htmlFor="setup-pass-confirm" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                  Ulangi Passphrase / PIN
                </label>
                <input
                  id="setup-pass-confirm"
                  type="password"
                  required
                  autoComplete="new-password"
                  placeholder="Ketik ulang Passphrase"
                  value={confirmPassphrase}
                  onChange={(e) => setConfirmPassphrase(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-semibold"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <div>
              <div className="flex items-center justify-between mb-1.5">
                <label htmlFor="setup-token" className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Token Rahasia Apps Script (Otomatis Acak)
                </label>
                <button
                  type="button"
                  onClick={() => setApiToken(generateRandomAccessToken(24))}
                  className="text-xs font-bold"
                  style={{ color: 'var(--sage-600)' }}
                >
                  Acak Ulang Token
                </button>
              </div>
              <input
                id="setup-token"
                type="text"
                required
                value={apiToken}
                onChange={(e) => setApiToken(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-xs font-mono"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            <div>
              <label htmlFor="setup-webhook" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                URL Web App Google Apps Script (Opsional, bisa diisi nanti)
              </label>
              <input
                id="setup-webhook"
                type="url"
                placeholder="https://script.google.com/macros/s/.../exec"
                value={webhookUrl}
                onChange={(e) => setWebhookUrl(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-xs"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
            </div>

            <div className="rounded-2xl p-3.5 border space-y-2.5" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
              <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                Lindungi Google Apps Script Anda dengan Token di atas:
              </p>
              <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                Salin kode Apps Script v2.1 (sudah terisi Token Rahasia Anda), tempel ke Google Spreadsheet (Extensions -&gt; Apps Script), lalu pilih Deploy -&gt; New deployment.
              </p>
              <div className="flex flex-wrap gap-2">
                <button
                  type="button"
                  onClick={handleCopyScript}
                  className="min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5"
                  style={{ backgroundColor: 'var(--sage-btn)' }}
                >
                  {copiedScript ? <CheckIcon size={14} /> : <CopyIcon size={14} />}
                  <span>{copiedScript ? 'Code.gs + Token Tersalin' : 'Salin Code.gs + Token'}</span>
                </button>
                <button
                  type="button"
                  onClick={handleTogglePreview}
                  className="min-h-10 px-3 py-1.5 rounded-xl text-xs font-semibold border"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  {showScriptPreview ? 'Tutup Kode' : 'Lihat Kode'}
                </button>
              </div>
              {showScriptPreview && (
                <pre
                  className="p-2.5 rounded-xl text-[10px] overflow-x-auto max-h-40 border"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
                >
                  <code>{scriptPreviewText}</code>
                </pre>
              )}
            </div>

            {error && (
              <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
                {error}
              </p>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full min-h-12 rounded-xl text-sm font-bold text-white disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {submitting ? 'Mengenkripsi Brankas...' : 'Aktifkan Keamanan & Masuk Dashboard'}
            </button>

            <div className="pt-2 border-t text-xs text-center" style={{ borderColor: 'var(--border-subtle)' }}>
              <button
                type="button"
                onClick={() => {
                  setError('');
                  setMode('pair');
                }}
                className="font-semibold hover:underline"
                style={{ color: 'var(--sage-600)' }}
              >
                Sudah punya brankas di perangkat lain? Sambungkan pakai Link Pairing
              </button>
            </div>
          </form>
        )}
      </div>
    </div>
  );
}

function extractPairFromInput(raw) {
  const s = String(raw || '').trim();
  if (!s) return '';
  const hashIdx = s.indexOf('pair=');
  if (hashIdx >= 0) {
    return decodeURIComponent(s.slice(hashIdx + 5).split('&')[0]);
  }
  return s;
}
