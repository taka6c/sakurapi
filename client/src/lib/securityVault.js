const VAULT_STORAGE_KEY = 'sakurapi_vault_v1';
const RECOVERY_STORAGE_KEY = 'sakurapi_recovery_v1';
const LEGACY_DB_KEY = 'sakurapi_cloud_db_v1';
const PBKDF2_ITERATIONS = 200000;

let activeCryptoKey = null;
let memorySecrets = null;
let memoryDbState = null;
let writeQueue = Promise.resolve();
let lastPersistError = null;

function getCrypto() {
  const c = globalThis.crypto;
  if (!c || !c.subtle) {
    throw new Error('Browser ini tidak mendukung enkripsi Web Crypto API (gunakan HTTPS atau browser modern).');
  }
  return c;
}

function bytesToBase64Url(bytes) {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToBytes(str) {
  const padded = String(str || '').replace(/-/g, '+').replace(/_/g, '/') + '==='.slice((String(str || '').length + 3) % 4);
  const binary = atob(padded);
  const out = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) {
    out[i] = binary.charCodeAt(i);
  }
  return out;
}

async function deriveAesKey(passphrase, saltBytes, iterations = PBKDF2_ITERATIONS) {
  const cryptoApi = getCrypto();
  const enc = new TextEncoder();
  const baseKey = await cryptoApi.subtle.importKey(
    'raw',
    enc.encode(String(passphrase || '')),
    { name: 'PBKDF2' },
    false,
    ['deriveKey']
  );
  return cryptoApi.subtle.deriveKey(
    {
      name: 'PBKDF2',
      salt: saltBytes,
      iterations,
      hash: 'SHA-256'
    },
    baseKey,
    { name: 'AES-GCM', length: 256 },
    false,
    ['encrypt', 'decrypt']
  );
}

async function encryptWithKey(key, saltBytes, iterations, payloadObj) {
  const cryptoApi = getCrypto();
  const iv = cryptoApi.getRandomValues(new Uint8Array(12));
  const plainBytes = new TextEncoder().encode(JSON.stringify(payloadObj));
  const cipherBuf = await cryptoApi.subtle.encrypt(
    { name: 'AES-GCM', iv },
    key,
    plainBytes
  );
  return {
    v: 1,
    iter: iterations,
    salt: bytesToBase64Url(saltBytes),
    iv: bytesToBase64Url(iv),
    ct: bytesToBase64Url(new Uint8Array(cipherBuf))
  };
}

let activeSaltBytes = null;

async function persistCurrentVault() {
  if (!activeCryptoKey || !activeSaltBytes || !memorySecrets || !memoryDbState) {
    return;
  }
  const envelope = await encryptWithKey(activeCryptoKey, activeSaltBytes, PBKDF2_ITERATIONS, {
    secrets: memorySecrets,
    dbState: memoryDbState
  });
  try {
    localStorage.setItem(VAULT_STORAGE_KEY, JSON.stringify(envelope));
    lastPersistError = null;
  } catch (err) {
    const isQuota = err?.name === 'QuotaExceededError' || err?.code === 22 || err?.code === 1014;
    const wrapped = isQuota
      ? new Error('Kuota penyimpanan browser penuh (QuotaExceededError). Hapus foto profil besar atau unduh backup JSON lalu bersihkan data contoh.')
      : err;
    lastPersistError = wrapped;
    throw wrapped;
  }
}

export function hasVault() {
  try {
    return Boolean(localStorage.getItem(VAULT_STORAGE_KEY));
  } catch {
    return false;
  }
}

export function isVaultUnlocked() {
  return Boolean(activeCryptoKey && memorySecrets && memoryDbState);
}

export function getInMemorySecrets() {
  if (!isVaultUnlocked()) {
    throw new Error('VAULT_LOCKED');
  }
  return {
    webhookUrl: String(memorySecrets.webhookUrl || ''),
    apiToken: String(memorySecrets.apiToken || '')
  };
}

export function getInMemoryDbState() {
  if (!isVaultUnlocked()) {
    throw new Error('VAULT_LOCKED');
  }
  return JSON.parse(JSON.stringify(memoryDbState));
}

