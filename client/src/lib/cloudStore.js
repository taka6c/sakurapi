import {
  DEFAULT_OWNER_PHONES,
  DEFAULT_WALLET_OWNERS,
  buildJakartaIso,
  detectOwnerByPhoneInText,
  getTodayDate,
  getCurrentMonth,
  normalizeJakartaDate,
  normalizeJakartaMonth,
  shiftMonth
} from './formatters.js';
import { analyzeTransactionsAudit, suggestTransferTarget } from './smartAudit.js';
import {
  flushVaultWrites,
  getInMemoryDbState,
  getInMemorySecrets,
  getVaultStorageUsageBytes,
  hasRecoveryCheckpoint,
  isVaultUnlocked,
  queueEncryptedDbSave,
  restoreRecoveryCheckpoint,
  saveRecoveryCheckpoint,
  updateVaultSecrets
} from './securityVault.js';
import { recordErrorLog } from './errorTracker.js';

const SHORT_MONTHS_ID = ['Jan', 'Feb', 'Mar', 'Apr', 'Mei', 'Jun', 'Jul', 'Agu', 'Sep', 'Okt', 'Nov', 'Des'];

function encodeNoteWithOwner(note = '', owner = '') {
  const cleanNote = String(note || '').replace(/^\[Pemilik:\s*[^\]]+\]\s*/i, '').trim();
  const cleanOwner = String(owner || '').trim();
  if (!cleanOwner) return cleanNote;
  return cleanNote ? `[Pemilik: ${cleanOwner}] ${cleanNote}` : `[Pemilik: ${cleanOwner}]`;
}

function decodeOwnerFromNote(rawNote = '', fallbackOwner = 'Taka') {
  const s = String(rawNote || '');
  const m = s.match(/^\[Pemilik:\s*([^\]]+)\]\s*(.*)$/i);
  if (m) {
    return {
      owner: m[1].trim() || fallbackOwner,
      note: (m[2] || '').trim()
    };
  }
  return {
    owner: fallbackOwner,
    note: s.trim()
  };
}

function newId() {
  if (typeof crypto !== 'undefined' && crypto.randomUUID) {
    return crypto.randomUUID();
  }
  return 'sr-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 9);
}

function nowIso() {
  return new Date().toISOString();
}

function shiftDays(dateStr, deltaDays) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function formatMonthShort(monthStr) {
  const [y, m] = monthStr.split('-').map(Number);
  return `${SHORT_MONTHS_ID[m - 1] || m} ${String(y).slice(2)}`;
}

function getDefaultState() {
  return {
    accounts: [],
    transactions: [],
    budgets: [],
    goals: [],
    bills: [],
    alarms: [],
    deleted_tombstones: [],
    dirtyLocal: false,
    localWriteVersion: 0,
    hydratedFromSheets: false,
    settings: {
      profile_name: 'Taka & Salsa',
      profile_initials: 'TS',
      profile_avatar: '',
      wallet_owners: [...DEFAULT_WALLET_OWNERS],
      owner_phones: { ...DEFAULT_OWNER_PHONES },
      partner_phone_reconciled_v1: false,
      partner_reconciled_v2: false,
      partner_reconciled_v3: false,
      partner_reconciled_v4: false,
      nov_2026_mybca_imported_v1: false,
      cleaned_tx_signatures: [],
      daily_budget_limit: 150000,
      daily_alarm_enabled: true,
      daily_alarm_warning_80: true,
      daily_alarm_sound: 'chime',
      daily_alarm_volume: 0.8,
      daily_alarm_muted_date: '',
      sheets_mode: 'apps_script',
      sheets_webhook_url: '',
      sheets_spreadsheet_id: '',
      sheets_service_email: '',
      sheets_private_key_configured: false,
      sheets_auto_sync: true,
      sheets_last_sync: '',
      sheets_last_error: '',
      sheets_revision: '',
      sheets_script_version: '',
      sync_telemetry: {
        successCount: 0,
        failCount: 0,
        conflictMergedCount: 0,
        lastLatencyMs: 0,
        lastErrorAt: ''
      },
      demo_mode: false,
      custom_expense_categories: [],
      custom_income_categories: []
    }
  };
}

export function normalizeStateShape(parsed = {}) {
  const def = getDefaultState();
  const owners = Array.isArray(parsed.settings?.wallet_owners) && parsed.settings.wallet_owners.length > 0
    ? parsed.settings.wallet_owners
    : def.settings.wallet_owners;
  const defaultOwner = owners[0] || 'Taka';
  const normalizedAccounts = Array.isArray(parsed.accounts)
    ? parsed.accounts.map((a) => ({
        ...a,
        owner: String(a.owner || '').trim() || defaultOwner
      }))
    : [];
  const normalizedTransactions = Array.isArray(parsed.transactions)
    ? parsed.transactions.map((tx) => ({
        ...tx,
        occurred_date: normalizeJakartaDate(tx?.occurred_date || tx?.occurred_at, getTodayDate())
      }))
    : [];
  const normalizedBudgets = Array.isArray(parsed.budgets)
    ? parsed.budgets.map((b) => ({
        ...b,
        month: normalizeJakartaMonth(b?.month, getCurrentMonth())
      }))
    : [];
  const normalizedGoals = Array.isArray(parsed.goals)
    ? parsed.goals.map((g) => ({
        ...g,
        deadline: g?.deadline ? normalizeJakartaDate(g.deadline, '') : ''
      }))
    : [];
  const normalizedBills = Array.isArray(parsed.bills)
    ? parsed.bills.map((bill) => ({
        ...bill,
        due_date: normalizeJakartaDate(bill?.due_date, ''),
        last_paid_date: bill?.last_paid_date ? normalizeJakartaDate(bill.last_paid_date, '') : ''
      }))
    : [];
  const safeSettings = { ...(parsed.settings || {}) };
  delete safeSettings.sheets_api_token;
  return {
    ...def,
    ...parsed,
    accounts: normalizedAccounts,
    transactions: normalizedTransactions,
    budgets: normalizedBudgets,
    goals: normalizedGoals,
    bills: normalizedBills,
    deleted_tombstones: Array.isArray(parsed.deleted_tombstones) ? parsed.deleted_tombstones.slice(-150) : [],
    settings: {
      ...def.settings,
      ...safeSettings,
      wallet_owners: owners,
      owner_phones: {
        ...DEFAULT_OWNER_PHONES,
        ...(safeSettings.owner_phones || {})
      },
      cleaned_tx_signatures: Array.isArray(safeSettings.cleaned_tx_signatures)
        ? safeSettings.cleaned_tx_signatures
        : [],
      sync_telemetry: {
        ...def.settings.sync_telemetry,
        ...(safeSettings.sync_telemetry || {})
      },
      sheets_webhook_url: safeSettings.sheets_webhook_url || '',
      sheets_mode: safeSettings.sheets_mode || 'apps_script'
    }
  };
}

function recordTombstone(state, prefix, id) {
  if (!id) return;
  const key = `${prefix}:${String(id)}`;
  const existing = Array.isArray(state.deleted_tombstones) ? state.deleted_tombstones : [];
  state.deleted_tombstones = [
    ...existing.filter((t) => t?.key !== key),
    { key, deletedAt: nowIso() }
  ].slice(-150);
}

function parseMs(isoStr) {
  const t = Date.parse(String(isoStr || ''));
  return Number.isFinite(t) ? t : 0;
}

export function mergeStatesByTimestamp(localState, remoteState) {
  const tombMap = new Map();
  for (const t of [...(remoteState?.deleted_tombstones || []), ...(localState?.deleted_tombstones || [])]) {
    if (!t?.key) continue;
    const prev = tombMap.get(t.key);
    const ts = parseMs(t.deletedAt);
    if (!prev || ts >= prev.ms) {
      tombMap.set(t.key, { key: t.key, deletedAt: t.deletedAt, ms: ts });
    }
  }

  function mergeCollection(prefix, localArr = [], remoteArr = []) {
    const map = new Map();
    for (const item of remoteArr) {
      if (item?.id) map.set(item.id, item);
    }
    for (const item of localArr) {
      if (!item?.id) continue;
      const cur = map.get(item.id);
      if (!cur) {
        map.set(item.id, item);
      } else {
        const localTs = parseMs(item.updated_at || item.created_at);
        const remoteTs = parseMs(cur.updated_at || cur.created_at);
        if (localTs >= remoteTs) {
          map.set(item.id, item);
        }
      }
    }
    const merged = [];
    for (const item of map.values()) {
      const tomb = tombMap.get(`${prefix}:${item.id}`);
      const itemTs = parseMs(item.updated_at || item.created_at);
      if (tomb && tomb.ms > itemTs) {
        continue;
      }
      merged.push(item);
    }
    return merged;
  }

  const mergedBudgetsRaw = mergeCollection('bud', localState?.budgets, remoteState?.budgets);
  const budgetByMonthCat = new Map();
  for (const b of mergedBudgetsRaw) {
    const k = `${b.month}::${b.category}`;
    const prev = budgetByMonthCat.get(k);
    if (!prev || parseMs(b.updated_at || b.created_at) >= parseMs(prev.updated_at || prev.created_at)) {
      budgetByMonthCat.set(k, b);
    }
  }

  const mergedOwners = [];
  for (const o of [...(remoteState?.settings?.wallet_owners || []), ...(localState?.settings?.wallet_owners || [])]) {
    const clean = String(o || '').trim();
    if (clean && !mergedOwners.some((x) => x.toLowerCase() === clean.toLowerCase())) {
      mergedOwners.push(clean);
    }
  }

  const mergedExpCats = [...new Set([
    ...(remoteState?.settings?.custom_expense_categories || []),
    ...(localState?.settings?.custom_expense_categories || [])
  ])];
  const mergedIncCats = [...new Set([
    ...(remoteState?.settings?.custom_income_categories || []),
    ...(localState?.settings?.custom_income_categories || [])
  ])];

  return normalizeStateShape({
    ...(localState || {}),
    accounts: mergeCollection('acc', localState?.accounts, remoteState?.accounts),
    transactions: mergeCollection('tx', localState?.transactions, remoteState?.transactions),
    budgets: Array.from(budgetByMonthCat.values()),
    goals: mergeCollection('goal', localState?.goals, remoteState?.goals),
    bills: mergeCollection('bill', localState?.bills, remoteState?.bills),
    alarms: mergeCollection('alarm', localState?.alarms, remoteState?.alarms).slice(0, 60),
    deleted_tombstones: Array.from(tombMap.values())
      .sort((a, b) => a.ms - b.ms)
      .slice(-150)
      .map(({ key, deletedAt }) => ({ key, deletedAt })),
    dirtyLocal: true,
    localWriteVersion: (Number(localState?.localWriteVersion) || 0) + 1,
    settings: {
      ...(remoteState?.settings || {}),
      ...(localState?.settings || {}),
      wallet_owners: mergedOwners.length > 0 ? mergedOwners : [...DEFAULT_WALLET_OWNERS],
      custom_expense_categories: mergedExpCats,
      custom_income_categories: mergedIncCats
    }
  });
}

function loadState() {
  const secrets = getInMemorySecrets();
  const parsed = getInMemoryDbState();
  const normalized = normalizeStateShape(parsed);
  normalized.settings.sheets_webhook_url = secrets.webhookUrl || normalized.settings.sheets_webhook_url || '';
  normalized.settings.sheets_api_token_configured = Boolean(secrets.apiToken);
  return normalized;
}

function saveState(state) {
  const cleanSettings = { ...(state?.settings || {}) };
  delete cleanSettings.sheets_api_token;
  delete cleanSettings.sheets_api_token_configured;
  queueEncryptedDbSave({
    ...state,
    settings: cleanSettings
  });
}

function computeNetWorthSummary(accounts) {
  let totalAssets = 0;
  let totalLiabilities = 0;
  for (const acc of accounts) {
    const bal = Number(acc.balance || 0);
    if (bal >= 0) totalAssets += bal;
    else totalLiabilities += Math.abs(bal);
  }
  return {
    totalAssets,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities
  };
}

function computeDailyBudgetStatus(state, dateStr = getTodayDate()) {
  const s = state.settings;
  const limit = Math.max(0, Number(s.daily_budget_limit) || 0);
  const spent = state.transactions
    .filter((tx) => tx.type === 'expense' && tx.occurred_date === dateStr)
    .reduce((sum, tx) => sum + Number(tx.amount || 0), 0);

  const remaining = limit - spent;
  const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  const alarmEnabled = Boolean(s.daily_alarm_enabled);
  const warning80Enabled = Boolean(s.daily_alarm_warning_80);
  const isMutedToday = s.daily_alarm_muted_date === dateStr;

  let status = 'safe';
  if (limit > 0 && spent >= limit) status = 'exceeded';
  else if (limit > 0 && percent >= 80) status = 'warning';

  return {
    date: dateStr,
    limit,
    spent,
    remaining,
    percent,
    status,
    alarmEnabled,
    warning80Enabled,
    isMutedToday,
    sound: s.daily_alarm_sound || 'chime',
    volume: Number(s.daily_alarm_volume ?? 0.8)
  };
}

