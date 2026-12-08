import { Router } from 'express';
import fs from 'node:fs';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import {
  db,
  getSettingsMap,
  setSetting,
  getTodayDateString,
  getDailyBudgetStatus
} from '../db.js';
import { settingsUpdateSchema } from '../validators.js';
import { testSheetsConnection, pushFullSync, pullFromSheets } from '../sheetsSync.js';
import { loadDemoDataset, clearDemoDataset } from '../demoData.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const codeGsPath = path.resolve(__dirname, '../../../google-sheets/Code.gs');

const router = Router();

function parseJsonArray(raw) {
  if (Array.isArray(raw)) return raw;
  try {
    const parsed = JSON.parse(raw || '[]');
    return Array.isArray(parsed) ? parsed : [];
  } catch {
    return [];
  }
}

function buildPublicSettings() {
  const s = getSettingsMap();
  return {
    profile_name: s.profile_name || 'Pengguna SakuRapi',
    profile_initials: s.profile_initials || 'SR',
    profile_avatar: s.profile_avatar || '',
    daily_budget_limit: Number(s.daily_budget_limit) || 0,
    daily_alarm_enabled: s.daily_alarm_enabled === 'true',
    daily_alarm_warning_80: s.daily_alarm_warning_80 === 'true',
    daily_alarm_sound: s.daily_alarm_sound || 'chime',
    daily_alarm_volume: Number(s.daily_alarm_volume ?? 0.8),
    daily_alarm_muted_date: s.daily_alarm_muted_date || '',
    sheets_mode: s.sheets_mode || 'none',
    sheets_webhook_url: s.sheets_webhook_url || '',
    sheets_api_token_configured: Boolean(s.sheets_api_token && s.sheets_api_token.trim()),
    sheets_spreadsheet_id: s.sheets_spreadsheet_id || '',
    sheets_service_email: s.sheets_service_email || '',
    sheets_private_key_configured: Boolean(s.sheets_private_key && s.sheets_private_key.trim()),
    sheets_auto_sync: s.sheets_auto_sync === 'true',
    sheets_last_sync: s.sheets_last_sync || '',
    sheets_last_error: s.sheets_last_error || '',
    demo_mode: s.demo_mode === 'true',
    wallet_owners: parseJsonArray(s.wallet_owners || '["Taka","Salsa","Bersama"]'),
    custom_expense_categories: parseJsonArray(s.custom_expense_categories),
    custom_income_categories: parseJsonArray(s.custom_income_categories)
  };
}

router.get('/', (_req, res) => {
  const alarms = db.prepare('SELECT * FROM alarm_logs ORDER BY created_at DESC LIMIT 20').all();
  res.json({
    settings: buildPublicSettings(),
    dailyBudget: getDailyBudgetStatus(),
    alarms
  });
});

router.put('/', (req, res, next) => {
  try {
    const parsed = settingsUpdateSchema.parse(req.body);
    for (const [key, value] of Object.entries(parsed)) {
      if (value === undefined) continue;
      if ((key === 'sheets_private_key' || key === 'sheets_api_token') && String(value).trim() === '') {
        continue; // keep existing secret unless explicitly replaced
      }
      if (Array.isArray(value)) {
        setSetting(key, JSON.stringify(value));
      } else {
        setSetting(key, typeof value === 'boolean' ? String(value) : String(value));
      }
    }
    res.json({
      settings: buildPublicSettings(),
      dailyBudget: getDailyBudgetStatus()
    });
  } catch (err) {
    next(err);
  }
});

router.get('/apps-script', (_req, res) => {
  try {
    const script = fs.readFileSync(codeGsPath, 'utf8');
    res.json({ script });
  } catch {
    res.status(500).json({ error: 'Berkas Code.gs tidak ditemukan di server.' });
  }
});

router.get('/alarms', (_req, res) => {
  const alarms = db.prepare('SELECT * FROM alarm_logs ORDER BY created_at DESC LIMIT 30').all();
  res.json({ alarms });
});