export function queueEncryptedDbSave(nextDbState) {
  if (!isVaultUnlocked()) {
    throw new Error('VAULT_LOCKED');
  }
  memoryDbState = JSON.parse(JSON.stringify(nextDbState));
  writeQueue = writeQueue.then(() => persistCurrentVault()).catch(() => {});
}

export async function flushVaultWrites() {
  await writeQueue;
  if (lastPersistError) {
    const err = lastPersistError;
    lastPersistError = null;
    throw err;
  }
}

export function getVaultStorageUsageBytes() {
  try {
    const vLen = (localStorage.getItem(VAULT_STORAGE_KEY) || '').length * 2;
    const rLen = (localStorage.getItem(RECOVERY_STORAGE_KEY) || '').length * 2;
    return vLen + rLen;
  } catch {
    return 0;
  }
}

export function hasRecoveryCheckpoint() {
  try {
    return Boolean(localStorage.getItem(RECOVERY_STORAGE_KEY));
  } catch {
    return false;
  }
}

export async function saveRecoveryCheckpoint(reason = 'auto') {
  if (!isVaultUnlocked()) {
    throw new Error('VAULT_LOCKED');
  }
  const envelope = await encryptWithKey(activeCryptoKey, activeSaltBytes, PBKDF2_ITERATIONS, {
    v: 1,
    reason: String(reason || 'auto'),
    savedAt: new Date().toISOString(),
    dbState: JSON.parse(JSON.stringify(memoryDbState))
  });
  try {
    localStorage.setItem(RECOVERY_STORAGE_KEY, JSON.stringify(envelope));
  } catch (err) {
    // Recovery checkpoint is best-effort if quota is tight so main operation is not blocked
    if (err?.name !== 'QuotaExceededError') throw err;
  }
}

export async function restoreRecoveryCheckpoint() {
  if (!isVaultUnlocked()) {
    throw new Error('VAULT_LOCKED');
  }
  const raw = localStorage.getItem(RECOVERY_STORAGE_KEY);
  if (!raw) {
    throw new Error('Belum ada checkpoint pemulihan di perangkat ini.');
  }
  const envelope = JSON.parse(raw);
  let plainBuf;
  try {
    plainBuf = await getCrypto().subtle.decrypt(
      { name: 'AES-GCM', iv: base64UrlToBytes(envelope.iv) },
      activeCryptoKey,
      base64UrlToBytes(envelope.ct)
    );
  } catch {
    throw new Error('Checkpoint tidak dapat dibuka dengan kunci sesi aktif.');
  }
  const parsed = JSON.parse(new TextDecoder().decode(plainBuf));
  if (!parsed?.dbState || typeof parsed.dbState !== 'object') {
    throw new Error('Isi checkpoint pemulihan tidak valid.');
  }
  memoryDbState = JSON.parse(JSON.stringify(parsed.dbState));
  writeQueue = writeQueue.then(() => persistCurrentVault());
  await flushVaultWrites();
  return {
    reason: String(parsed.reason || 'auto'),
    savedAt: String(parsed.savedAt || ''),
    dbState: getInMemoryDbState()
  };
}

export async function updateVaultSecrets({ webhookUrl, apiToken }) {
  if (!isVaultUnlocked()) {
    throw new Error('VAULT_LOCKED');
  }
  if (webhookUrl !== undefined) {
    memorySecrets.webhookUrl = String(webhookUrl || '').trim();
  }
  if (apiToken !== undefined) {
    memorySecrets.apiToken = String(apiToken || '').trim();
  }
  writeQueue = writeQueue.then(() => persistCurrentVault());
  await writeQueue;
  // Also refresh recovery checkpoint encryption with the rotated key if a checkpoint exists
  try {
    const recRaw = localStorage.getItem(RECOVERY_STORAGE_KEY);
    if (recRaw) {
      await saveRecoveryCheckpoint('passphrase_rotated');
    }
  } catch {
    // ignore recovery re-key failure
  }
}

