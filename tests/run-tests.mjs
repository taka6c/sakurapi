import assert from 'node:assert/strict';
import vm from 'node:vm';

const storeMap = new Map();
globalThis.localStorage = {
  getItem: (k) => (storeMap.has(k) ? storeMap.get(k) : null),
  setItem: (k, v) => storeMap.set(k, String(v)),
  removeItem: (k) => storeMap.delete(k)
};

// --- 1. Date & Jakarta Timezone Normalization ---
const fmt = await import('file:///' + process.cwd().replace(/\\/g, '/') + '/client/src/lib/formatters.js');

assert.equal(fmt.normalizeJakartaDate('2026-12-03'), '2026-12-03');
assert.equal(fmt.normalizeJakartaDate('2026-12-02T17:00:00.000Z'), '2026-12-03');
assert.equal(fmt.normalizeJakartaDate('2026-12-03T00:00:00.000Z'), '2026-12-03');
assert.equal(fmt.normalizeJakartaDate('2026-12-03T16:30:00.000Z'), '2026-12-03');
assert.equal(fmt.normalizeJakartaDate('03/12/2026'), '2026-12-03');

assert.equal(fmt.normalizeJakartaMonth('2026-12'), '2026-12');
assert.equal(fmt.normalizeJakartaMonth('2026-11-30T17:00:00.000Z'), '2026-12');
assert.equal(fmt.normalizeJakartaMonth('2026-12-01T00:00:00.000Z'), '2026-12');

const sampleIso = fmt.buildJakartaIso('2026-12-03', new Date('2026-12-03T07:15:00.000Z'));
assert.equal(sampleIso, '2026-12-03T14:15:00+07:00');
assert.equal(fmt.formatTimeShort(sampleIso), '14:15');
assert.equal(fmt.formatTimeShort('2026-12-03T07:15:00.000Z'), '14:15');

// --- 2. Security Vault Encryption, Migration, Pairing & CloudStore Concurrency ---
const vault = await import('file:///' + process.cwd().replace(/\\/g, '/') + '/client/src/lib/securityVault.js');
const { cloudApi, normalizeStateShape } = await import('file:///' + process.cwd().replace(/\\/g, '/') + '/client/src/lib/cloudStore.js');
const { buildAppsScriptWithToken } = await import('file:///' + process.cwd().replace(/\\/g, '/') + '/client/src/lib/appsScriptV2.js');
const errTracker = await import('file:///' + process.cwd().replace(/\\/g, '/') + '/client/src/lib/errorTracker.js');

const TEST_URL = 'https://script.google.com/macros/s/SECRET_TEST_DEPLOY/exec';
storeMap.set('sakurapi_cloud_db_v1', JSON.stringify({
  accounts: [{ id: 'acc-1', name: 'BCA Utama', owner: 'Taka', type: 'bank', balance: 5000000 }],
  transactions: [{ id: 'tx-1', type: 'expense', amount: 75000, category: 'Makan & Minum', account_id: 'acc-1', note: 'Nasi Goreng', occurred_date: '2026-12-08' }],
  budgets: [],
  goals: [],
  bills: [],
  settings: { sheets_webhook_url: TEST_URL, daily_budget_limit: 200000 }
}));

assert.equal(vault.hasVault(), false);
await assert.rejects(() => cloudApi.getAccounts(), /VAULT_LOCKED/);

const legacy = vault.readLegacyPlaintextBackup();
const apiToken = vault.generateRandomAccessToken(24);
await vault.createVault({
  passphrase: 'pin-rahasia-2026',
  webhookUrl: TEST_URL,
  apiToken,
  initialDbState: normalizeStateShape(legacy)
});

assert.equal(vault.hasVault(), true);
assert.equal(vault.isVaultUnlocked(), true);
assert.equal(storeMap.get('sakurapi_cloud_db_v1'), undefined);

const vaultRaw = storeMap.get('sakurapi_vault_v1');
assert.equal(vaultRaw.includes('SECRET_TEST_DEPLOY'), false);
assert.equal(vaultRaw.includes(apiToken), false);
assert.equal(vaultRaw.includes('BCA Utama'), false);
assert.equal(vaultRaw.includes('Nasi Goreng'), false);

