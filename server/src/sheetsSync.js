import crypto from 'node:crypto';
import {
  db,
  getSettingsMap,
  setSetting,
  nowIso,
  withTransaction
} from './db.js';
import {
  normalizeJakartaDate,
  normalizeJakartaMonth
} from '../../client/src/lib/formatters.js';

const TAB_HEADERS = {
  Transaksi: [
    'ID', 'Tanggal', 'Waktu ISO', 'Tipe', 'Nominal (Rp)', 'Kategori',
    'Dompet ID', 'Nama Dompet', 'Ke Dompet ID', 'Target ID', 'Catatan', 'Status Sync', 'Diperbarui'
  ],
  Dompet: [
    'ID', 'Nama Dompet', 'Penyedia', 'Tipe', 'Saldo (Rp)', 'Limit Kredit (Rp)', 'Tema Warna', 'Catatan', 'Urutan', 'Diperbarui'
  ],
  Anggaran: [
    'ID', 'Bulan (YYYY-MM)', 'Kategori', 'Batas Anggaran (Rp)', 'Diperbarui'
  ],
  Target_Tabungan: [
    'ID', 'Nama Target', 'Ikon', 'Warna', 'Target (Rp)', 'Terkumpul (Rp)', 'Tenggat', 'Prioritas', 'Status', 'Catatan', 'Diperbarui'
  ],
  Log_Alarm: [
    'ID', 'Tanggal Pemicu', 'Batas Harian (Rp)', 'Total Belanja Hari Itu (Rp)', 'ID Transaksi Pemicu', 'Sudah Dikonfirmasi', 'Dicatat Pada'
  ]
};

let cachedToken = {
  email: '',
  token: '',
  expiresAt: 0
};

function base64Url(input) {
  return Buffer.from(input)
    .toString('base64')
    .replace(/=/g, '')
    .replace(/\+/g, '-')
    .replace(/\//g, '_');
}

async function getGoogleAccessToken(serviceEmail, rawPrivateKey) {
  const email = (serviceEmail || '').trim();
  const privateKey = (rawPrivateKey || '').replace(/\\n/g, '\n').trim();
  if (!email || !privateKey) {
    throw new Error('Service Account Email dan Private Key wajib diisi.');
  }

  const now = Math.floor(Date.now() / 1000);
  if (cachedToken.token && cachedToken.email === email && cachedToken.expiresAt > now + 120) {
    return cachedToken.token;
  }

  const header = base64Url(JSON.stringify({ alg: 'RS256', typ: 'JWT' }));
  const claim = base64Url(JSON.stringify({
    iss: email,
    scope: 'https://www.googleapis.com/auth/spreadsheets',
    aud: 'https://oauth2.googleapis.com/token',
    exp: now + 3600,
    iat: now
  }));

  const unsigned = `${header}.${claim}`;
  const signer = crypto.createSign('RSA-SHA256');
  signer.update(unsigned);
  const signature = signer.sign(privateKey);
  const jwt = `${unsigned}.${base64Url(signature)}`;

  const res = await fetch('https://oauth2.googleapis.com/token', {
    method: 'POST',
    headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
    body: new URLSearchParams({
      grant_type: 'urn:ietf:params:oauth:grant-type:jwt-bearer',
      assertion: jwt
    })
  });

  const data = await res.json();
  if (!res.ok || !data.access_token) {
    throw new Error(data.error_description || data.error || 'Gagal mendapatkan token Google OAuth2.');
  }

  cachedToken = {
    email,
    token: data.access_token,
    expiresAt: now + (Number(data.expires_in) || 3600)
  };
  return data.access_token;
}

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
    return { owner: m[1].trim() || fallbackOwner, note: (m[2] || '').trim() };
  }
  return { owner: fallbackOwner, note: s.trim() };
}