export function generateRandomAccessToken(byteLen = 24) {
  const cryptoApi = getCrypto();
  const bytes = cryptoApi.getRandomValues(new Uint8Array(byteLen));
  return bytesToBase64Url(bytes);
}

export function readLegacyPlaintextBackup() {
  try {
    const raw = localStorage.getItem(LEGACY_DB_KEY);
    if (!raw) return null;
    const parsed = JSON.parse(raw);
    if (!parsed || typeof parsed !== 'object') return null;
    return parsed;
  } catch {
    return null;
  }
}

export async function createVault({ passphrase, webhookUrl = '', apiToken = '', initialDbState }) {
  const cleanPass = String(passphrase || '');
  if (cleanPass.length < 4) {
    throw new Error('Passphrase / PIN minimal 4 karakter.');
  }
  const cryptoApi = getCrypto();
  const salt = cryptoApi.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKey(cleanPass, salt, PBKDF2_ITERATIONS);

  activeCryptoKey = key;
  activeSaltBytes = salt;
  memorySecrets = {
    webhookUrl: String(webhookUrl || '').trim(),
    apiToken: String(apiToken || '').trim()
  };
  memoryDbState = JSON.parse(JSON.stringify(initialDbState || {}));

  writeQueue = writeQueue.then(() => persistCurrentVault());
  await writeQueue;

  try {
    localStorage.removeItem(LEGACY_DB_KEY);
  } catch {
    // ignore storage removal failure
  }
}

export async function unlockVault(passphrase) {
  const raw = localStorage.getItem(VAULT_STORAGE_KEY);
  if (!raw) {
    throw new Error('Brankas belum diatur di perangkat ini.');
  }
  let envelope;
  try {
    envelope = JSON.parse(raw);
  } catch {
    throw new Error('Format brankas lokal rusak.');
  }
  const saltBytes = base64UrlToBytes(envelope.salt);
  const ivBytes = base64UrlToBytes(envelope.iv);
  const ctBytes = base64UrlToBytes(envelope.ct);
  const iterations = Number(envelope.iter) || PBKDF2_ITERATIONS;
  const key = await deriveAesKey(passphrase, saltBytes, iterations);

  let plainBuf;
  try {
    plainBuf = await getCrypto().subtle.decrypt(
      { name: 'AES-GCM', iv: ivBytes },
      key,
      ctBytes
    );
  } catch {
    throw new Error('Passphrase / PIN salah. Silakan coba lagi.');
  }

  let parsed;
  try {
    parsed = JSON.parse(new TextDecoder().decode(plainBuf));
  } catch {
    throw new Error('Data brankas tidak dapat dibaca.');
  }

  activeCryptoKey = key;
  activeSaltBytes = saltBytes;
  memorySecrets = {
    webhookUrl: String(parsed?.secrets?.webhookUrl || ''),
    apiToken: String(parsed?.secrets?.apiToken || '')
  };
  memoryDbState = parsed?.dbState && typeof parsed.dbState === 'object' ? parsed.dbState : {};
  return {
    secrets: getInMemorySecrets(),
    dbState: getInMemoryDbState()
  };
}

export async function changeVaultPassphrase(currentPassphrase, nextPassphrase) {
  if (!isVaultUnlocked()) {
    throw new Error('Brankas harus dalam kondisi terbuka.');
  }
  const cleanNext = String(nextPassphrase || '');
  if (cleanNext.length < 4) {
    throw new Error('Passphrase / PIN baru minimal 4 karakter.');
  }
  // Verify current passphrase against stored envelope before re-keying
  const raw = localStorage.getItem(VAULT_STORAGE_KEY);
  if (!raw) throw new Error('Brankas tidak ditemukan.');
  const envelope = JSON.parse(raw);
  const verifyKey = await deriveAesKey(
    currentPassphrase,
    base64UrlToBytes(envelope.salt),
    Number(envelope.iter) || PBKDF2_ITERATIONS
  );
  try {
    await getCrypto().subtle.decrypt(
      { name: 'AES-GCM', iv: base64UrlToBytes(envelope.iv) },
      verifyKey,
      base64UrlToBytes(envelope.ct)
    );
  } catch {
    throw new Error('Passphrase / PIN saat ini salah.');
  }

  const cryptoApi = getCrypto();
  const newSalt = cryptoApi.getRandomValues(new Uint8Array(16));
  const newKey = await deriveAesKey(cleanNext, newSalt, PBKDF2_ITERATIONS);
  activeCryptoKey = newKey;
  activeSaltBytes = newSalt;
  writeQueue = writeQueue.then(() => persistCurrentVault());
  await writeQueue;
  // Also refresh recovery checkpoint encryption with the rotated key if a checkpoint exists
  try {
    const recRaw = localStorage.getItem(RECOVERY_STORAGE_KEY);
    if (recRaw) {
      await saveRecoveryCheckpoint('passphrase_rotated');
    }
  } catch {
    // ignore recovery re-key failure
  }
}