// Unlock rejection & passphrase rotation
vault.lockVault();
await assert.rejects(() => vault.unlockVault('pin-salah'));
await vault.unlockVault('pin-rahasia-2026');
await assert.rejects(() => vault.changeVaultPassphrase('pin-salah', 'pin-baru-99'));
await vault.changeVaultPassphrase('pin-rahasia-2026', 'pin-baru-99');
vault.lockVault();
await assert.rejects(() => vault.unlockVault('pin-rahasia-2026'));
await vault.unlockVault('pin-baru-99');

// Pairing link round-trip
const pairUrl = await vault.createEncryptedPairingLink({
  passphrase: 'pair-secret-88',
  webhookUrl: TEST_URL,
  apiToken,
  baseUrl: 'https://taka6c.github.io/sakurapi/'
});
assert.equal(pairUrl.includes(apiToken), false);
assert.equal(pairUrl.includes('SECRET_TEST_DEPLOY'), false);
const pairHash = vault.extractPairingTokenFromHash(new URL(pairUrl).hash);
await assert.rejects(() => vault.decryptPairingToken(pairHash, 'wrong-pass'));
const pairCreds = await vault.decryptPairingToken(pairHash, 'pair-secret-88');
assert.equal(pairCreds.webhookUrl, TEST_URL);
assert.equal(pairCreds.apiToken, apiToken);

// Concurrent pullSheets vs writes + Google Sheets shifted UTC Date recovery
let slowPull = true;
let lastPayload = null;
globalThis.fetch = async (_url, init) => {
  lastPayload = JSON.parse(init?.body || '{}');
  if (lastPayload.action === 'pull') {
    if (slowPull) {
      await new Promise((r) => setTimeout(r, 100));
    }
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({
        ok: true,
        version: 'v2',
        datasets: {
          Dompet: [['acc-1', 'BCA Utama', 'BCA', 'bank', 5000000, 0, 'bca', '[Pemilik: Taka]', 1, '2026-12-08']],
          Transaksi: [['tx-1', '2026-12-02T17:00:00.000Z', '2026-12-03T06:00:00.000Z', 'expense', 75000, 'Makan & Minum', 'acc-1', 'BCA Utama', '', '', 'Bakso', 'synced', '2026-12-08']],
          Anggaran: [['b-1', '2026-11-30T17:00:00.000Z', 'Makan & Minum', 1500000, '2026-12-08']],
          Target_Tabungan: [],
          Tenggat_Tagihan: [],
          Pengaturan_Alarm: [],
          Log_Alarm: []
        }
      })
    };
  }
  return { ok: true, status: 200, text: async () => JSON.stringify({ ok: true, version: 'v2' }) };
};

await cloudApi.updateSettings({ sheets_auto_sync: false });
await cloudApi.syncSheets();
assert.equal(lastPayload.auth_token, apiToken);
assert.equal(JSON.stringify(lastPayload.datasets).includes(apiToken), false);

// Race: slow forced pull starts, meanwhile user saves budget + goal
const racePull = cloudApi.pullSheets({ force: true });
await new Promise((r) => setTimeout(r, 15));
await cloudApi.saveBudget({ month: '2026-12', category: 'Transportasi', amount_limit: 900000 });
await cloudApi.createGoal({ name: 'Dana Darurat', target_amount: 10000000, saved_amount: 1000000, deadline: '2026-12-31' });
const raceRes = await racePull;
assert.equal(raceRes.skipped, true);
assert.equal(raceRes.reason, 'concurrent_local_write');

const goalsNow = await cloudApi.getGoals();
assert.equal(goalsNow.goals.length, 1);
assert.equal(goalsNow.goals[0].name, 'Dana Darurat');

// Clean pull recovers shifted UTC Date & Month to Jakarta
slowPull = false;
await cloudApi.syncSheets();
await cloudApi.pullSheets({ force: true });
const txsAfterPull = await cloudApi.getTransactions();
assert.equal(txsAfterPull.transactions[0].occurred_date, '2026-12-03');
const budAfterPull = await cloudApi.getBudgets('2026-12');
assert.equal(budAfterPull.categories[0].month, '2026-12');