export function buildDatasetsFromDb() {
  const accounts = db.prepare('SELECT * FROM accounts ORDER BY sort_order ASC, created_at ASC').all();
  const accountNameById = new Map(
    accounts.map((a) => {
      const owner = a.owner || 'Taka';
      const label = a.name.toLowerCase().includes(owner.toLowerCase()) ? a.name : `[${owner}] ${a.name}`;
      return [a.id, label];
    })
  );

  const transactions = db.prepare('SELECT * FROM transactions ORDER BY occurred_date DESC, occurred_at DESC').all();
  const budgets = db.prepare('SELECT * FROM budgets ORDER BY month DESC, category ASC').all();
  const goals = db.prepare('SELECT * FROM goals ORDER BY created_at DESC').all();
  const alarms = db.prepare('SELECT * FROM alarm_logs ORDER BY created_at DESC').all();

  return {
    Transaksi: transactions.map((tx) => [
      tx.id,
      tx.occurred_date,
      tx.occurred_at,
      tx.type,
      Number(tx.amount),
      tx.category,
      tx.account_id,
      accountNameById.get(tx.account_id) || '',
      tx.to_account_id || '',
      tx.goal_id || '',
      tx.note || '',
      'synced',
      tx.updated_at
    ]),
    Dompet: accounts.map((a) => [
      a.id,
      a.name,
      a.provider || '',
      a.type,
      Number(a.balance),
      Number(a.credit_limit || 0),
      a.color_theme || 'sage',
      encodeNoteWithOwner(a.note || '', a.owner || 'Taka'),
      Number(a.sort_order || 0),
      a.updated_at
    ]),
    Anggaran: budgets.map((b) => [
      b.id,
      b.month,
      b.category,
      Number(b.amount_limit),
      b.updated_at
    ]),
    Target_Tabungan: goals.map((g) => [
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
    Log_Alarm: alarms.map((al) => [
      al.id,
      al.triggered_date,
      Number(al.daily_limit),
      Number(al.spent_amount),
      al.transaction_id || '',
      al.acknowledged ? 'Ya' : 'Belum',
      al.created_at
    ])
  };
}

async function callAppsScript(webhookUrl, payload, overrideToken = '') {
  const url = (webhookUrl || '').trim();
  if (!url) {
    throw new Error('URL Web App Google Apps Script belum diisi.');
  }
  const settings = getSettingsMap();
  const authToken = String(overrideToken || settings.sheets_api_token || '').trim();
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 15000);
  try {
    const res = await fetch(url, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        ...payload,
        auth_token: authToken
      }),
      redirect: 'follow',
      signal: controller.signal
    });
    const text = await res.text();
    let parsed;
    try {
      parsed = JSON.parse(text);
    } catch {
      throw new Error(`Respon Apps Script tidak valid (HTTP ${res.status}). Pastikan Web App dideploy dengan akses "Anyone".`);
    }
    if (!parsed.ok) {
      throw new Error(parsed.error || 'Apps Script mengembalikan kegagalan.');
    }
    return parsed;
  } finally {
    clearTimeout(timer);
  }
}

async function ensureSheetsApiTabs(spreadsheetId, token) {
  const metaRes = await fetch(
    `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}?fields=properties.title,sheets.properties.title`,
    { headers: { Authorization: `Bearer ${token}` } }
  );
  const meta = await metaRes.json();
  if (!metaRes.ok) {
    throw new Error(meta.error?.message || 'Gagal membaca metadata Google Spreadsheet.');
  }
  const existingTitles = new Set((meta.sheets || []).map((s) => s.properties?.title));
  const missing = Object.keys(TAB_HEADERS).filter((t) => !existingTitles.has(t));

  if (missing.length > 0) {
    const reqs = missing.map((title) => ({ addSheet: { properties: { title } } }));
    const batchRes = await fetch(
      `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}:batchUpdate`,
      {
        method: 'POST',
        headers: {
          Authorization: `Bearer ${token}`,
          'Content-Type': 'application/json'
        },
        body: JSON.stringify({ requests: reqs })
      }
    );
    if (!batchRes.ok) {
      const errBody = await batchRes.json().catch(() => ({}));
      throw new Error(errBody.error?.message || 'Gagal membuat tab baru di Google Spreadsheet.');
    }
  }
  return meta.properties?.title || 'Google Spreadsheet';
}