function applyTransactionBalance(state, tx, direction = 1) {
  const now = nowIso();
  const delta = Number(tx.amount || 0) * direction;
  const sourceAcc = state.accounts.find((a) => a.id === tx.account_id);

  if (tx.type === 'expense' && sourceAcc) {
    sourceAcc.balance = Number(sourceAcc.balance || 0) - delta;
    sourceAcc.updated_at = now;
  } else if (tx.type === 'income' && sourceAcc) {
    sourceAcc.balance = Number(sourceAcc.balance || 0) + delta;
    sourceAcc.updated_at = now;
  } else if (tx.type === 'transfer') {
    if (sourceAcc) {
      sourceAcc.balance = Number(sourceAcc.balance || 0) - delta;
      sourceAcc.updated_at = now;
    }
    const targetAcc = state.accounts.find((a) => a.id === tx.to_account_id);
    if (targetAcc) {
      targetAcc.balance = Number(targetAcc.balance || 0) + delta;
      targetAcc.updated_at = now;
    }
  } else if (tx.type === 'savings') {
    if (sourceAcc) {
      sourceAcc.balance = Number(sourceAcc.balance || 0) - delta;
      sourceAcc.updated_at = now;
    }
    const goal = state.goals.find((g) => g.id === tx.goal_id);
    if (goal) {
      goal.saved_amount = Math.max(0, Number(goal.saved_amount || 0) + delta);
      goal.updated_at = now;
      if (goal.status !== 'archived') {
        goal.status = goal.saved_amount >= goal.target_amount ? 'completed' : 'active';
      }
    }
  }
}

function enrichTransactions(state, rows) {
  const accMap = new Map(state.accounts.map((a) => [a.id, a]));
  const goalMap = new Map(state.goals.map((g) => [g.id, g.name]));
  const defaultOwner = state.settings?.wallet_owners?.[0] || 'Taka';
  return rows.map((tx) => {
    const src = accMap.get(tx.account_id);
    const dst = tx.to_account_id ? accMap.get(tx.to_account_id) : null;
    const srcOwner = src?.owner || defaultOwner;
    const dstOwner = dst?.owner || defaultOwner;
    return {
      ...tx,
      account_name: src ? `${src.name}` : 'Dompet dihapus',
      account_owner: src ? srcOwner : '',
      account_color: src?.color_theme || 'sage',
      to_account_name: tx.to_account_id ? (dst ? `${dst.name}` : 'Dompet dihapus') : null,
      to_account_owner: dst ? dstOwner : '',
      goal_name: tx.goal_id ? (goalMap.get(tx.goal_id) || 'Target dihapus') : null
    };
  });
}

// Call Google Apps Script using text/plain CORS simple request (no preflight OPTIONS block in browsers)
async function callAppsScriptDirect(webhookUrl, payload, overrideToken = '') {
  const secrets = isVaultUnlocked() ? getInMemorySecrets() : { webhookUrl: '', apiToken: '' };
  const url = (webhookUrl || secrets.webhookUrl || '').trim();
  if (!url) throw new Error('URL Web App Google Apps Script belum diisi.');
  const authToken = String(overrideToken || secrets.apiToken || '').trim();

  const res = await fetch(url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      ...payload,
      auth_token: authToken
    }),
    redirect: 'follow'
  });
  const text = await res.text();
  let parsed;
  try {
    parsed = JSON.parse(text);
  } catch {
    throw new Error(`Respon Apps Script tidak valid (HTTP ${res.status}). Pastikan akses Web App diset "Siapa saja" (Anyone).`);
  }
  if (!parsed.ok) {
    if (parsed.code === 'CONFLICT') {
      const conflictErr = new Error(parsed.error || 'Terdapat perubahan lebih baru di Google Sheets.');
      conflictErr.code = 'CONFLICT';
      conflictErr.revision = parsed.revision || '';
      throw conflictErr;
    }
    if (parsed.code === 'UNAUTHORIZED') {
      throw new Error('Akses ditolak Google Apps Script: Token Rahasia belum cocok dengan Code.gs. Perbarui Code.gs & Deploy versi baru dari menu Pengaturan.');
    }
    if (parsed.code === 'RATE_LIMITED' || parsed.code === 'AUTH_LOCKED' || parsed.code === 'BUSY') {
      throw new Error(parsed.error || 'Apps Script sedang sibuk atau dibatasi sementara. Coba lagi sebentar.');
    }
    throw new Error(parsed.error || 'Google Apps Script mengembalikan kegagalan.');
  }
  return parsed;
}

function buildDatasets(state) {
  const defaultOwner = state.settings?.wallet_owners?.[0] || 'Taka';
  const accMap = new Map(
    state.accounts.map((a) => {
      const owner = a.owner || defaultOwner;
      const label = a.name.toLowerCase().includes(owner.toLowerCase()) ? a.name : `[${owner}] ${a.name}`;
      return [a.id, label];
    })
  );
  return {
    Transaksi: state.transactions.map((tx) => [
      tx.id,
      tx.occurred_date,
      tx.occurred_at,
      tx.type,
      Number(tx.amount),
      tx.category,
      tx.account_id,
      accMap.get(tx.account_id) || '',
      tx.to_account_id || '',
      tx.goal_id || '',
      tx.note || '',
      'synced',
      tx.updated_at
    ]),
    Dompet: state.accounts.map((a) => [
      a.id,
      a.name,
      a.provider || '',
      a.type,
      Number(a.balance),
      Number(a.credit_limit || 0),
      a.color_theme || 'sage',
      encodeNoteWithOwner(a.note || '', a.owner || defaultOwner),
      Number(a.sort_order || 0),
      a.updated_at
    ]),
    Anggaran: state.budgets.map((b) => [
      b.id,
      b.month,
      b.category,
      Number(b.amount_limit),
      b.updated_at
    ]),
    Target_Tabungan: state.goals.map((g) => [
      g.id,
      g.name,
      g.icon || 'shield',
      g.color || 'sage',
      Number(g.target_amount),
      Number(g.saved_amount),
      g.deadline || '',
      g.priority || 'sedang',
      g.status || 'active',
      g.note || '',
      g.updated_at
    ]),
    Tenggat_Tagihan: (state.bills || []).map((bill) => [
      bill.id,
      bill.name || '',
      Number(bill.amount || 0),
      bill.due_date || '',
      bill.category || 'Cicilan & Leasing',
      bill.account_id || '',
      bill.recurring || 'monthly',
      bill.status || 'unpaid',
      bill.last_paid_date || '',
      bill.note || '',
      bill.updated_at || bill.created_at || nowIso()
    ]),
    Pengaturan_Alarm: [
      ['profile_name', state.settings?.profile_name || 'Taka & Salsa', 'Nama Profil', nowIso()],
      ['profile_initials', state.settings?.profile_initials || 'TS', 'Inisial Profil', nowIso()],
      ['wallet_owners', JSON.stringify(state.settings?.wallet_owners || [...DEFAULT_WALLET_OWNERS]), 'Daftar Pemilik Dompet', nowIso()],
      ['owner_phones', JSON.stringify(state.settings?.owner_phones || { ...DEFAULT_OWNER_PHONES }), 'Nomor HP Pasangan', nowIso()],
      ['daily_budget_limit', String(Number(state.settings?.daily_budget_limit || 0)), 'Batas Belanja Harian (Rp)', nowIso()],
      ['daily_alarm_enabled', String(Boolean(state.settings?.daily_alarm_enabled)), 'Alarm Harian Aktif', nowIso()],
      ['daily_alarm_warning_80', String(Boolean(state.settings?.daily_alarm_warning_80)), 'Peringatan 80% Aktif', nowIso()],
      ['daily_alarm_sound', state.settings?.daily_alarm_sound || 'chime', 'Nada Alarm', nowIso()],
      ['daily_alarm_volume', String(Number(state.settings?.daily_alarm_volume ?? 0.8)), 'Volume Alarm', nowIso()],
      ['daily_alarm_muted_date', state.settings?.daily_alarm_muted_date || '', 'Tanggal Alarm Dimatikan', nowIso()],
      ['custom_expense_categories', JSON.stringify(Array.isArray(state.settings?.custom_expense_categories) ? state.settings.custom_expense_categories : []), 'Kategori Pengeluaran Custom', nowIso()],
      ['custom_income_categories', JSON.stringify(Array.isArray(state.settings?.custom_income_categories) ? state.settings.custom_income_categories : []), 'Kategori Pemasukan Custom', nowIso()],
      ['deleted_tombstones', JSON.stringify(Array.isArray(state.deleted_tombstones) ? state.deleted_tombstones.slice(-150) : []), 'Catatan Penghapusan Anti-Bentrok', nowIso()]
    ],
    Log_Alarm: [
      [
        '__RUMY_SETTINGS__',
        getTodayDate(),
        Number(state.settings?.daily_budget_limit || 0),
        0,
        JSON.stringify({
          profile_name: state.settings?.profile_name || 'Taka & Salsa',
          profile_initials: state.settings?.profile_initials || 'TS',
          wallet_owners: state.settings?.wallet_owners || [...DEFAULT_WALLET_OWNERS],
          owner_phones: state.settings?.owner_phones || { ...DEFAULT_OWNER_PHONES },
          daily_budget_limit: Number(state.settings?.daily_budget_limit || 0),
          daily_alarm_enabled: Boolean(state.settings?.daily_alarm_enabled),
          daily_alarm_warning_80: Boolean(state.settings?.daily_alarm_warning_80),
          daily_alarm_sound: state.settings?.daily_alarm_sound || 'chime',
          daily_alarm_volume: Number(state.settings?.daily_alarm_volume ?? 0.8),
          daily_alarm_muted_date: state.settings?.daily_alarm_muted_date || '',
          custom_expense_categories: Array.isArray(state.settings?.custom_expense_categories) ? state.settings.custom_expense_categories : [],
          custom_income_categories: Array.isArray(state.settings?.custom_income_categories) ? state.settings.custom_income_categories : []
        }),
        'SETTINGS',
        nowIso()
      ],
      ...(state.bills || []).map((bill) => [
        `__RUMY_BILL__:${bill.id}`,
        bill.due_date || '',
        Number(bill.amount || 0),
        0,
        JSON.stringify(bill),
        bill.status || 'unpaid',
        bill.updated_at || bill.created_at || nowIso()
      ]),
      ...(state.alarms || []).map((al) => [
        al.id,
        al.triggered_date,
        Number(al.daily_limit),
        Number(al.spent_amount),
        al.transaction_id || '',
        al.acknowledged ? 'Ya' : 'Belum',
        al.created_at
      ])
    ]
  };
}

let autoSyncRunning = false;
let autoSyncQueued = false;
let lastLocalMutationAt = 0;

function triggerCloudAutoSync() {
  lastLocalMutationAt = Date.now();
  const state = loadState();
  state.dirtyLocal = true;
  state.localWriteVersion = (Number(state.localWriteVersion) || 0) + 1;
  saveState(state);

  if (state.settings.sheets_mode !== 'apps_script' || !state.settings.sheets_auto_sync || !state.settings.sheets_webhook_url) {
    return;
  }
  if (autoSyncRunning) {
    autoSyncQueued = true;
    return;
  }
  autoSyncRunning = true;
  setTimeout(async () => {
    try {
      await cloudApi.syncSheets();
    } catch {
      // error stored in settings.sheets_last_error
    } finally {
      autoSyncRunning = false;
      if (autoSyncQueued) {
        autoSyncQueued = false;
        triggerCloudAutoSync();
      }
    }
  }, 80);
}

let initialHydratePromise = null;
let sessionHydrated = false;
let lastPullAt = 0;

export function resetSessionHydration() {
  initialHydratePromise = null;
  sessionHydrated = false;
  lastPullAt = 0;
  autoSyncRunning = false;
  autoSyncQueued = false;
}

function hasUnsyncedLocalChanges(state) {
  return Boolean(state?.dirtyLocal) || (state?.transactions || []).some((tx) => tx.sync_status === 'pending');
}

async function ensureHydratedFromSheets() {
  if (sessionHydrated) return;
  const state = loadState();
  if (state.settings.sheets_mode !== 'apps_script' || !state.settings.sheets_webhook_url) {
    sessionHydrated = true;
    return;
  }
  const hasPending = hasUnsyncedLocalChanges(state);
  if (!initialHydratePromise) {
    initialHydratePromise = (async () => {
      try {
        if (hasPending) {
          await cloudApi.syncSheets();
        } else {
          await cloudApi.pullSheets({ force: true });
        }
      } catch {
        // keep local cache if offline
      } finally {
        sessionHydrated = true;
        lastPullAt = Date.now();
        initialHydratePromise = null;
      }
    })();
  }
  await initialHydratePromise;
}

function buildTxSignature(tx) {
  const d = String(tx?.occurred_date || '').slice(0, 10);
  const amt = Math.round(Number(tx?.amount || 0));
  const normNote = String(tx?.note || '')
    .toLowerCase()
    .replace(/[^a-z0-9]/g, '')
    .slice(0, 48);
  return `${d}|${amt}|${normNote}`;
}

function recordCleanedSignature(state, tx) {
  const sig = buildTxSignature(tx);
  if (!sig || sig === '|0|') return;
  const list = Array.isArray(state.settings.cleaned_tx_signatures)
    ? state.settings.cleaned_tx_signatures
    : [];
  if (!list.includes(sig)) {
    state.settings.cleaned_tx_signatures = [...list, sig].slice(-500);
  }
}