// --- 3. Full JSON Backup & Restore (with secret redaction) ---
const backup = await cloudApi.exportFullBackup();
assert.equal(backup.app, 'RUMY WALLET');
assert.equal(JSON.stringify(backup).includes(TEST_URL), false);
assert.equal(JSON.stringify(backup).includes(apiToken), false);

await cloudApi.resetAllData();
assert.equal((await cloudApi.getAccounts()).accounts.length, 0);

const restored = await cloudApi.restoreFullBackup(backup);
assert.equal(restored.restored.accounts, 1);
assert.equal(restored.restored.transactions, 1);
assert.equal((await cloudApi.getAccounts()).accounts[0].name, 'BCA Utama');

// --- 4. Error Tracker Redaction ---
errTracker.clearErrorLogs();
errTracker.recordErrorLog('TestSync', new Error(`Gagal ke ${TEST_URL} {"auth_token":"${apiToken}"}`));
const report = errTracker.formatErrorLogsReport();
assert.equal(report.includes('SECRET_TEST_DEPLOY'), false);
assert.equal(report.includes(apiToken), false);
assert.ok(report.includes('[APPS_SCRIPT_URL_REDACTED]'));

// --- 5. Apps Script Auth Guard, Rate Limit & Revision Cache ---
const scriptWithToken = buildAppsScriptWithToken(apiToken);
const scriptCacheMap = new Map();
const scriptPropsMap = new Map();
const ctx = {
  Utilities: { getUuid: () => '12345678-abcd-ef00' },
  CacheService: {
    getScriptCache: () => ({
      get: (k) => (scriptCacheMap.has(k) ? scriptCacheMap.get(k) : null),
      put: (k, v) => scriptCacheMap.set(k, String(v))
    })
  },
  PropertiesService: {
    getScriptProperties: () => ({
      getProperty: (k) => (scriptPropsMap.has(k) ? scriptPropsMap.get(k) : null),
      setProperty: (k, v) => scriptPropsMap.set(k, String(v))
    })
  }
};
vm.runInNewContext(scriptWithToken, ctx);
assert.equal(ctx.isTokenAuthorized(''), false);
assert.equal(ctx.isTokenAuthorized('bad-token'), false);
assert.equal(ctx.isTokenAuthorized(apiToken), true);

const rl1 = ctx.checkRateLimit('test_rl', 2, 60);
const rl2 = ctx.checkRateLimit('test_rl', 2, 60);
const rl3 = ctx.checkRateLimit('test_rl', 2, 60);
assert.equal(rl1.allowed, true);
assert.equal(rl2.allowed, true);
assert.equal(rl3.allowed, false);

const revA = ctx.bumpSyncRevision();
assert.ok(revA.length > 5);
assert.equal(ctx.getSyncRevision(), revA);

// --- 6. Client Revision Unchanged Short-Circuit ---
let pullFetchMode = 'unchanged';
globalThis.fetch = async (_url, init) => {
  lastPayload = JSON.parse(init?.body || '{}');
  if (lastPayload.action === 'full_sync') {
    return {
      ok: true,
      status: 200,
      text: async () => JSON.stringify({ ok: true, version: 'v2', scriptVersion: 'v2.2', revision: 'rev-101' })
    };
  }
  if (lastPayload.action === 'pull') {
    if (pullFetchMode === 'unchanged') {
      return {
        ok: true,
        status: 200,
        text: async () => JSON.stringify({ ok: true, version: 'v2', scriptVersion: 'v2.2', unchanged: true, revision: 'rev-101' })
      };
    }
  }
  return { ok: true, status: 200, text: async () => JSON.stringify({ ok: false, code: 'RATE_LIMITED', error: 'Limit tercapai' }) };
};

const syncRes2 = await cloudApi.syncSheets();
assert.equal(syncRes2.revision, 'rev-101');
const pullUnchanged = await cloudApi.pullSheets({ force: true });
assert.equal(pullUnchanged.skipped, true);
assert.equal(pullUnchanged.unchanged, true);
pullFetchMode = 'error';
await assert.rejects(() => cloudApi.pullSheets({ force: true }), /Limit tercapai/);

console.log('ALL_PRODUCTION_TESTS_PASSED');