async function pushViaSheetsApi(spreadsheetId, serviceEmail, privateKey, datasets) {
  const token = await getGoogleAccessToken(serviceEmail, privateKey);
  const title = await ensureSheetsApiTabs(spreadsheetId, token);

  for (const [tabName, rows] of Object.entries(datasets)) {
    const headers = TAB_HEADERS[tabName];
    const clearUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${tabName}!A:Z`)}:clear`;
    await fetch(clearUrl, {
      method: 'POST',
      headers: { Authorization: `Bearer ${token}` }
    });

    const values = [headers, ...rows];
    const updateUrl = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(spreadsheetId)}/values/${encodeURIComponent(`${tabName}!A1`)}?valueInputOption=USER_ENTERED`;
    const upRes = await fetch(updateUrl, {
      method: 'PUT',
      headers: {
        Authorization: `Bearer ${token}`,
        'Content-Type': 'application/json'
      },
      body: JSON.stringify({ values })
    });
    if (!upRes.ok) {
      const errBody = await upRes.json().catch(() => ({}));
      throw new Error(errBody.error?.message || `Gagal menulis tab ${tabName}.`);
    }
  }

  return { ok: true, spreadsheetName: title };
}

export async function testSheetsConnection(override = {}) {
  const settings = getSettingsMap();
  const mode = override.sheets_mode ?? settings.sheets_mode;
  const webhookUrl = override.sheets_webhook_url ?? settings.sheets_webhook_url;
  const spreadsheetId = override.sheets_spreadsheet_id ?? settings.sheets_spreadsheet_id;
  const serviceEmail = override.sheets_service_email ?? settings.sheets_service_email;
  const privateKey = override.sheets_private_key ?? settings.sheets_private_key;

  if (mode === 'none') {
    return { ok: false, message: 'Mode sinkronisasi Google Spreadsheet belum diaktifkan.' };
  }
  if (mode === 'apps_script') {
    const res = await callAppsScript(webhookUrl, { action: 'ping' }, override.sheets_api_token || '');
    return {
      ok: true,
      spreadsheetName: res.spreadsheetName || 'Google Spreadsheet',
      spreadsheetUrl: res.spreadsheetUrl || '',
      message: `Terhubung ke "${res.spreadsheetName || 'Google Spreadsheet'}"`
    };
  }
  if (mode === 'sheets_api') {
    if (!spreadsheetId) throw new Error('Spreadsheet ID wajib diisi.');
    const token = await getGoogleAccessToken(serviceEmail, privateKey);
    const title = await ensureSheetsApiTabs(spreadsheetId, token);
    return {
      ok: true,
      spreadsheetName: title,
      message: `Terhubung ke "${title}" via Sheets API v4`
    };
  }
  throw new Error('Mode sinkronisasi tidak dikenal.');
}

let syncInFlight = false;
let syncQueued = false;

export async function pushFullSync() {
  const settings = getSettingsMap();
  const mode = settings.sheets_mode || 'none';
  if (mode === 'none') {
    return { ok: false, skipped: true, message: 'Mode sinkronisasi nonaktif.' };
  }

  const datasets = buildDatasetsFromDb();
  try {
    let result;
    if (mode === 'apps_script') {
      result = await callAppsScript(settings.sheets_webhook_url, {
        action: 'full_sync',
        datasets
      });
    } else if (mode === 'sheets_api') {
      result = await pushViaSheetsApi(
        settings.sheets_spreadsheet_id,
        settings.sheets_service_email,
        settings.sheets_private_key,
        datasets
      );
    } else {
      throw new Error('Mode sinkronisasi tidak valid.');
    }

    const syncedAt = nowIso();
    db.prepare(`UPDATE transactions SET sync_status = 'synced' WHERE sync_status != 'synced'`).run();
    setSetting('sheets_last_sync', syncedAt);
    setSetting('sheets_last_error', '');

    return {
      ok: true,
      syncedAt,
      counts: {
        Transaksi: datasets.Transaksi.length,
        Dompet: datasets.Dompet.length,
        Anggaran: datasets.Anggaran.length,
        Target_Tabungan: datasets.Target_Tabungan.length
      },
      detail: result
    };
  } catch (err) {
    const message = err?.message || 'Sinkronisasi Google Spreadsheet gagal.';
    db.prepare(`UPDATE transactions SET sync_status = 'error' WHERE sync_status = 'pending'`).run();
    setSetting('sheets_last_error', message);
    throw err;
  }
}

export async function pullFromSheets() {
  const settings = getSettingsMap();
  const mode = settings.sheets_mode || 'none';
  if (mode === 'none') {
    throw new Error('Aktifkan mode Google Spreadsheet terlebih dahulu.');
  }

  let datasets = {};
  if (mode === 'apps_script') {
    const res = await callAppsScript(settings.sheets_webhook_url, { action: 'pull' });
    datasets = res.datasets || {};
  } else if (mode === 'sheets_api') {
    const token = await getGoogleAccessToken(settings.sheets_service_email, settings.sheets_private_key);
    await ensureSheetsApiTabs(settings.sheets_spreadsheet_id, token);
    for (const tabName of ['Dompet', 'Target_Tabungan', 'Anggaran', 'Transaksi']) {
      const url = `https://sheets.googleapis.com/v4/spreadsheets/${encodeURIComponent(settings.sheets_spreadsheet_id)}/values/${encodeURIComponent(`${tabName}!A2:M`)}`;
      const res = await fetch(url, { headers: { Authorization: `Bearer ${token}` } });
      const data = await res.json();
      datasets[tabName] = Array.isArray(data.values) ? data.values : [];
    }
  }

  const imported = { Dompet: 0, Target_Tabungan: 0, Anggaran: 0, Transaksi: 0 };
  const now = nowIso();

  withTransaction(() => {
    const dompetRows = Array.isArray(datasets.Dompet) ? datasets.Dompet : [];
    const upsertAcc = db.prepare(`
      INSERT INTO accounts (id, name, owner, provider, type, balance, credit_limit, color_theme, note, sort_order, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name, owner = excluded.owner, provider = excluded.provider, type = excluded.type,
        balance = excluded.balance, credit_limit = excluded.credit_limit,
        color_theme = excluded.color_theme, note = excluded.note,
        sort_order = excluded.sort_order, updated_at = excluded.updated_at
    `);
    for (const r of dompetRows) {
      if (!r[0] || !r[1]) continue;
      const validType = ['bank', 'ewallet', 'cash', 'credit', 'savings'].includes(r[3]) ? r[3] : 'bank';
      const decoded = decodeOwnerFromNote(String(r[7] || ''), 'Taka');
      upsertAcc.run(
        String(r[0]), String(r[1]), decoded.owner, String(r[2] || ''), validType,
        Number(r[4]) || 0, Number(r[5]) || 0, String(r[6] || 'sage'),
        decoded.note, Number(r[8]) || 0, now, String(r[9] || now)
      );
      imported.Dompet += 1;
    }

    const goalRows = Array.isArray(datasets.Target_Tabungan) ? datasets.Target_Tabungan : [];
    const upsertGoal = db.prepare(`
      INSERT INTO goals (id, name, icon, color, target_amount, saved_amount, deadline, priority, status, note, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        name = excluded.name, icon = excluded.icon, color = excluded.color,
        target_amount = excluded.target_amount, saved_amount = excluded.saved_amount,
        deadline = excluded.deadline, priority = excluded.priority,
        status = excluded.status, note = excluded.note, updated_at = excluded.updated_at
    `);
    for (const r of goalRows) {
      if (!r[0] || !r[1]) continue;
      const priority = ['tinggi', 'sedang', 'rendah'].includes(r[7]) ? r[7] : 'sedang';
      const status = ['active', 'completed', 'archived'].includes(r[8]) ? r[8] : 'active';
      upsertGoal.run(
        String(r[0]), String(r[1]), String(r[2] || 'shield'), String(r[3] || 'sage'),
        Math.max(1, Number(r[4]) || 1), Math.max(0, Number(r[5]) || 0),
        r[6] ? normalizeJakartaDate(r[6], '') : '', priority, status, String(r[9] || ''), now, String(r[10] || now)
      );
      imported.Target_Tabungan += 1;
    }

    const budgetRows = Array.isArray(datasets.Anggaran) ? datasets.Anggaran : [];
    const upsertBudget = db.prepare(`
      INSERT INTO budgets (id, month, category, amount_limit, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, 0, ?, ?)
      ON CONFLICT(month, category) DO UPDATE SET
        amount_limit = excluded.amount_limit, updated_at = excluded.updated_at
    `);
    for (const r of budgetRows) {
      if (!r[0] || !r[1] || !r[2]) continue;
      upsertBudget.run(
        String(r[0]), normalizeJakartaMonth(r[1], ''), String(r[2]),
        Math.max(1, Number(r[3]) || 1), now, String(r[4] || now)
      );
      imported.Anggaran += 1;
    }

    const txRows = Array.isArray(datasets.Transaksi) ? datasets.Transaksi : [];
    const upsertTx = db.prepare(`
      INSERT INTO transactions (id, type, amount, category, account_id, to_account_id, goal_id, note, occurred_at, occurred_date, sync_status, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'synced', 0, ?, ?)
      ON CONFLICT(id) DO UPDATE SET
        type = excluded.type, amount = excluded.amount, category = excluded.category,
        account_id = excluded.account_id, to_account_id = excluded.to_account_id,
        goal_id = excluded.goal_id, note = excluded.note,
        occurred_at = excluded.occurred_at, occurred_date = excluded.occurred_date,
        sync_status = 'synced', updated_at = excluded.updated_at
    `);
    for (const r of txRows) {
      if (!r[0] || !r[6]) continue;
      const txType = ['expense', 'income', 'transfer', 'savings'].includes(r[3]) ? r[3] : 'expense';
      const occurredDate = normalizeJakartaDate(r[1], normalizeJakartaDate(now, ''));
      const occurredAt = String(r[2] || `${occurredDate}T12:00:00+07:00`);
      upsertTx.run(
        String(r[0]), txType, Math.max(1, Number(r[4]) || 1), String(r[5] || 'Lainnya'),
        String(r[6]), r[8] ? String(r[8]) : null, r[9] ? String(r[9]) : null,
        String(r[10] || ''), occurredAt, occurredDate, now, String(r[12] || now)
      );
      imported.Transaksi += 1;
    }
  });

  const syncedAt = nowIso();
  setSetting('sheets_last_sync', syncedAt);
  setSetting('sheets_last_error', '');

  return { ok: true, syncedAt, imported };
}

export function triggerAutoSync() {
  const settings = getSettingsMap();
  if (settings.sheets_mode === 'none' || settings.sheets_auto_sync !== 'true') {
    return;
  }

  if (syncInFlight) {
    syncQueued = true;
    return;
  }

  syncInFlight = true;
  setImmediate(async () => {
    try {
      await pushFullSync();
    } catch {
      // error already recorded in sheets_last_error
    } finally {
      syncInFlight = false;
      if (syncQueued) {
        syncQueued = false;
        triggerAutoSync();
      }
    }
  });
}