router.post('/alarm/mute-today', (_req, res) => {
  const today = getTodayDateString();
  setSetting('daily_alarm_muted_date', today);
  db.prepare('UPDATE alarm_logs SET acknowledged = 1 WHERE triggered_date = ?').run(today);
  res.json({
    settings: buildPublicSettings(),
    dailyBudget: getDailyBudgetStatus()
  });
});

router.post('/alarm/unmute', (_req, res) => {
  setSetting('daily_alarm_muted_date', '');
  res.json({
    settings: buildPublicSettings(),
    dailyBudget: getDailyBudgetStatus()
  });
});

router.post('/sheets/test', async (req, res) => {
  try {
    const result = await testSheetsConnection(req.body || {});
    res.json(result);
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err?.message || 'Gagal menghubungkan ke Google Spreadsheet.'
    });
  }
});

router.post('/sheets/sync', async (_req, res) => {
  try {
    const result = await pushFullSync();
    res.json({
      ...result,
      settings: buildPublicSettings()
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err?.message || 'Sinkronisasi ke Google Spreadsheet gagal.',
      settings: buildPublicSettings()
    });
  }
});

router.post('/sheets/pull', async (_req, res) => {
  try {
    const result = await pullFromSheets();
    res.json({
      ...result,
      settings: buildPublicSettings()
    });
  } catch (err) {
    res.status(400).json({
      ok: false,
      error: err?.message || 'Gagal mengambil data dari Google Spreadsheet.',
      settings: buildPublicSettings()
    });
  }
});

router.post('/demo/load', (_req, res) => {
  loadDemoDataset();
  res.json({
    ok: true,
    settings: buildPublicSettings(),
    dailyBudget: getDailyBudgetStatus()
  });
});

router.post('/demo/clear', (_req, res) => {
  clearDemoDataset();
  res.json({
    ok: true,
    settings: buildPublicSettings(),
    dailyBudget: getDailyBudgetStatus()
  });
});

router.post('/reset-all', (_req, res) => {
  db.exec(`
    DELETE FROM transactions;
    DELETE FROM budgets;
    DELETE FROM goals;
    DELETE FROM bills;
    DELETE FROM alarm_logs;
    DELETE FROM accounts;
  `);
  setSetting('demo_mode', 'false');
  res.json({
    ok: true,
    settings: buildPublicSettings(),
    dailyBudget: getDailyBudgetStatus()
  });
});

function escapeCsvCell(val) {
  let str = String(val ?? '');
  if (/^[=+\-@\t\r]/.test(str)) {
    str = `'${str}`;
  }
  if (/[",\r\n]/.test(str)) {
    return `"${str.replace(/"/g, '""')}"`;
  }
  return str;
}

router.get('/export/csv', (_req, res) => {
  const accounts = db.prepare('SELECT id, name FROM accounts').all();
  const goals = db.prepare('SELECT id, name FROM goals').all();
  const accMap = new Map(accounts.map((a) => [a.id, a.name]));
  const goalMap = new Map(goals.map((g) => [g.id, g.name]));
  const rows = db.prepare('SELECT * FROM transactions ORDER BY occurred_date DESC, occurred_at DESC').all();

  const header = ['Tanggal', 'Waktu', 'Tipe', 'Kategori', 'Nominal (Rp)', 'Dompet', 'Dompet Tujuan', 'Target Tabungan', 'Catatan', 'Status Sync'];
  const lines = [header.map(escapeCsvCell).join(',')];

  for (const tx of rows) {
    const cols = [
      tx.occurred_date,
      tx.occurred_at,
      tx.type,
      tx.category,
      Number(tx.amount),
      accMap.get(tx.account_id) || '',
      tx.to_account_id ? (accMap.get(tx.to_account_id) || '') : '',
      tx.goal_id ? (goalMap.get(tx.goal_id) || '') : '',
      tx.note || '',
      tx.sync_status
    ];
    lines.push(cols.map(escapeCsvCell).join(','));
  }

  const bom = '\uFEFF';
  res.setHeader('Content-Type', 'text/csv; charset=utf-8');
  res.setHeader('Content-Disposition', 'attachment; filename="sakurapi-transaksi.csv"');
  res.send(bom + lines.join('\r\n'));
});

export default router;