function reconcilePartnerDataInternal(state) {
  const now = nowIso();
  const today = getTodayDate();
  let fixedTransfers = 0;
  let revertedToExpense = 0;
  let convertedToTransfer = 0;
  let deletedDuplicates = 0;
  let zeroedCashCount = 0;
  let zeroedCashAmount = 0;

  const accMap = new Map(state.accounts.map((a) => [a.id, a]));
  const fallbackAccountId =
    state.accounts.find((a) => a.type === 'bank')?.id ||
    state.accounts[0]?.id ||
    null;

  // Step 1: Seleksi & perbaiki tipe transaksi (Pengeluaran vs Pemasukan vs Transfer) + yang tidak terlacak -> Lainnya
  for (let i = 0; i < state.transactions.length; i++) {
    const tx = state.transactions[i];
    if (!tx.account_id || !accMap.has(tx.account_id)) {
      if (fallbackAccountId) {
        tx.account_id = fallbackAccountId;
      }
    }

    const enrichedTx = {
      ...tx,
      account_name: accMap.get(tx.account_id)?.name || '',
      account_owner: accMap.get(tx.account_id)?.owner || ''
    };
    const noteUpper = String(tx.note || '').toUpperCase();
    const hasPhone = /(?:\+?62|0)8\d[\d\s-]{6,13}/.test(String(tx.note || ''));
    const phoneOwner = detectOwnerByPhoneInText(tx.note || '', state.settings);

    if (tx.type === 'transfer') {
      const toAcc = accMap.get(tx.to_account_id);
      const isBrokenTransfer = !tx.to_account_id || !toAcc || tx.to_account_id === tx.account_id;
      const isBillOrHousePayment = /\b(RUMAH|KONTRAKAN|SEWA|KOST|CICILAN|KPR|ANGSURAN|LISTRIK|PLN|PDAM|WIFI|INTERNET|BPJS|PAJAK|QRIS|MERCHANT|INDOMARET|ALFAMART|GOFOOD|GRABFOOD|TAGIHAN)\b/i.test(noteUpper);
      const target = suggestTransferTarget({ ...enrichedTx, type: 'expense' }, state.accounts, state.settings);
      const looksLikeExternalTransferOrTopup =
        hasPhone ||
        /(GOPAY|DANA|OVO|SHOPEEPAY|LINKAJA|QRIS|VIRTUAL ACCOUNT|TRSF|BI-FAST|TRANSFER|TF\b|TOP\s*UP|TOPUP|70001|39010)/.test(noteUpper);

      const toIsEwalletOrCash = toAcc && (toAcc.type === 'ewallet' || toAcc.type === 'cash' || /GOPAY|DANA/i.test(`${toAcc.provider || ''} ${toAcc.name || ''}`));

      if (
        isBrokenTransfer ||
        isBillOrHousePayment ||
        (hasPhone && !phoneOwner) ||
        (toIsEwalletOrCash && !target) ||
        (looksLikeExternalTransferOrTopup && !target)
      ) {
        applyTransactionBalance(state, tx, -1);
        const revertedCat = /\b(RUMAH|KONTRAKAN|SEWA|KOST|CICILAN|KPR|ANGSURAN)\b/i.test(noteUpper)
          ? 'Cicilan & Leasing'
          : (tx.category === 'Transfer Saldo' || !tx.category ? 'Lainnya' : tx.category);
        const nextTx = {
          ...tx,
          type: 'expense',
          category: revertedCat,
          to_account_id: null,
          sync_status: 'pending',
          updated_at: now
        };
        state.transactions[i] = nextTx;
        applyTransactionBalance(state, nextTx, 1);
        revertedToExpense += 1;
        continue;
      }

      if (target && target.id !== tx.to_account_id) {
        applyTransactionBalance(state, tx, -1);
        const nextTx = {
          ...tx,
          to_account_id: target.id,
          sync_status: 'pending',
          updated_at: now
        };
        state.transactions[i] = nextTx;
        applyTransactionBalance(state, nextTx, 1);
        fixedTransfers += 1;
      }
    } else if (tx.type === 'expense') {
      if (!tx.category || tx.category === 'Transfer Saldo') {
        tx.category = 'Lainnya';
      }
      const target = suggestTransferTarget(enrichedTx, state.accounts, state.settings);
      if (target) {
        applyTransactionBalance(state, tx, -1);
        const nextTx = {
          ...tx,
          type: 'transfer',
          category: 'Transfer Saldo',
          to_account_id: target.id,
          sync_status: 'pending',
          updated_at: now
        };
        state.transactions[i] = nextTx;
        applyTransactionBalance(state, nextTx, 1);
        convertedToTransfer += 1;
      }
    } else if (tx.type === 'income') {
      if (!tx.category || tx.category === 'Transfer Saldo') {
        tx.category = 'Lainnya';
      }
    }
  }

  // Step 2: Hapus semua transaksi double & bolak-balik (simpan signature agar tidak masuk lagi saat import ulang)
  const enrichedAfterTypeFix = state.transactions.map((t) => ({
    ...t,
    account_name: accMap.get(t.account_id)?.name || '',
    account_owner: accMap.get(t.account_id)?.owner || ''
  }));
  const audit = analyzeTransactionsAudit({
    transactions: enrichedAfterTypeFix,
    accounts: state.accounts,
    settings: state.settings,
    periodMode: 'all'
  });

  const idsToDelete = new Set();
  for (const item of audit.duplicates.exactList) {
    idsToDelete.add(item.duplicate.id);
    recordCleanedSignature(state, item.duplicate);
  }
  for (const rev of audit.duplicates.reversalList) {
    idsToDelete.add(rev.expenseTx.id);
    idsToDelete.add(rev.incomeTx.id);
    recordCleanedSignature(state, rev.expenseTx);
    recordCleanedSignature(state, rev.incomeTx);
  }
  for (const cross of audit.duplicates.crossWalletList) {
    const expNoteUpper = String(cross.expenseTx.note || '').toUpperCase();
    const isBill = /\b(RUMAH|KONTRAKAN|SEWA|KOST|CICILAN|KPR|ANGSURAN|LISTRIK|PLN|PDAM|WIFI|INTERNET|BPJS|PAJAK|QRIS|MERCHANT|INDOMARET|ALFAMART|GOFOOD|GRABFOOD|TAGIHAN)\b/i.test(expNoteUpper);
    if (!isBill && cross.incomeTx.account_id && accMap.has(cross.incomeTx.account_id)) {
      const idx = state.transactions.findIndex((t) => t.id === cross.expenseTx.id);
      if (idx !== -1 && !idsToDelete.has(cross.expenseTx.id)) {
        const oldTx = state.transactions[idx];
        applyTransactionBalance(state, oldTx, -1);
        const nextTx = {
          ...oldTx,
          type: 'transfer',
          category: 'Transfer Saldo',
          to_account_id: cross.incomeTx.account_id,
          sync_status: 'pending',
          updated_at: now
        };
        state.transactions[idx] = nextTx;
        applyTransactionBalance(state, nextTx, 1);
        convertedToTransfer += 1;
      }
    }
    idsToDelete.add(cross.incomeTx.id);
    recordCleanedSignature(state, cross.incomeTx);
  }

  if (idsToDelete.size > 0) {
    for (const tx of state.transactions) {
      if (idsToDelete.has(tx.id)) {
        applyTransactionBalance(state, tx, -1);
        deletedDuplicates += 1;
      }
    }
    state.transactions = state.transactions.filter((t) => !idsToDelete.has(t.id));
  }

  // Step 3: Nolkan Cash Tunai, GoPay, DANA, dan BCA Taka; dana yang tidak terlacak masuk ke Pengeluaran Lainnya
  for (const acc of state.accounts) {
    const labelStr = `${acc.provider || ''} ${acc.name || ''}`;
    const isTakaBca =
      String(acc.owner || '').trim().toLowerCase() === 'taka' &&
      /\bBCA\b/i.test(labelStr);
    const isEmptyWallet =
      acc.type === 'cash' ||
      acc.type === 'ewallet' ||
      /GOPAY|DANA|CASH|TUNAI/i.test(labelStr) ||
      isTakaBca;
    if (!isEmptyWallet) continue;

    const currentBal = Math.round(Number(acc.balance || 0));
    if (currentBal > 0) {
      const expenseTx = {
        id: newId(),
        type: 'expense',
        amount: currentBal,
        category: 'Lainnya',
        account_id: acc.id,
        to_account_id: null,
        goal_id: null,
        note: `Pengeluaran lainnya (selisih saldo ${acc.name} = Rp 0 / tidak tercatat)`,
        occurred_date: today,
        occurred_at: `${today}T12:00:00+07:00`,
        sync_status: 'pending',
        is_demo: acc.is_demo || 0,
        created_at: now,
        updated_at: now
      };
      state.transactions.unshift(expenseTx);
      applyTransactionBalance(state, expenseTx, 1);
      acc.balance = 0;
      acc.updated_at = now;
      zeroedCashCount += 1;
      zeroedCashAmount += currentBal;
    } else if (currentBal < 0) {
      acc.balance = 0;
      acc.updated_at = now;
      zeroedCashCount += 1;
    }
  }

  state.settings.partner_phone_reconciled_v1 = true;
  state.settings.partner_reconciled_v2 = true;
  state.settings.partner_reconciled_v3 = true;
  state.settings.partner_reconciled_v4 = true;
  return {
    fixedTransfers,
    revertedToExpense,
    convertedToTransfer,
    deletedDuplicates,
    zeroedCashCount,
    zeroedCashAmount
  };
}