export function lockVault() {
  activeCryptoKey = null;
  activeSaltBytes = null;
  memorySecrets = null;
  memoryDbState = null;
}

export async function resetDeviceVault() {
  await flushVaultWrites();
  lockVault();
  try {
    localStorage.removeItem(VAULT_STORAGE_KEY);
    localStorage.removeItem(RECOVERY_STORAGE_KEY);
    localStorage.removeItem(LEGACY_DB_KEY);
  } catch {
    // ignore
  }
}

export async function createEncryptedPairingLink({ passphrase, webhookUrl, apiToken, baseUrl }) {
  const cleanPass = String(passphrase || '');
  if (cleanPass.length < 4) {
    throw new Error('Masukkan Passphrase minimal 4 karakter untuk mengenkripsi link pairing.');
  }
  const cryptoApi = getCrypto();
  const salt = cryptoApi.getRandomValues(new Uint8Array(16));
  const key = await deriveAesKey(cleanPass, salt, PBKDF2_ITERATIONS);
  const env = await encryptWithKey(key, salt, PBKDF2_ITERATIONS, {
    v: 1,
    webhookUrl: String(webhookUrl || '').trim(),
    apiToken: String(apiToken || '').trim(),
    createdAt: new Date().toISOString()
  });
  const encoded = bytesToBase64Url(new TextEncoder().encode(JSON.stringify(env)));
  const cleanBase = String(baseUrl || (typeof window !== 'undefined' ? `${window.location.origin}${window.location.pathname}` : '')).split('#')[0];
  return `${cleanBase}#pair=${encoded}`;
}

export async function decryptPairingToken(pairToken, passphrase) {
  let envelope;
  try {
    const json = new TextDecoder().decode(base64UrlToBytes(pairToken));
    envelope = JSON.parse(json);
  } catch {
    throw new Error('Link pairing tidak valid atau terpotong.');
  }
  const saltBytes = base64UrlToBytes(envelope.salt);
  const ivBytes = base64UrlToBytes(envelope.iv);
  const ctBytes = base64UrlToBytes(envelope.ct);
  const key = await deriveAesKey(passphrase, saltBytes, Number(envelope.iter) || PBKDF2_ITERATIONS);

  let plainBuf;
  try {
    plainBuf = await getCrypto().subtle.decrypt(
      { name: 'AES-GCM', iv: ivBytes },
      key,
      ctBytes
    );
  } catch {
    throw new Error('Passphrase salah untuk membuka link pairing ini.');
  }

  const parsed = JSON.parse(new TextDecoder().decode(plainBuf));
  if (!parsed?.webhookUrl || !parsed?.apiToken) {
    throw new Error('Data pairing tidak lengkap.');
  }
  return {
    webhookUrl: String(parsed.webhookUrl).trim(),
    apiToken: String(parsed.apiToken).trim()
  };
}

export function extractPairingTokenFromHash(hashValue = typeof window !== 'undefined' ? window.location.hash : '') {
  const raw = String(hashValue || '').replace(/^#/, '');
  if (!raw) return '';
  const match = raw.match(/(?:^|&)pair=([^&]+)/);
  return match ? decodeURIComponent(match[1]) : '';
}