function applyRemoteDatasetsToState(state, res = {}) {
  const datasets = res.datasets || {};
  const now = nowIso();
  const today = getTodayDate();
  const fallbackMonth = getCurrentMonth();

  const dompetRows = Array.isArray(datasets.Dompet) ? datasets.Dompet : [];
  const goalRows = Array.isArray(datasets.Target_Tabungan) ? datasets.Target_Tabungan : [];
  const budgetRows = Array.isArray(datasets.Anggaran) ? datasets.Anggaran : [];
  const txRows = Array.isArray(datasets.Transaksi) ? datasets.Transaksi : [];
  const billRows = Array.isArray(datasets.Tenggat_Tagihan) ? datasets.Tenggat_Tagihan : [];
  const settingRows = Array.isArray(datasets.Pengaturan_Alarm) ? datasets.Pengaturan_Alarm : [];
  const alarmRows = Array.isArray(datasets.Log_Alarm) ? datasets.Log_Alarm : [];
  const isV2Remote = res.version === 'v2' || settingRows.length > 0;

  if (res.revision) {
    state.settings.sheets_revision = String(res.revision);
  }
  if (res.scriptVersion || res.version) {
    state.settings.sheets_script_version = String(res.scriptVersion || res.version);
  }

  if (
    dompetRows.length > 0 ||
    txRows.length > 0 ||
    goalRows.length > 0 ||
    budgetRows.length > 0 ||
    billRows.length > 0 ||
    settingRows.length > 0 ||
    alarmRows.length > 0
  ) {
    const defaultOwner = state.settings?.wallet_owners?.[0] || 'Taka';
    state.accounts = dompetRows
      .filter((r) => r[0] && r[1])
      .map((r, i) => {
        const decoded = decodeOwnerFromNote(String(r[7] || ''), defaultOwner);
        if (decoded.owner && !state.settings.wallet_owners.some((o) => o.toLowerCase() === decoded.owner.toLowerCase())) {
          state.settings.wallet_owners.push(decoded.owner);
        }
        return {
          id: String(r[0]),
          name: String(r[1]),
          owner: decoded.owner,
          provider: String(r[2] || ''),
          type: ['bank', 'ewallet', 'cash', 'credit', 'savings'].includes(r[3]) ? r[3] : 'bank',
          balance: Number(r[4]) || 0,
          credit_limit: Number(r[5]) || 0,
          color_theme: String(r[6] || 'sage'),
          note: decoded.note,
          sort_order: Number(r[8]) || i + 1,
          is_demo: 0,
          created_at: now,
          updated_at: String(r[9] || now)
        };
      });

    const cloudHasSettingsRow =
      settingRows.length > 0 ||
      alarmRows.some((r) => String(r[0] || '') === '__RUMY_SETTINGS__');

    if (goalRows.length > 0 || (isV2Remote && cloudHasSettingsRow)) {
      state.goals = goalRows
        .filter((r) => r[0] && r[1])
        .map((r) => ({
          id: String(r[0]),
          name: String(r[1]),
          icon: String(r[2] || 'shield'),
          color: String(r[3] || 'sage'),
          target_amount: Math.max(1, Number(r[4]) || 1),
          saved_amount: Math.max(0, Number(r[5]) || 0),
          deadline: r[6] ? normalizeJakartaDate(r[6], '') : '',
          priority: ['tinggi', 'sedang', 'rendah'].includes(r[7]) ? r[7] : 'sedang',
          status: ['active', 'completed', 'archived'].includes(r[8]) ? r[8] : 'active',
          note: String(r[9] || ''),
          is_demo: 0,
          created_at: now,
          updated_at: String(r[10] || now)
        }));
    } else if ((state.goals || []).length > 0) {
      state.dirtyLocal = true;
    }

    if (budgetRows.length > 0 || (isV2Remote && cloudHasSettingsRow)) {
      state.budgets = budgetRows
        .filter((r) => r[0] && r[1] && r[2])
        .map((r) => ({
          id: String(r[0]),
          month: normalizeJakartaMonth(r[1], fallbackMonth),
          category: String(r[2]),
          amount_limit: Math.max(1, Number(r[3]) || 1),
          is_demo: 0,
          created_at: now,
          updated_at: String(r[4] || now)
        }));
    } else if ((state.budgets || []).length > 0) {
      state.dirtyLocal = true;
    }

    state.transactions = txRows
      .filter((r) => r[0] && r[6])
      .map((r) => {
        const occurredDate = normalizeJakartaDate(r[1], today);
        return {
          id: String(r[0]),
          type: ['expense', 'income', 'transfer', 'savings'].includes(r[3]) ? r[3] : 'expense',
          amount: Math.max(1, Number(r[4]) || 1),
          category: String(r[5] || 'Lainnya'),
          account_id: String(r[6]),
          to_account_id: r[8] ? String(r[8]) : null,
          goal_id: r[9] ? String(r[9]) : null,
          note: String(r[10] || ''),
          occurred_date: occurredDate,
          occurred_at: String(r[2] || `${occurredDate}T12:00:00+07:00`),
          sync_status: 'synced',
          is_demo: 0,
          created_at: now,
          updated_at: String(r[12] || now)
        };
      });

    const parsedBills = [];
    const parsedAlarms = [];
    let hasSettingsSnapshot = false;

    if (settingRows.length > 0) {
      const remoteMap = {};
      for (const sr of settingRows) {
        const k = String(sr[0] || '').trim();
        const v = sr[1];
        if (!k) continue;
        if (k === 'daily_budget_limit' || k === 'daily_alarm_volume') {
          remoteMap[k] = Number(v) || 0;
        } else if (k === 'daily_alarm_enabled' || k === 'daily_alarm_warning_80') {
          remoteMap[k] = String(v).toLowerCase() === 'true';
        } else if (k === 'daily_alarm_muted_date') {
          remoteMap[k] = v ? normalizeJakartaDate(v, '') : '';
        } else if (k === 'deleted_tombstones') {
          try {
            const tombs = JSON.parse(String(v));
            if (Array.isArray(tombs)) {
              state.deleted_tombstones = tombs.slice(-150);
            }
          } catch {
            // ignore
          }
        } else if (k === 'wallet_owners' || k === 'owner_phones' || k === 'custom_expense_categories' || k === 'custom_income_categories') {
          try {
            remoteMap[k] = JSON.parse(String(v));
          } catch {
            // ignore
          }
        } else {
          remoteMap[k] = String(v ?? '');
        }
      }
      const activeSecrets = getInMemorySecrets();
      state.settings = {
        ...state.settings,
        ...remoteMap,
        sheets_webhook_url: activeSecrets.webhookUrl || state.settings.sheets_webhook_url || '',
        sheets_mode: state.settings.sheets_mode || 'apps_script'
      };
      hasSettingsSnapshot = true;
    }

    if (billRows.length > 0) {
      for (const br of billRows) {
        if (!br[0] || !br[1]) continue;
        parsedBills.push({
          id: String(br[0]),
          name: String(br[1]),
          amount: Math.max(1, Number(br[2]) || 1),
          due_date: normalizeJakartaDate(br[3], ''),
          category: String(br[4] || 'Cicilan & Leasing'),
          account_id: String(br[5] || ''),
          recurring: br[6] === 'once' ? 'once' : 'monthly',
          status: br[7] === 'paid' ? 'paid' : 'unpaid',
          last_paid_date: br[8] ? normalizeJakartaDate(br[8], '') : '',
          note: String(br[9] || ''),
          created_at: now,
          updated_at: String(br[10] || now)
        });
      }
    }

    for (const r of alarmRows) {
      const rowId = String(r[0] || '');
      if (!rowId) continue;
      if (rowId === '__RUMY_SETTINGS__') {
        if (!hasSettingsSnapshot) {
          try {
            const remoteSettings = JSON.parse(String(r[4] || '{}'));
            const activeSecrets = getInMemorySecrets();
            state.settings = {
              ...state.settings,
              ...remoteSettings,
              sheets_webhook_url: activeSecrets.webhookUrl || state.settings.sheets_webhook_url || '',
              sheets_mode: state.settings.sheets_mode || 'apps_script'
            };
            hasSettingsSnapshot = true;
          } catch {
            // ignore malformed settings json
          }
        }
      } else if (rowId.startsWith('__RUMY_BILL__:')) {
        if (billRows.length === 0) {
          try {
            const billObj = JSON.parse(String(r[4] || '{}'));
            if (billObj && billObj.id && billObj.name) {
              parsedBills.push({
                ...billObj,
                due_date: normalizeJakartaDate(billObj.due_date, ''),
                last_paid_date: billObj.last_paid_date ? normalizeJakartaDate(billObj.last_paid_date, '') : ''
              });
            }
          } catch {
            // ignore malformed bill json
          }
        }
      } else {
        parsedAlarms.push({
          id: rowId,
          triggered_date: normalizeJakartaDate(r[1], ''),
          daily_limit: Number(r[2]) || 0,
          spent_amount: Number(r[3]) || 0,
          transaction_id: String(r[4] || ''),
          acknowledged: String(r[5] || '').toLowerCase() === 'ya',
          created_at: String(r[6] || now)
        });
      }
    }

    if (parsedBills.length > 0 || (isV2Remote && hasSettingsSnapshot)) {
      state.bills = parsedBills;
    } else if ((state.bills || []).length > 0 || Number(state.settings?.daily_budget_limit || 150000) !== 150000) {
      state.dirtyLocal = true;
    }
    state.alarms = parsedAlarms;
  }
}

export const cloudApi = {
  async getAccounts() {
    await ensureHydratedFromSheets();
    const state = loadState();
    const sorted = [...state.accounts].sort((a, b) => (a.sort_order || 0) - (b.sort_order || 0));
    return {
      accounts: sorted,
      summary: computeNetWorthSummary(sorted)
    };
  },

  async createAccount(body) {
    const state = loadState();
    const now = nowIso();
    const defaultOwner = state.settings?.wallet_owners?.[0] || 'Taka';
    const cleanOwner = String(body.owner || defaultOwner).trim() || defaultOwner;
    if (!state.settings.wallet_owners.some((o) => o.toLowerCase() === cleanOwner.toLowerCase())) {
      state.settings.wallet_owners = [...state.settings.wallet_owners, cleanOwner];
    }
    const maxOrder = state.accounts.reduce((m, a) => Math.max(m, Number(a.sort_order || 0)), 0);
    const account = {
      id: newId(),
      name: String(body.name || '').trim(),
      owner: cleanOwner,
      provider: String(body.provider || '').trim(),
      type: body.type || 'bank',
      balance: Number(body.balance) || 0,
      credit_limit: Number(body.credit_limit) || 0,
      color_theme: body.color_theme || 'sage',
      note: String(body.note || '').trim(),
      sort_order: maxOrder + 1,
      is_demo: 0,
      created_at: now,
      updated_at: now
    };
    state.accounts.push(account);
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      account,
      accounts: state.accounts,
      summary: computeNetWorthSummary(state.accounts)
    };
  },

  async createCouplePresetAccounts(ownerNames = ['Taka', 'Salsa']) {
    const state = loadState();
    const now = nowIso();
    let maxOrder = state.accounts.reduce((m, a) => Math.max(m, Number(a.sort_order || 0)), 0);
    const presetsPerPerson = [
      { suffix: 'BCA', provider: 'BCA', type: 'bank', color_theme: 'bca', note: 'Rekening BCA utama' },
      { suffix: 'SeaBank', provider: 'SeaBank', type: 'savings', color_theme: 'seabank', note: 'Tabungan SeaBank' },
      { suffix: 'GoPay', provider: 'GoPay', type: 'ewallet', color_theme: 'gopay', note: 'Dompet digital GoPay' },
      { suffix: 'DANA', provider: 'DANA', type: 'ewallet', color_theme: 'dana', note: 'Dompet digital DANA' },
      { suffix: 'Cash Tunai', provider: 'Uang Tunai', type: 'cash', color_theme: 'sage', note: 'Uang tunai yang dipegang' }
    ];

    let createdCount = 0;
    for (const rawOwner of ownerNames) {
      const owner = String(rawOwner || '').trim();
      if (!owner) continue;
      if (!state.settings.wallet_owners.some((o) => o.toLowerCase() === owner.toLowerCase())) {
        state.settings.wallet_owners.push(owner);
      }
      for (const p of presetsPerPerson) {
        const fullName = `${p.suffix} ${owner}`;
        const exists = state.accounts.some(
          (a) =>
            String(a.owner || '').toLowerCase() === owner.toLowerCase() &&
            (String(a.provider || '').toLowerCase() === p.provider.toLowerCase() ||
              String(a.name || '').toLowerCase() === fullName.toLowerCase())
        );
        if (exists) continue;
        maxOrder += 1;
        state.accounts.push({
          id: newId(),
          name: fullName,
          owner,
          provider: p.provider,
          type: p.type,
          balance: 0,
          credit_limit: 0,
          color_theme: p.color_theme,
          note: `${p.note} (${owner})`,
          sort_order: maxOrder,
          is_demo: 0,
          created_at: now,
          updated_at: now
        });
        createdCount += 1;
      }
    }

    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      createdCount,
      accounts: state.accounts,
      settings: state.settings,
      summary: computeNetWorthSummary(state.accounts)
    };
  },

  async updateAccount(id, body) {
    const state = loadState();
    const idx = state.accounts.findIndex((a) => a.id === id);
    if (idx === -1) throw new Error('Dompet tidak ditemukan.');
    const nextOwner = body.owner !== undefined
      ? (String(body.owner || '').trim() || state.accounts[idx].owner || 'Taka')
      : (state.accounts[idx].owner || 'Taka');
    if (nextOwner && !state.settings.wallet_owners.some((o) => o.toLowerCase() === nextOwner.toLowerCase())) {
      state.settings.wallet_owners = [...state.settings.wallet_owners, nextOwner];
    }
    state.accounts[idx] = {
      ...state.accounts[idx],
      ...body,
      owner: nextOwner,
      balance: body.balance !== undefined ? Number(body.balance) : state.accounts[idx].balance,
      credit_limit: body.credit_limit !== undefined ? Number(body.credit_limit) : state.accounts[idx].credit_limit,
      updated_at: nowIso()
    };
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      account: state.accounts[idx],
      accounts: state.accounts,
      summary: computeNetWorthSummary(state.accounts)
    };
  },

  async deleteAccount(id) {
    const state = loadState();
    const removedTxs = state.transactions.filter((tx) => tx.account_id === id || tx.to_account_id === id);
    for (const tx of removedTxs) {
      if (!tx.is_demo) recordTombstone(state, 'tx', tx.id);
    }
    const targetAcc = state.accounts.find((a) => a.id === id);
    if (targetAcc && !targetAcc.is_demo) recordTombstone(state, 'acc', id);
    state.transactions = state.transactions.filter((tx) => tx.account_id !== id && tx.to_account_id !== id);
    state.accounts = state.accounts.filter((a) => a.id !== id);
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      deletedId: id,
      accounts: state.accounts,
      summary: computeNetWorthSummary(state.accounts)
    };
  },

  async getTransactions(params = {}) {
    await ensureHydratedFromSheets();
    const state = loadState();
    let rows = [...state.transactions].sort((a, b) => {
      const dateCmp = String(b.occurred_date || '').localeCompare(String(a.occurred_date || ''));
      if (dateCmp !== 0) return dateCmp;
      const tA = Date.parse(a.occurred_at || '') || 0;
      const tB = Date.parse(b.occurred_at || '') || 0;
      if (tA !== tB) return tB - tA;
      return String(b.occurred_at || '').localeCompare(String(a.occurred_at || ''));
    });
    if (params.month) {
      rows = rows.filter((t) => (t.occurred_date || '').slice(0, 7) === params.month);
    }
    if (params.type) {
      rows = rows.filter((t) => t.type === params.type);
    }
    return {
      transactions: enrichTransactions(state, rows),
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async createTransaction(body) {
    const state = loadState();
    if (body.type === 'transfer') {
      if (!body.to_account_id) {
        throw new Error('Dompet tujuan wajib dipilih untuk transfer.');
      }
      if (body.to_account_id === body.account_id) {
        throw new Error('Dompet asal dan tujuan tidak boleh sama agar dana tidak terhitung ganda.');
      }
    }
    const now = nowIso();
    const today = getTodayDate();
    const occurredDate = normalizeJakartaDate(body.occurred_date, today);
    const beforeDaily = computeDailyBudgetStatus(state, today);

    const tx = {
      id: newId(),
      type: body.type || 'expense',
      amount: Number(body.amount) || 0,
      category: body.category || 'Lainnya',
      account_id: body.account_id,
      to_account_id: body.type === 'transfer' ? body.to_account_id : null,
      goal_id: body.type === 'savings' ? body.goal_id : null,
      note: String(body.note || '').trim(),
      occurred_at: buildJakartaIso(occurredDate),
      occurred_date: occurredDate,
      sync_status: 'pending',
      is_demo: 0,
      created_at: now,
      updated_at: now
    };

    state.transactions.unshift(tx);
    applyTransactionBalance(state, tx, 1);

    const dailyBudget = computeDailyBudgetStatus(state, today);
    let alarmTriggered = false;
    let warning80Triggered = false;

    if (tx.type === 'expense' && occurredDate === today && dailyBudget.limit > 0 && dailyBudget.alarmEnabled && !dailyBudget.isMutedToday) {
      if (dailyBudget.spent >= dailyBudget.limit) {
        alarmTriggered = true;
        state.alarms.unshift({
          id: newId(),
          triggered_date: today,
          daily_limit: dailyBudget.limit,
          spent_amount: dailyBudget.spent,
          transaction_id: tx.id,
          acknowledged: 0,
          created_at: now
        });
      } else if (dailyBudget.warning80Enabled && beforeDaily.percent < 80 && dailyBudget.percent >= 80) {
        warning80Triggered = true;
      }
    }

    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();

    return {
      transaction: enrichTransactions(state, [tx])[0],
      dailyBudget: {
        ...dailyBudget,
        alarmTriggered,
        warning80Triggered
      }
    };
  },

  async importTransactionsBatch({ items = [], updateAccountBalance = false } = {}) {
    if (!Array.isArray(items) || items.length === 0) {
      throw new Error('Tidak ada baris mutasi yang dipilih untuk diimpor.');
    }
    const state = loadState();
    const now = nowIso();
    const today = getTodayDate();
    let importedCount = 0;
    let skippedCount = 0;

    const existingSigSet = new Set(state.transactions.map(buildTxSignature));
    const cleanedSigSet = new Set(state.settings.cleaned_tx_signatures || []);

    for (const item of items) {
      const amt = Number(item.amount) || 0;
      if (amt <= 0 || !item.account_id) continue;

      const occurredDate = normalizeJakartaDate(item.occurred_date, today);
      const candidateSig = buildTxSignature({ ...item, occurred_date: occurredDate });
      if (existingSigSet.has(candidateSig) || cleanedSigSet.has(candidateSig)) {
        skippedCount += 1;
        continue;
      }

      const isBrokenTransfer =
        item.type === 'transfer' &&
        (!item.to_account_id || item.to_account_id === item.account_id);
      const finalType = isBrokenTransfer
        ? 'expense'
        : (['expense', 'income', 'transfer', 'savings'].includes(item.type) ? item.type : 'expense');

      const tx = {
        id: newId(),
        type: finalType,
        amount: amt,
        category: finalType === 'expense' && (!item.category || item.category === 'Transfer Saldo')
          ? 'Lainnya'
          : (item.category || 'Lainnya'),
        account_id: item.account_id,
        to_account_id: finalType === 'transfer' ? item.to_account_id : null,
        goal_id: null,
        note: String(item.note || '').trim(),
        occurred_at: `${occurredDate}T12:00:00+07:00`,
        occurred_date: occurredDate,
        sync_status: 'pending',
        is_demo: 0,
        created_at: now,
        updated_at: now
      };
      state.transactions.push(tx);
      existingSigSet.add(candidateSig);
      if (updateAccountBalance) {
        applyTransactionBalance(state, tx, 1);
      }
      importedCount += 1;
    }

    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      ok: true,
      importedCount,
      skippedCount,
      dailyBudget: computeDailyBudgetStatus(state, today)
    };
  },

  async updateTransaction(id, body) {
    const state = loadState();
    const idx = state.transactions.findIndex((t) => t.id === id);
    if (idx === -1) throw new Error('Transaksi tidak ditemukan.');
    const existing = state.transactions[idx];
    applyTransactionBalance(state, existing, -1);

    const now = nowIso();
    const today = getTodayDate();
    const existingDate = normalizeJakartaDate(existing.occurred_date, today);
    const occurredDate = normalizeJakartaDate(body.occurred_date, existingDate);
    const dateChanged = occurredDate !== existingDate;
    const updated = {
      ...existing,
      type: body.type || existing.type,
      amount: Number(body.amount) || existing.amount,
      category: body.category || existing.category,
      account_id: body.account_id || existing.account_id,
      to_account_id: body.type === 'transfer' ? body.to_account_id : null,
      note: body.note !== undefined ? body.note : existing.note,
      occurred_date: occurredDate,
      occurred_at: dateChanged || !existing.occurred_at ? buildJakartaIso(occurredDate) : existing.occurred_at,
      sync_status: 'pending',
      updated_at: now
    };

    state.transactions[idx] = updated;
    applyTransactionBalance(state, updated, 1);
    const dailyBudget = computeDailyBudgetStatus(state, today);
    const alarmTriggered =
      updated.type === 'expense' &&
      occurredDate === today &&
      dailyBudget.limit > 0 &&
      dailyBudget.alarmEnabled &&
      !dailyBudget.isMutedToday &&
      dailyBudget.spent >= dailyBudget.limit;

    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();

    return {
      transaction: enrichTransactions(state, [updated])[0],
      dailyBudget: { ...dailyBudget, alarmTriggered, warning80Triggered: false }
    };
  },

  async deleteTransaction(id) {
    const state = loadState();
    const existing = state.transactions.find((t) => t.id === id);
    if (!existing) throw new Error('Transaksi tidak ditemukan.');
    applyTransactionBalance(state, existing, -1);
    if (!existing.is_demo) recordTombstone(state, 'tx', id);
    state.transactions = state.transactions.filter((t) => t.id !== id);
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      deletedId: id,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async cleanupAuditIssues({ removeDuplicates = true, convertTransfers = true } = {}) {
    const state = loadState();
    const accMap = new Map(state.accounts.map((a) => [a.id, a]));
    const enriched = state.transactions.map((t) => ({
      ...t,
      account_name: accMap.get(t.account_id)?.name || '',
      account_owner: accMap.get(t.account_id)?.owner || ''
    }));

    const audit = analyzeTransactionsAudit({
      transactions: enriched,
      accounts: state.accounts,
      settings: state.settings,
      periodMode: 'all'
    });

    const idsToDelete = new Set();
    let deletedCount = 0;
    let convertedCount = 0;
    const now = nowIso();

    if (removeDuplicates) {
      for (const item of audit.duplicates.exactList) {
        idsToDelete.add(item.duplicate.id);
      }
      for (const rev of audit.duplicates.reversalList) {
        idsToDelete.add(rev.expenseTx.id);
        idsToDelete.add(rev.incomeTx.id);
      }
      for (const cross of audit.duplicates.crossWalletList) {
        // Convert expenseTx to transfer -> incomeTx.account_id, and remove duplicate incomeTx
        const idx = state.transactions.findIndex((t) => t.id === cross.expenseTx.id);
        if (idx !== -1 && !idsToDelete.has(cross.expenseTx.id)) {
          const oldTx = state.transactions[idx];
          applyTransactionBalance(state, oldTx, -1);
          const nextTx = {
            ...oldTx,
            type: 'transfer',
            category: 'Transfer Saldo',
            to_account_id: cross.incomeTx.account_id,
            sync_status: 'pending',
            updated_at: now
          };
          state.transactions[idx] = nextTx;
          applyTransactionBalance(state, nextTx, 1);
          convertedCount += 1;
        }
        idsToDelete.add(cross.incomeTx.id);
      }
    }

    if (idsToDelete.size > 0) {
      for (const tx of state.transactions) {
        if (idsToDelete.has(tx.id)) {
          applyTransactionBalance(state, tx, -1);
          recordCleanedSignature(state, tx);
          deletedCount += 1;
        }
      }
      state.transactions = state.transactions.filter((t) => !idsToDelete.has(t.id));
    }

    if (convertTransfers) {
      for (const item of audit.transfers.suspected) {
        if (idsToDelete.has(item.tx.id)) continue;
        const idx = state.transactions.findIndex((t) => t.id === item.tx.id);
        if (idx === -1 || state.transactions[idx].type !== 'expense') continue;
        const oldTx = state.transactions[idx];
        applyTransactionBalance(state, oldTx, -1);
        const nextTx = {
          ...oldTx,
          type: 'transfer',
          category: 'Transfer Saldo',
          to_account_id: item.suggestedTarget.id,
          sync_status: 'pending',
          updated_at: now
        };
        state.transactions[idx] = nextTx;
        applyTransactionBalance(state, nextTx, 1);
        convertedCount += 1;
      }
    }

    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      ok: true,
      deletedCount,
      convertedCount,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async getBudgets(month = getCurrentMonth()) {
    await ensureHydratedFromSheets();
    const state = loadState();
    const targetMonth = normalizeJakartaMonth(month, getCurrentMonth());
    const monthBudgets = state.budgets
      .filter((b) => normalizeJakartaMonth(b.month, '') === targetMonth)
      .sort((a, b) => Number(b.amount_limit) - Number(a.amount_limit));

    const spendMap = new Map();
    for (const tx of state.transactions) {
      if (tx.type === 'expense' && normalizeJakartaDate(tx.occurred_date || tx.occurred_at, '').slice(0, 7) === targetMonth) {
        spendMap.set(tx.category, (spendMap.get(tx.category) || 0) + Number(tx.amount || 0));
      }
    }

    let totalBudget = 0;
    let totalSpentBudgeted = 0;
    const categories = monthBudgets.map((b) => {
      const spent = spendMap.get(b.category) || 0;
      const limit = Number(b.amount_limit);
      totalBudget += limit;
      totalSpentBudgeted += spent;
      const remaining = limit - spent;
      const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
      return {
        ...b,
        spent,
        remaining,
        percent,
        status: percent >= 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'safe'
      };
    });

    const unbudgetedCategories = Array.from(spendMap.entries())
      .filter(([cat]) => !monthBudgets.some((b) => b.category === cat))
      .map(([category, spent]) => ({ category, spent }));

    return {
      month,
      overview: {
        totalBudget,
        totalSpent: totalSpentBudgeted,
        remaining: totalBudget - totalSpentBudgeted,
        percent: totalBudget > 0 ? Math.round((totalSpentBudgeted / totalBudget) * 100) : 0
      },
      categories,
      unbudgetedCategories,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async saveBudget(body) {
    const state = loadState();
    const now = nowIso();
    const cleanMonth = normalizeJakartaMonth(body.month, getCurrentMonth());
    const cleanCategory = String(body.category || '').trim();
    const idx = state.budgets.findIndex(
      (b) => normalizeJakartaMonth(b.month, '') === cleanMonth && b.category === cleanCategory
    );
    let saved;
    if (idx >= 0) {
      state.budgets[idx] = {
        ...state.budgets[idx],
        month: cleanMonth,
        category: cleanCategory,
        amount_limit: Number(body.amount_limit),
        is_demo: 0,
        updated_at: now
      };
      saved = state.budgets[idx];
    } else {
      saved = {
        id: newId(),
        month: cleanMonth,
        category: cleanCategory,
        amount_limit: Number(body.amount_limit),
        is_demo: 0,
        created_at: now,
        updated_at: now
      };
      state.budgets.push(saved);
    }
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return { budget: saved };
  },

  async deleteBudget(id) {
    const state = loadState();
    const existing = state.budgets.find((b) => b.id === id);
    if (existing && !existing.is_demo) recordTombstone(state, 'bud', id);
    state.budgets = state.budgets.filter((b) => b.id !== id);
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return { deletedId: id };
  },

  async getGoals() {
    await ensureHydratedFromSheets();
    const state = loadState();
    const today = getTodayDate();
    const enriched = state.goals.map((g) => {
      const target = Number(g.target_amount || 0);
      const saved = Number(g.saved_amount || 0);
      const percent = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
      let daysLeft = null;
      if (g.deadline && /^\d{4}-\d{2}-\d{2}$/.test(g.deadline)) {
        const diffMs = new Date(`${g.deadline}T00:00:00Z`) - new Date(`${today}T00:00:00Z`);
        daysLeft = Math.ceil(diffMs / 86400000);
      }
      return {
        ...g,
        percent,
        remaining: Math.max(0, target - saved),
        days_left: daysLeft
      };
    });

    const activeGoals = enriched.filter((g) => g.status !== 'archived');
    const totalSaved = activeGoals.reduce((s, g) => s + Number(g.saved_amount || 0), 0);
    const totalTarget = activeGoals.reduce((s, g) => s + Number(g.target_amount || 0), 0);

    return {
      goals: enriched,
      summary: {
        totalSaved,
        totalTarget,
        remaining: Math.max(0, totalTarget - totalSaved),
        overallPercent: totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0,
        counts: {
          active: enriched.filter((g) => g.status === 'active').length,
          completed: enriched.filter((g) => g.status === 'completed').length,
          archived: enriched.filter((g) => g.status === 'archived').length
        }
      }
    };
  },

  async createGoal(body) {
    const state = loadState();
    const now = nowIso();
    const saved = Math.max(0, Number(body.saved_amount) || 0);
    const target = Math.max(1, Number(body.target_amount) || 1);
    const goal = {
      id: newId(),
      name: String(body.name || '').trim(),
      icon: body.icon || 'shield',
      color: body.color || 'sage',
      target_amount: target,
      saved_amount: saved,
      deadline: body.deadline ? normalizeJakartaDate(body.deadline, '') : '',
      priority: body.priority || 'sedang',
      status: saved >= target ? 'completed' : 'active',
      note: body.note || '',
      is_demo: 0,
      created_at: now,
      updated_at: now
    };
    state.goals.unshift(goal);
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return { goal };
  },

  async updateGoal(id, body) {
    const state = loadState();
    const idx = state.goals.findIndex((g) => g.id === id);
    if (idx === -1) throw new Error('Target tidak ditemukan.');
    const cur = state.goals[idx];
    const nextTarget = body.target_amount !== undefined ? Number(body.target_amount) : cur.target_amount;
    const nextSaved = body.saved_amount !== undefined ? Number(body.saved_amount) : cur.saved_amount;
    let nextStatus = body.status ?? cur.status;
    if (nextStatus !== 'archived') {
      nextStatus = nextSaved >= nextTarget ? 'completed' : 'active';
    }
    const nextDeadline = body.deadline !== undefined
      ? (body.deadline ? normalizeJakartaDate(body.deadline, '') : '')
      : (cur.deadline ? normalizeJakartaDate(cur.deadline, '') : '');
    state.goals[idx] = {
      ...cur,
      ...body,
      deadline: nextDeadline,
      target_amount: nextTarget,
      saved_amount: nextSaved,
      status: nextStatus,
      updated_at: nowIso()
    };
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return { goal: state.goals[idx] };
  },

  async contributeGoal(id, body) {
    const state = loadState();
    const goal = state.goals.find((g) => g.id === id);
    if (!goal) throw new Error('Target tidak ditemukan.');
    const now = nowIso();
    const occurredDate = normalizeJakartaDate(body.occurred_date, getTodayDate());
    const tx = {
      id: newId(),
      type: 'savings',
      amount: Number(body.amount) || 0,
      category: 'Tabungan Target',
      account_id: body.account_id,
      to_account_id: null,
      goal_id: goal.id,
      note: body.note || `Setoran ke ${goal.name}`,
      occurred_at: buildJakartaIso(occurredDate),
      occurred_date: occurredDate,
      sync_status: 'pending',
      is_demo: 0,
      created_at: now,
      updated_at: now
    };
    state.transactions.unshift(tx);
    applyTransactionBalance(state, tx, 1);
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return { goal, transaction: tx };
  },

  async deleteGoal(id) {
    const state = loadState();
    const existing = state.goals.find((g) => g.id === id);
    if (existing && !existing.is_demo) recordTombstone(state, 'goal', id);
    state.goals = state.goals.filter((g) => g.id !== id);
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return { deletedId: id };
  },

  async getBills() {
    await ensureHydratedFromSheets();
    const state = loadState();
    const today = getTodayDate();
    const accMap = new Map(state.accounts.map((a) => [a.id, a]));
    const enriched = (state.bills || [])
      .map((b) => {
        const diffMs = b.due_date ? new Date(`${b.due_date}T00:00:00Z`) - new Date(`${today}T00:00:00Z`) : 0;
        const daysLeft = b.due_date ? Math.ceil(diffMs / 86400000) : 999;
        const acc = accMap.get(b.account_id);
        return {
          ...b,
          days_left: daysLeft,
          is_overdue: b.status !== 'paid' && daysLeft < 0,
          is_due_soon: b.status !== 'paid' && daysLeft >= 0 && daysLeft <= 5,
          account_name: acc ? acc.name : 'Pilih dompet',
          account_owner: acc?.owner || ''
        };
      })
      .sort((a, b) => {
        if (a.status === 'paid' && b.status !== 'paid') return 1;
        if (a.status !== 'paid' && b.status === 'paid') return -1;
        return (a.due_date || '9999').localeCompare(b.due_date || '9999');
      });

    const unpaid = enriched.filter((b) => b.status !== 'paid');
    const totalUnpaid = unpaid.reduce((s, b) => s + Number(b.amount || 0), 0);
    return {
      bills: enriched,
      summary: {
        totalUnpaid,
        unpaidCount: unpaid.length,
        overdueCount: unpaid.filter((b) => b.is_overdue).length,
        dueSoonCount: unpaid.filter((b) => b.is_due_soon).length
      }
    };
  },

  async createBill(body) {
    const state = loadState();
    const now = nowIso();
    const bill = {
      id: newId(),
      name: String(body.name || '').trim(),
      amount: Math.max(1, Number(body.amount) || 1),
      due_date: normalizeJakartaDate(body.due_date, getTodayDate()),
      category: body.category || 'Cicilan & Leasing',
      account_id: body.account_id || state.accounts[0]?.id || '',
      recurring: body.recurring || 'monthly', // 'monthly' | 'once'
      status: 'unpaid',
      note: String(body.note || '').trim(),
      created_at: now,
      updated_at: now
    };
    state.bills = [bill, ...(state.bills || [])];
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return { bill };
  },

  async payBill(id, overrideAccountId) {
    const state = loadState();
    const idx = (state.bills || []).findIndex((b) => b.id === id);
    if (idx === -1) throw new Error('Tagihan tidak ditemukan.');
    const bill = state.bills[idx];
    const payAccountId = overrideAccountId || bill.account_id || state.accounts[0]?.id;
    if (!payAccountId) throw new Error('Pilih dompet pembayaran terlebih dahulu.');

    const now = nowIso();
    const today = getTodayDate();
    const tx = {
      id: newId(),
      type: 'expense',
      amount: Number(bill.amount) || 0,
      category: bill.category || 'Cicilan & Leasing',
      account_id: payAccountId,
      to_account_id: null,
      goal_id: null,
      note: `Bayar ${bill.name}`,
      occurred_at: buildJakartaIso(today),
      occurred_date: today,
      sync_status: 'pending',
      is_demo: 0,
      created_at: now,
      updated_at: now
    };
    state.transactions.unshift(tx);
    applyTransactionBalance(state, tx, 1);

    if (bill.recurring === 'monthly' && bill.due_date) {
      const d = new Date(`${bill.due_date}T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + 1);
      state.bills[idx] = {
        ...bill,
        due_date: d.toISOString().slice(0, 10),
        last_paid_date: today,
        updated_at: now
      };
    } else {
      state.bills[idx] = {
        ...bill,
        status: 'paid',
        last_paid_date: today,
        updated_at: now
      };
    }

    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return { bill: state.bills[idx], transaction: tx };
  },

  async deleteBill(id) {
    const state = loadState();
    recordTombstone(state, 'bill', id);
    state.bills = (state.bills || []).filter((b) => b.id !== id);
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return { deletedId: id };
  },

  async getInsights(paramsOrMonth = getCurrentMonth()) {
    await ensureHydratedFromSheets();
    const state = loadState();
    const opts = typeof paramsOrMonth === 'string'
      ? { mode: 'month', month: paramsOrMonth, year: paramsOrMonth.slice(0, 4), owner: 'all' }
      : {
          mode: paramsOrMonth?.mode || 'month',
          month: paramsOrMonth?.month || getCurrentMonth(),
          year: paramsOrMonth?.year || (paramsOrMonth?.month || getCurrentMonth()).slice(0, 4),
          owner: paramsOrMonth?.owner || 'all'
        };

    const { mode, month, year, owner } = opts;
    const defaultOwner = state.settings?.wallet_owners?.[0] || 'Taka';
    const accMap = new Map(state.accounts.map((a) => [a.id, a]));
    const ownerLower = owner.toLowerCase();

    const scopedAccounts = owner === 'all'
      ? state.accounts
      : state.accounts.filter((a) => (a.owner || defaultOwner).toLowerCase() === ownerLower);
    const summary = computeNetWorthSummary(scopedAccounts);

    const matchesPeriod = (dateStr = '') => {
      if (mode === 'all') return true;
      if (mode === 'year') return dateStr.slice(0, 4) === year;
      return dateStr.slice(0, 7) === month;
    };

    const matchesOwnerTx = (tx) => {
      if (owner === 'all') return true;
      const srcOwner = (accMap.get(tx.account_id)?.owner || defaultOwner).toLowerCase();
      const dstOwner = tx.to_account_id ? (accMap.get(tx.to_account_id)?.owner || defaultOwner).toLowerCase() : '';
      return srcOwner === ownerLower || dstOwner === ownerLower;
    };

    let monthIncome = 0;
    let monthExpense = 0;
    let monthSavings = 0;
    let transferTotal = 0;
    let txCount = 0;
    const catMap = new Map();
    const activeExpenseDays = new Set();
    const topExpensesList = [];

    // Per-wallet inflow/outflow in selected period
    const walletFlowMap = new Map();
    for (const acc of scopedAccounts) {
      walletFlowMap.set(acc.id, {
        id: acc.id,
        name: acc.name,
        owner: acc.owner || defaultOwner,
        provider: acc.provider,
        type: acc.type,
        color_theme: acc.color_theme,
        balance: Number(acc.balance || 0),
        inflow: 0,
        outflow: 0,
        txCount: 0
      });
    }

    // Per-owner period cashflow
    const ownerPeriodMap = new Map();
    for (const acc of state.accounts) {
      const ow = acc.owner || defaultOwner;
      if (!ownerPeriodMap.has(ow)) {
        ownerPeriodMap.set(ow, { owner: ow, income: 0, expense: 0, assets: 0, liabilities: 0, cash: 0, count: 0 });
      }
      const entry = ownerPeriodMap.get(ow);
      const bal = Number(acc.balance || 0);
      if (bal >= 0) entry.assets += bal;
      else entry.liabilities += Math.abs(bal);
      if (acc.type === 'cash') entry.cash += bal;
      entry.count += 1;
    }

    for (const tx of state.transactions) {
      if (!matchesPeriod(tx.occurred_date || '')) continue;
      const amt = Number(tx.amount || 0);
      const srcAcc = accMap.get(tx.account_id);
      const dstAcc = tx.to_account_id ? accMap.get(tx.to_account_id) : null;
      const srcOwner = srcAcc?.owner || defaultOwner;

      if (ownerPeriodMap.has(srcOwner)) {
        if (tx.type === 'income') ownerPeriodMap.get(srcOwner).income += amt;
        else if (tx.type === 'expense') ownerPeriodMap.get(srcOwner).expense += amt;
      }

      if (!matchesOwnerTx(tx)) continue;
      txCount += 1;

      if (tx.type === 'income') {
        monthIncome += amt;
        if (walletFlowMap.has(tx.account_id)) {
          walletFlowMap.get(tx.account_id).inflow += amt;
          walletFlowMap.get(tx.account_id).txCount += 1;
        }
      } else if (tx.type === 'expense') {
        monthExpense += amt;
        catMap.set(tx.category, (catMap.get(tx.category) || 0) + amt);
        if (tx.occurred_date) activeExpenseDays.add(tx.occurred_date);
        topExpensesList.push({
          id: tx.id,
          category: tx.category,
          amount: amt,
          occurred_date: tx.occurred_date,
          note: tx.note || '',
          account_name: srcAcc?.name || 'Dompet',
          account_owner: srcOwner
        });
        if (walletFlowMap.has(tx.account_id)) {
          walletFlowMap.get(tx.account_id).outflow += amt;
          walletFlowMap.get(tx.account_id).txCount += 1;
        }
      } else if (tx.type === 'savings') {
        monthSavings += amt;
        if (walletFlowMap.has(tx.account_id)) {
          walletFlowMap.get(tx.account_id).outflow += amt;
          walletFlowMap.get(tx.account_id).txCount += 1;
        }
      } else if (tx.type === 'transfer') {
        transferTotal += amt;
        if (walletFlowMap.has(tx.account_id)) {
          walletFlowMap.get(tx.account_id).outflow += amt;
          walletFlowMap.get(tx.account_id).txCount += 1;
        }
        if (tx.to_account_id && walletFlowMap.has(tx.to_account_id)) {
          walletFlowMap.get(tx.to_account_id).inflow += amt;
          walletFlowMap.get(tx.to_account_id).txCount += 1;
        }
      }
    }

    const positiveAccounts = scopedAccounts
      .filter((a) => Number(a.balance) > 0)
      .sort((a, b) => Number(b.balance) - Number(a.balance));
    const positiveTotal = positiveAccounts.reduce((s, a) => s + Number(a.balance), 0);
    const assetAllocation = positiveAccounts.map((a) => {
      const ow = a.owner || defaultOwner;
      const displayName = a.name.toLowerCase().includes(ow.toLowerCase()) ? a.name : `${a.name} (${ow})`;
      return {
        id: a.id,
        name: displayName,
        owner: ow,
        provider: a.provider,
        type: a.type,
        color_theme: a.color_theme,
        amount: Number(a.balance),
        percent: positiveTotal > 0 ? Math.round((Number(a.balance) / positiveTotal) * 1000) / 10 : 0
      };
    });

    const ownerBreakdown = Array.from(ownerPeriodMap.values()).map((o) => ({
      ...o,
      netWorth: o.assets - o.liabilities,
      netPeriod: o.income - o.expense
    }));

    const walletPerformance = Array.from(walletFlowMap.values())
      .map((w) => ({
        ...w,
        netFlow: w.inflow - w.outflow
      }))
      .sort((a, b) => Math.abs(b.inflow + b.outflow) - Math.abs(a.inflow + a.outflow) || b.balance - a.balance);

    const categoryBreakdown = Array.from(catMap.entries())
      .sort((a, b) => b[1] - a[1])
      .map(([category, spent]) => ({
        category,
        spent,
        percent: monthExpense > 0 ? Math.round((spent / monthExpense) * 100) : 0
      }));

    const topExpenses = topExpensesList
      .sort((a, b) => b.amount - a.amount)
      .slice(0, 5);

    const savingsRate = monthIncome > 0
      ? Math.round(((monthIncome - monthExpense) / monthIncome) * 100)
      : 0;
    const unpaidBillsTotal = (state.bills || [])
      .filter((b) => b.status !== 'paid')
      .reduce((s, b) => s + Number(b.amount || 0), 0);
    const totalDebt = summary.totalLiabilities + unpaidBillsTotal;
    const debtRatio = monthIncome > 0
      ? Math.round((totalDebt / monthIncome) * 100)
      : (totalDebt > 0 ? 100 : 0);
    const avgDailyExpense = activeExpenseDays.size > 0
      ? Math.round(monthExpense / activeExpenseDays.size)
      : 0;

    const today = getTodayDate();
    const dailyLimit = Math.max(0, Number(state.settings.daily_budget_limit) || 0);
    const dailyTrend14d = [];
    for (let i = -13; i <= 0; i++) {
      const d = shiftDays(today, i);
      const spent = state.transactions
        .filter((tx) => tx.type === 'expense' && tx.occurred_date === d && matchesOwnerTx(tx))
        .reduce((s, tx) => s + Number(tx.amount || 0), 0);
      dailyTrend14d.push({
        date: d,
        label: `${d.slice(8, 10)}/${d.slice(5, 7)}`,
        spent,
        limit: dailyLimit,
        exceeded: dailyLimit > 0 && spent >= dailyLimit
      });
    }

    const cashflow6m = [];
    if (mode === 'year') {
      for (let mNum = 1; mNum <= 12; mNum++) {
        const m = `${year}-${String(mNum).padStart(2, '0')}`;
        let inc = 0;
        let exp = 0;
        for (const tx of state.transactions) {
          if ((tx.occurred_date || '').slice(0, 7) === m && matchesOwnerTx(tx)) {
            if (tx.type === 'income') inc += Number(tx.amount || 0);
            else if (tx.type === 'expense') exp += Number(tx.amount || 0);
          }
        }
        cashflow6m.push({
          month: m,
          label: SHORT_MONTHS_ID[mNum - 1],
          income: inc,
          expense: exp,
          net: inc - exp
        });
      }
    } else {
      for (let i = -5; i <= 0; i++) {
        const m = shiftMonth(month, i);
        let inc = 0;
        let exp = 0;
        for (const tx of state.transactions) {
          if ((tx.occurred_date || '').slice(0, 7) === m && matchesOwnerTx(tx)) {
            if (tx.type === 'income') inc += Number(tx.amount || 0);
            else if (tx.type === 'expense') exp += Number(tx.amount || 0);
          }
        }
        cashflow6m.push({
          month: m,
          label: formatMonthShort(m),
          income: inc,
          expense: exp,
          net: inc - exp
        });
      }
    }

    return {
      mode,
      month,
      year,
      owner,
      netWorth: summary.netWorth,
      totalAssets: summary.totalAssets,
      totalLiabilities: summary.totalLiabilities,
      monthIncome,
      monthExpense,
      monthSavings,
      transferTotal,
      txCount,
      savingsRate,
      debtRatio,
      totalDebt,
      avgDailyExpense,
      monthNetDelta: monthIncome - monthExpense,
      assetAllocation,
      ownerBreakdown,
      walletPerformance,
      categoryBreakdown,
      topExpenses,
      dailyTrend14d,
      cashflow6m
    };
  },

  async getSettings() {
    const state = loadState();
    const secrets = getInMemorySecrets();
    return {
      settings: {
        ...state.settings,
        sheets_webhook_url: secrets.webhookUrl || state.settings.sheets_webhook_url || '',
        sheets_api_token_configured: Boolean(secrets.apiToken)
      },
      dailyBudget: computeDailyBudgetStatus(state),
      alarms: state.alarms.slice(0, 20)
    };
  },

  async updateSettings(body) {
    const state = loadState();
    const cleanBody = { ...(body || {}) };
    const secretPatch = {};
    if (cleanBody.sheets_webhook_url !== undefined) {
      secretPatch.webhookUrl = String(cleanBody.sheets_webhook_url || '').trim();
    }
    if (cleanBody.sheets_api_token !== undefined) {
      const nextToken = String(cleanBody.sheets_api_token || '').trim();
      if (nextToken) {
        secretPatch.apiToken = nextToken;
      }
      delete cleanBody.sheets_api_token;
    }
    delete cleanBody.sheets_api_token_configured;

    if (Object.keys(secretPatch).length > 0) {
      await updateVaultSecrets(secretPatch);
    }

    state.settings = {
      ...state.settings,
      ...cleanBody
    };
    saveState(state);
    await flushVaultWrites();
    triggerCloudAutoSync();
    await flushVaultWrites();
    const secrets = getInMemorySecrets();
    return {
      settings: {
        ...state.settings,
        sheets_webhook_url: secrets.webhookUrl || state.settings.sheets_webhook_url || '',
        sheets_api_token_configured: Boolean(secrets.apiToken)
      },
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async getAppsScript() {
    const secrets = isVaultUnlocked() ? getInMemorySecrets() : { apiToken: '' };
    const { buildAppsScriptWithToken } = await import('./appsScriptV2.js');
    return {
      script: buildAppsScriptWithToken(secrets.apiToken)
    };
  },

  async testSheets(override = {}) {
    const state = loadState();
    const secrets = getInMemorySecrets();
    const url = override.sheets_webhook_url || secrets.webhookUrl || state.settings.sheets_webhook_url;
    const tok = override.sheets_api_token || secrets.apiToken;
    const res = await callAppsScriptDirect(url, { action: 'ping' }, tok);
    const scriptVer = res.scriptVersion || res.version || 'v1';
    const featureNote = Array.isArray(res.features) && res.features.length > 0
      ? ` [${scriptVer}: Auth, RateLimit, LockService, Revision]`
      : ` [${scriptVer}]`;
    return {
      ok: true,
      scriptVersion: scriptVer,
      features: res.features || [],
      spreadsheetName: res.spreadsheetName || 'Google Spreadsheet',
      spreadsheetUrl: res.spreadsheetUrl || '',
      message: `Terhubung ke "${res.spreadsheetName || 'Google Spreadsheet'}"${featureNote}`
    };
  },

  async syncSheets({ forceOverwrite = false, _conflictRetried = false } = {}) {
    const snapshot = loadState();
    const syncedIds = new Set(snapshot.transactions.map((tx) => tx.id));
    const datasets = buildDatasets(snapshot);
    const t0 = Date.now();
    try {
      const res = await callAppsScriptDirect(snapshot.settings.sheets_webhook_url, {
        action: 'full_sync',
        expected_revision: snapshot.settings?.sheets_revision || '',
        force_overwrite: Boolean(forceOverwrite),
        datasets
      });
      const syncedAt = nowIso();
      const latencyMs = Math.max(1, Date.now() - t0);
      // Re-load latest state after async network call so writes created while syncing are never overwritten
      const latestState = loadState();
      latestState.transactions = latestState.transactions.map((tx) =>
        syncedIds.has(tx.id) ? { ...tx, sync_status: 'synced' } : tx
      );
      if ((Number(latestState.localWriteVersion) || 0) === (Number(snapshot.localWriteVersion) || 0)) {
        latestState.dirtyLocal = false;
      }
      latestState.settings.sheets_last_sync = syncedAt;
      latestState.settings.sheets_last_error = '';
      if (res.revision) {
        latestState.settings.sheets_revision = String(res.revision);
      }
      if (res.scriptVersion || res.version) {
        latestState.settings.sheets_script_version = String(res.scriptVersion || res.version);
      }
      const prevTel = latestState.settings.sync_telemetry || {};
      latestState.settings.sync_telemetry = {
        successCount: (Number(prevTel.successCount) || 0) + 1,
        failCount: Number(prevTel.failCount) || 0,
        conflictMergedCount: Number(prevTel.conflictMergedCount) || 0,
        lastLatencyMs: latencyMs,
        lastErrorAt: prevTel.lastErrorAt || ''
      };
      lastPullAt = Date.now();
      saveState(latestState);
      await flushVaultWrites();
      return {
        ok: true,
        syncedAt,
        revision: res.revision || '',
        conflictMerged: _conflictRetried,
        counts: {
          Transaksi: datasets.Transaksi.length,
          Dompet: datasets.Dompet.length,
          Anggaran: datasets.Anggaran.length,
          Target_Tabungan: datasets.Target_Tabungan.length
        },
        detail: res,
        settings: latestState.settings
      };
    } catch (err) {
      if (err?.code === 'CONFLICT' && !_conflictRetried) {
        await saveRecoveryCheckpoint('conflict_merge');
        const remoteRes = await callAppsScriptDirect(snapshot.settings.sheets_webhook_url, {
          action: 'pull',
          skip_if_unchanged: false
        });
        const remoteState = normalizeStateShape({});
        applyRemoteDatasetsToState(remoteState, remoteRes);
        const latestLocal = loadState();
        const merged = mergeStatesByTimestamp(latestLocal, remoteState);
        merged.settings.sheets_revision = String(remoteRes.revision || err.revision || '');
        if (remoteRes.scriptVersion || remoteRes.version) {
          merged.settings.sheets_script_version = String(remoteRes.scriptVersion || remoteRes.version);
        }
        const prevTel = merged.settings.sync_telemetry || {};
        merged.settings.sync_telemetry = {
          successCount: Number(prevTel.successCount) || 0,
          failCount: Number(prevTel.failCount) || 0,
          conflictMergedCount: (Number(prevTel.conflictMergedCount) || 0) + 1,
          lastLatencyMs: Number(prevTel.lastLatencyMs) || 0,
          lastErrorAt: prevTel.lastErrorAt || ''
        };
        saveState(merged);
        await flushVaultWrites();
        return cloudApi.syncSheets({ forceOverwrite: false, _conflictRetried: true });
      }
      recordErrorLog('cloudStore.syncSheets', err);
      const latestState = loadState();
      const prevTel = latestState.settings.sync_telemetry || {};
      latestState.settings.sheets_last_error = err?.message || 'Sinkronisasi gagal.';
      latestState.settings.sync_telemetry = {
        successCount: Number(prevTel.successCount) || 0,
        failCount: (Number(prevTel.failCount) || 0) + 1,
        conflictMergedCount: Number(prevTel.conflictMergedCount) || 0,
        lastLatencyMs: Number(prevTel.lastLatencyMs) || 0,
        lastErrorAt: nowIso()
      };
      saveState(latestState);
      await flushVaultWrites();
      throw err;
    }
  },

  async pullSheets({ force = true } = {}) {
    if (autoSyncRunning || autoSyncQueued) {
      return { ok: true, skipped: true };
    }
    const nowMs = Date.now();
    if (!force && (nowMs - lastPullAt < 12000 || nowMs - lastLocalMutationAt < 15000)) {
      return { ok: true, skipped: true };
    }
    const stateBefore = loadState();
    if (stateBefore.settings.sheets_mode !== 'apps_script' || !stateBefore.settings.sheets_webhook_url) {
      return { ok: true, skipped: true };
    }
    const writeVersionAtStart = Number(stateBefore.localWriteVersion) || 0;
    const hasPending = hasUnsyncedLocalChanges(stateBefore);
    if (!force && hasPending) {
      await cloudApi.syncSheets();
      return { ok: true, pushed: true };
    }

    const res = await callAppsScriptDirect(stateBefore.settings.sheets_webhook_url, {
      action: 'pull',
      known_revision: stateBefore.settings.sheets_revision || '',
      skip_if_unchanged: !force
    });

    if (res.unchanged) {
      lastPullAt = Date.now();
      return {
        ok: true,
        skipped: true,
        unchanged: true,
        revision: res.revision || stateBefore.settings.sheets_revision || ''
      };
    }

    // Re-read local state after async fetch so writes made while pulling are never overwritten
    const state = loadState();
    const writeVersionAfter = Number(state.localWriteVersion) || 0;
    if (
      autoSyncRunning ||
      autoSyncQueued ||
      writeVersionAfter !== writeVersionAtStart ||
      (!force && hasUnsyncedLocalChanges(state))
    ) {
      return { ok: true, skipped: true, reason: 'concurrent_local_write' };
    }

    lastPullAt = Date.now();
    applyRemoteDatasetsToState(state, res);

    const syncedAt = nowIso();
    const needsBackfillPush = Boolean(state.dirtyLocal);
    if (!needsBackfillPush) {
      state.dirtyLocal = false;
    }
    state.settings.sheets_last_sync = syncedAt;
    state.settings.sheets_last_error = '';
    saveState(state);
    await flushVaultWrites();

    if (needsBackfillPush) {
      await cloudApi.syncSheets();
    }

    return {
      ok: true,
      syncedAt,
      pushedBackfill: needsBackfillPush,
      imported: {
        Dompet: state.accounts.length,
        Target_Tabungan: state.goals.length,
        Anggaran: state.budgets.length,
        Transaksi: state.transactions.length,
        Tagihan: (state.bills || []).length
      },
      settings: state.settings
    };
  },

  async muteAlarmToday() {
    const state = loadState();
    state.settings.daily_alarm_muted_date = getTodayDate();
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      settings: state.settings,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async unmuteAlarm() {
    const state = loadState();
    state.settings.daily_alarm_muted_date = '';
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      settings: state.settings,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async loadDemo() {
    const state = loadState();
    const now = nowIso();
    const today = getTodayDate();
    const currentMonth = getCurrentMonth();

    // Remove previous demo records first
    state.accounts = state.accounts.filter((a) => !a.is_demo);
    state.transactions = state.transactions.filter((t) => !t.is_demo);
    state.budgets = state.budgets.filter((b) => !b.is_demo);
    state.goals = state.goals.filter((g) => !g.is_demo);

    const accBcaTaka = newId();
    const accSeabankTaka = newId();
    const accGopayTaka = newId();
    const accDanaTaka = newId();
    const accCashTaka = newId();

    const accBcaSalsa = newId();
    const accSeabankSalsa = newId();
    const accGopaySalsa = newId();
    const accDanaSalsa = newId();
    const accCashSalsa = newId();

    state.accounts.push(
      { id: accBcaTaka, name: 'BCA Taka', owner: 'Taka', provider: 'BCA', type: 'bank', balance: 8450000, credit_limit: 0, color_theme: 'bca', note: 'Rekening gaji & operasional Taka', sort_order: 1, is_demo: 1, created_at: now, updated_at: now },
      { id: accSeabankTaka, name: 'SeaBank Taka', owner: 'Taka', provider: 'SeaBank', type: 'savings', balance: 12600000, credit_limit: 0, color_theme: 'seabank', note: 'Tabungan harian Taka', sort_order: 2, is_demo: 1, created_at: now, updated_at: now },
      { id: accGopayTaka, name: 'GoPay Taka', owner: 'Taka', provider: 'GoPay', type: 'ewallet', balance: 480000, credit_limit: 0, color_theme: 'gopay', note: 'Transport & QRIS Taka', sort_order: 3, is_demo: 1, created_at: now, updated_at: now },
      { id: accDanaTaka, name: 'DANA Taka', owner: 'Taka', provider: 'DANA', type: 'ewallet', balance: 320000, credit_limit: 0, color_theme: 'dana', note: 'Dompet DANA Taka', sort_order: 4, is_demo: 1, created_at: now, updated_at: now },
      { id: accCashTaka, name: 'Cash Tunai Taka', owner: 'Taka', provider: 'Uang Tunai', type: 'cash', balance: 450000, credit_limit: 0, color_theme: 'sage', note: 'Uang tunai di dompet Taka', sort_order: 5, is_demo: 1, created_at: now, updated_at: now },
      { id: accBcaSalsa, name: 'BCA Salsa', owner: 'Salsa', provider: 'BCA', type: 'bank', balance: 6750000, credit_limit: 0, color_theme: 'bca', note: 'Rekening utama Salsa', sort_order: 6, is_demo: 1, created_at: now, updated_at: now },
      { id: accSeabankSalsa, name: 'SeaBank Salsa', owner: 'Salsa', provider: 'SeaBank', type: 'savings', balance: 9500000, credit_limit: 0, color_theme: 'seabank', note: 'Tabungan bersama & cadangan Salsa', sort_order: 7, is_demo: 1, created_at: now, updated_at: now },
      { id: accGopaySalsa, name: 'GoPay Salsa', owner: 'Salsa', provider: 'GoPay', type: 'ewallet', balance: 390000, credit_limit: 0, color_theme: 'gopay', note: 'GoFood & transport Salsa', sort_order: 8, is_demo: 1, created_at: now, updated_at: now },
      { id: accDanaSalsa, name: 'DANA Salsa', owner: 'Salsa', provider: 'DANA', type: 'ewallet', balance: 275000, credit_limit: 0, color_theme: 'dana', note: 'Dompet DANA Salsa', sort_order: 9, is_demo: 1, created_at: now, updated_at: now },
      { id: accCashSalsa, name: 'Cash Tunai Salsa', owner: 'Salsa', provider: 'Uang Tunai', type: 'cash', balance: 350000, credit_limit: 0, color_theme: 'sage', note: 'Uang tunai yang dipegang Salsa', sort_order: 10, is_demo: 1, created_at: now, updated_at: now }
    );

    const goalEmergency = newId();
    state.goals.push(
      { id: goalEmergency, name: 'Dana Darurat Bersama', icon: 'shield', color: 'sage', target_amount: 45000000, saved_amount: 22100000, deadline: shiftDays(today, 240), priority: 'tinggi', status: 'active', note: 'Tabungan gabungan Taka & Salsa', is_demo: 1, created_at: now, updated_at: now },
      { id: newId(), name: 'Liburan Berdua', icon: 'plane', color: 'sage', target_amount: 8500000, saved_amount: 3900000, deadline: shiftDays(today, 110), priority: 'sedang', status: 'active', note: 'Tiket kereta & penginapan', is_demo: 1, created_at: now, updated_at: now }
    );

    for (const [category, amount_limit] of [['Makan & Minum', 2400000], ['Transportasi', 900000], ['Cicilan & Leasing', 1800000], ['Belanja Harian', 1500000]]) {
      state.budgets.push({ id: newId(), month: currentMonth, category, amount_limit, is_demo: 1, created_at: now, updated_at: now });
    }

    state.transactions.push(
      { id: newId(), type: 'income', amount: 8500000, category: 'Gaji & Bonus', account_id: accBcaTaka, to_account_id: null, goal_id: null, note: 'Gaji bulanan Taka', occurred_date: shiftDays(today, -5), occurred_at: `${shiftDays(today, -5)}T09:00:00+07:00`, sync_status: 'pending', is_demo: 1, created_at: now, updated_at: now },
      { id: newId(), type: 'transfer', amount: 500000, category: 'Transfer Saldo', account_id: accBcaTaka, to_account_id: accBcaSalsa, goal_id: null, note: 'Transfer uang belanja ke BCA Salsa', occurred_date: shiftDays(today, -3), occurred_at: `${shiftDays(today, -3)}T11:20:00+07:00`, sync_status: 'pending', is_demo: 1, created_at: now, updated_at: now },
      { id: newId(), type: 'expense', amount: 48000, category: 'Makan & Minum', account_id: accGopaySalsa, to_account_id: null, goal_id: null, note: 'Makan siang Salsa', occurred_date: today, occurred_at: `${today}T12:15:00+07:00`, sync_status: 'pending', is_demo: 1, created_at: now, updated_at: now },
      { id: newId(), type: 'expense', amount: 35000, category: 'Transportasi', account_id: accCashTaka, to_account_id: null, goal_id: null, note: 'Bensin & parkir tunai Taka', occurred_date: today, occurred_at: `${today}T08:15:00+07:00`, sync_status: 'pending', is_demo: 1, created_at: now, updated_at: now }
    );

    state.settings.demo_mode = true;
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      ok: true,
      settings: state.settings,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async clearDemo() {
    await saveRecoveryCheckpoint('before_clear_demo');
    const state = loadState();
    state.accounts = state.accounts.filter((a) => !a.is_demo);
    state.transactions = state.transactions.filter((t) => !t.is_demo);
    state.budgets = state.budgets.filter((b) => !b.is_demo);
    state.goals = state.goals.filter((g) => !g.is_demo);
    state.settings.demo_mode = false;
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      ok: true,
      settings: state.settings,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async resetAllData() {
    await saveRecoveryCheckpoint('before_reset_all');
    const state = loadState();
    state.accounts = [];
    state.transactions = [];
    state.budgets = [];
    state.goals = [];
    state.bills = [];
    state.alarms = [];
    state.deleted_tombstones = [];
    state.hydratedFromSheets = true;
    state.dirtyLocal = true;
    state.localWriteVersion = (Number(state.localWriteVersion) || 0) + 1;
    state.settings.demo_mode = false;
    saveState(state);
    await flushVaultWrites();
    if (state.settings.sheets_mode === 'apps_script' && state.settings.sheets_auto_sync && state.settings.sheets_webhook_url) {
      try {
        await cloudApi.syncSheets({ forceOverwrite: true });
      } catch {
        // recorded in telemetry/error log
      }
    }
    return {
      ok: true,
      settings: state.settings,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async reconcilePartnerDataAndZeroCash() {
    const state = loadState();
    const result = reconcilePartnerDataInternal(state);
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      ok: true,
      ...result,
      settings: state.settings,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async syncTwoWay() {
    const state = loadState();
    const hasPending = hasUnsyncedLocalChanges(state);
    if (hasPending) {
      const pushRes = await cloudApi.syncSheets();
      return { mode: 'push', ...pushRes };
    }
    const pullRes = await cloudApi.pullSheets({ force: true });
    return { mode: 'pull', ...pullRes };
  },

  async reconcileWalletActualBalance(accountId, actualBalance = 0) {
    const state = loadState();
    const acc = state.accounts.find((a) => a.id === accountId);
    if (!acc) throw new Error('Dompet tidak ditemukan.');

    const now = nowIso();
    const currentBal = Math.round(Number(acc.balance || 0));
    const targetBal = Math.round(Number(actualBalance || 0));
    const diff = currentBal - targetBal;

    acc.balance = targetBal;
    acc.updated_at = now;
    saveState(state);
    triggerCloudAutoSync();
    await flushVaultWrites();
    return {
      ok: true,
      account: acc,
      diff,
      dailyBudget: computeDailyBudgetStatus(state)
    };
  },

  async exportFullBackup() {
    const state = loadState();
    const safeSettings = { ...(state.settings || {}) };
    delete safeSettings.sheets_webhook_url;
    delete safeSettings.sheets_api_token;
    delete safeSettings.sheets_api_token_configured;
    delete safeSettings.sheets_private_key;
    delete safeSettings.sheets_service_email;
    delete safeSettings.sheets_revision;
    delete safeSettings.sheets_script_version;
    delete safeSettings.sync_telemetry;
    return {
      app: 'RUMY WALLET',
      version: 1,
      exportedAt: nowIso(),
      timezone: 'Asia/Jakarta',
      data: {
        accounts: state.accounts || [],
        transactions: state.transactions || [],
        budgets: state.budgets || [],
        goals: state.goals || [],
        bills: state.bills || [],
        alarms: state.alarms || [],
        settings: safeSettings
      }
    };
  },

  async restoreFullBackup(rawBackup) {
    const payload = rawBackup?.data && typeof rawBackup.data === 'object' ? rawBackup.data : rawBackup;
    if (
      !payload ||
      typeof payload !== 'object' ||
      (!Array.isArray(payload.accounts) && !Array.isArray(payload.transactions))
    ) {
      throw new Error('Format file backup JSON tidak valid. Pastikan file berasal dari Backup Lengkap RUMY WALLET.');
    }

    await saveRecoveryCheckpoint('before_restore_backup');
    const current = loadState();
    const secrets = getInMemorySecrets();
    const normalized = normalizeStateShape({
      accounts: Array.isArray(payload.accounts) ? payload.accounts : [],
      transactions: Array.isArray(payload.transactions) ? payload.transactions : [],
      budgets: Array.isArray(payload.budgets) ? payload.budgets : [],
      goals: Array.isArray(payload.goals) ? payload.goals : [],
      bills: Array.isArray(payload.bills) ? payload.bills : [],
      alarms: Array.isArray(payload.alarms) ? payload.alarms : [],
      settings: {
        ...(current.settings || {}),
        ...(payload.settings || {}),
        sheets_mode: current.settings?.sheets_mode || 'apps_script',
        sheets_webhook_url: secrets.webhookUrl || current.settings?.sheets_webhook_url || '',
        sheets_auto_sync: current.settings?.sheets_auto_sync ?? true,
        demo_mode: false
      }
    });

    normalized.hydratedFromSheets = true;
    normalized.dirtyLocal = true;
    normalized.localWriteVersion = (Number(current.localWriteVersion) || 0) + 1;
    saveState(normalized);
    await flushVaultWrites();
    if (normalized.settings.sheets_mode === 'apps_script' && normalized.settings.sheets_auto_sync && normalized.settings.sheets_webhook_url) {
      try {
        await cloudApi.syncSheets({ forceOverwrite: true });
      } catch {
        // error recorded in telemetry
      }
    }

    return {
      ok: true,
      restored: {
        accounts: normalized.accounts.length,
        transactions: normalized.transactions.length,
        budgets: normalized.budgets.length,
        goals: normalized.goals.length,
        bills: normalized.bills.length
      }
    };
  },

  async restoreLatestCheckpoint() {
    const restored = await restoreRecoveryCheckpoint();
    const state = normalizeStateShape(restored.dbState || {});
    state.dirtyLocal = true;
    state.localWriteVersion = (Number(state.localWriteVersion) || 0) + 1;
    saveState(state);
    await flushVaultWrites();
    if (state.settings.sheets_mode === 'apps_script' && state.settings.sheets_auto_sync && state.settings.sheets_webhook_url) {
      try {
        await cloudApi.syncSheets({ forceOverwrite: true });
      } catch {
        // recorded in telemetry
      }
    }
    return {
      ok: true,
      reason: restored.reason,
      savedAt: restored.savedAt,
      counts: {
        accounts: state.accounts.length,
        transactions: state.transactions.length,
        budgets: state.budgets.length,
        goals: state.goals.length
      }
    };
  },

  async getSyncDiagnostics() {
    const state = loadState();
    return {
      storageBytes: getVaultStorageUsageBytes(),
      hasRecoveryCheckpoint: hasRecoveryCheckpoint(),
      hasPendingChanges: hasUnsyncedLocalChanges(state),
      scriptVersion: state.settings?.sheets_script_version || '',
      revision: state.settings?.sheets_revision || '',
      lastSync: state.settings?.sheets_last_sync || '',
      lastError: state.settings?.sheets_last_error || '',
      telemetry: state.settings?.sync_telemetry || {
        successCount: 0,
        failCount: 0,
        conflictMergedCount: 0,
        lastLatencyMs: 0,
        lastErrorAt: ''
      }
    };
  }
};
