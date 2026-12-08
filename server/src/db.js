import { DatabaseSync } from 'node:sqlite';
import fs from 'node:fs';
import path from 'node:path';
import crypto from 'node:crypto';
import { fileURLToPath } from 'node:url';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const serverRoot = path.resolve(__dirname, '..');
const defaultDataDir = path.join(serverRoot, 'data');

const dbPath = process.env.DB_PATH && process.env.DB_PATH.trim()
  ? path.resolve(process.env.DB_PATH.trim())
  : path.join(defaultDataDir, 'sakurapi.db');

fs.mkdirSync(path.dirname(dbPath), { recursive: true });

export const db = new DatabaseSync(dbPath);

db.exec(`
  PRAGMA foreign_keys = ON;
  PRAGMA journal_mode = WAL;

  CREATE TABLE IF NOT EXISTS accounts (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    provider TEXT NOT NULL DEFAULT '',
    type TEXT NOT NULL CHECK(type IN ('bank', 'ewallet', 'cash', 'credit', 'savings')),
    balance REAL NOT NULL DEFAULT 0,
    credit_limit REAL NOT NULL DEFAULT 0,
    color_theme TEXT NOT NULL DEFAULT 'sage',
    note TEXT NOT NULL DEFAULT '',
    sort_order INTEGER NOT NULL DEFAULT 0,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS goals (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    icon TEXT NOT NULL DEFAULT 'shield',
    color TEXT NOT NULL DEFAULT 'sage',
    target_amount REAL NOT NULL,
    saved_amount REAL NOT NULL DEFAULT 0,
    deadline TEXT NOT NULL DEFAULT '',
    priority TEXT NOT NULL DEFAULT 'sedang' CHECK(priority IN ('tinggi', 'sedang', 'rendah')),
    status TEXT NOT NULL DEFAULT 'active' CHECK(status IN ('active', 'completed', 'archived')),
    note TEXT NOT NULL DEFAULT '',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS transactions (
    id TEXT PRIMARY KEY,
    type TEXT NOT NULL CHECK(type IN ('expense', 'income', 'transfer', 'savings')),
    amount REAL NOT NULL,
    category TEXT NOT NULL,
    account_id TEXT NOT NULL,
    to_account_id TEXT,
    goal_id TEXT,
    note TEXT NOT NULL DEFAULT '',
    occurred_at TEXT NOT NULL,
    occurred_date TEXT NOT NULL,
    sync_status TEXT NOT NULL DEFAULT 'pending',
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );

  CREATE INDEX IF NOT EXISTS idx_tx_date ON transactions(occurred_date DESC, occurred_at DESC);
  CREATE INDEX IF NOT EXISTS idx_tx_type ON transactions(type);
  CREATE INDEX IF NOT EXISTS idx_tx_account ON transactions(account_id);

  CREATE TABLE IF NOT EXISTS budgets (
    id TEXT PRIMARY KEY,
    month TEXT NOT NULL,
    category TEXT NOT NULL,
    amount_limit REAL NOT NULL,
    is_demo INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL,
    UNIQUE(month, category)
  );

  CREATE TABLE IF NOT EXISTS alarm_logs (
    id TEXT PRIMARY KEY,
    triggered_date TEXT NOT NULL,
    daily_limit REAL NOT NULL,
    spent_amount REAL NOT NULL,
    transaction_id TEXT NOT NULL DEFAULT '',
    acknowledged INTEGER NOT NULL DEFAULT 0,
    created_at TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS settings (
    key TEXT PRIMARY KEY,
    value TEXT NOT NULL
  );

  CREATE TABLE IF NOT EXISTS bills (
    id TEXT PRIMARY KEY,
    name TEXT NOT NULL,
    amount REAL NOT NULL,
    due_date TEXT NOT NULL,
    category TEXT NOT NULL DEFAULT 'Cicilan & Leasing',
    account_id TEXT NOT NULL DEFAULT '',
    recurring TEXT NOT NULL DEFAULT 'monthly',
    status TEXT NOT NULL DEFAULT 'unpaid',
    last_paid_date TEXT NOT NULL DEFAULT '',
    note TEXT NOT NULL DEFAULT '',
    created_at TEXT NOT NULL,
    updated_at TEXT NOT NULL
  );
`);

const accountColumns = db.prepare("PRAGMA table_info('accounts')").all();
if (!accountColumns.some((c) => c.name === 'owner')) {
  db.exec("ALTER TABLE accounts ADD COLUMN owner TEXT NOT NULL DEFAULT 'Taka'");
}

const DEFAULT_SETTINGS = {
  profile_name: 'Taka & Salsa',
  profile_initials: 'TS',
  profile_avatar: '',
  wallet_owners: '["Taka","Salsa","Bersama"]',
  daily_budget_limit: '150000',
  daily_alarm_enabled: 'true',
  daily_alarm_warning_80: 'true',
  daily_alarm_sound: 'chime',
  daily_alarm_volume: '0.8',
  daily_alarm_muted_date: '',
  sheets_mode: process.env.SHEETS_MODE || 'none',
  sheets_webhook_url: process.env.SHEETS_WEBHOOK_URL || '',
  sheets_api_token: process.env.SHEETS_API_TOKEN || '',
  sheets_spreadsheet_id: process.env.SHEETS_SPREADSHEET_ID || '',
  sheets_service_email: process.env.SHEETS_SERVICE_EMAIL || '',
  sheets_private_key: process.env.SHEETS_PRIVATE_KEY || '',
  sheets_auto_sync: 'true',
  sheets_last_sync: '',
  sheets_last_error: '',
  demo_mode: 'false',
  custom_expense_categories: '[]',
  custom_income_categories: '[]'
};

const insertSettingStmt = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
for (const [key, value] of Object.entries(DEFAULT_SETTINGS)) {
  insertSettingStmt.run(key, String(value));
}

if (process.env.SHEETS_WEBHOOK_URL && process.env.SHEETS_WEBHOOK_URL.trim()) {
  const curUrl = db.prepare("SELECT value FROM settings WHERE key = 'sheets_webhook_url'").get();
  if (!curUrl || !curUrl.value) {
    db.prepare("UPDATE settings SET value = ? WHERE key = 'sheets_webhook_url'").run(process.env.SHEETS_WEBHOOK_URL.trim());
    db.prepare("UPDATE settings SET value = ? WHERE key = 'sheets_mode'").run(process.env.SHEETS_MODE || 'apps_script');
  }
}

export function newId() {
  return crypto.randomUUID();
}

export function nowIso() {
  return new Date().toISOString();
}

export function getTodayDateString() {
  try {
    return new Intl.DateTimeFormat('en-CA', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit'
    }).format(new Date());
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function getCurrentMonthString() {
  return getTodayDateString().slice(0, 7);
}

export function withTransaction(fn) {
  db.exec('BEGIN IMMEDIATE');
  try {
    const result = fn();
    db.exec('COMMIT');
    return result;
  } catch (err) {
    try {
      db.exec('ROLLBACK');
    } catch {
      // ignore rollback errors
    }
    throw err;
  }
}

export function getSettingsMap() {
  const rows = db.prepare('SELECT key, value FROM settings').all();
  const map = {};
  for (const row of rows) {
    map[row.key] = row.value;
  }
  return map;
}

export function setSetting(key, value) {
  db.prepare('INSERT INTO settings (key, value) VALUES (?, ?) ON CONFLICT(key) DO UPDATE SET value = excluded.value')
    .run(key, String(value ?? ''));
}

export function getDailyBudgetStatus(dateStr = getTodayDateString()) {
  const settings = getSettingsMap();
  const limit = Math.max(0, Number(settings.daily_budget_limit) || 0);
  const row = db.prepare(`
    SELECT COALESCE(SUM(amount), 0) AS spent
    FROM transactions
    WHERE type = 'expense' AND occurred_date = ?
  `).get(dateStr);

  const spent = Number(row?.spent || 0);
  const remaining = limit - spent;
  const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
  const alarmEnabled = settings.daily_alarm_enabled === 'true';
  const warning80Enabled = settings.daily_alarm_warning_80 === 'true';
  const isMutedToday = settings.daily_alarm_muted_date === dateStr;

  let status = 'safe';
  if (limit > 0 && spent >= limit) {
    status = 'exceeded';
  } else if (limit > 0 && percent >= 80) {
    status = 'warning';
  }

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
    sound: settings.daily_alarm_sound || 'chime',
    volume: Number(settings.daily_alarm_volume ?? 0.8)
  };
}

export function applyTransactionBalance(tx, direction = 1) {
  const now = nowIso();
  const delta = Number(tx.amount) * direction;

  if (tx.type === 'expense') {
    db.prepare('UPDATE accounts SET balance = balance - ?, updated_at = ? WHERE id = ?')
      .run(delta, now, tx.account_id);
  } else if (tx.type === 'income') {
    db.prepare('UPDATE accounts SET balance = balance + ?, updated_at = ? WHERE id = ?')
      .run(delta, now, tx.account_id);
  } else if (tx.type === 'transfer') {
    db.prepare('UPDATE accounts SET balance = balance - ?, updated_at = ? WHERE id = ?')
      .run(delta, now, tx.account_id);
    if (tx.to_account_id) {
      db.prepare('UPDATE accounts SET balance = balance + ?, updated_at = ? WHERE id = ?')
        .run(delta, now, tx.to_account_id);
    }
  } else if (tx.type === 'savings') {
    db.prepare('UPDATE accounts SET balance = balance - ?, updated_at = ? WHERE id = ?')
      .run(delta, now, tx.account_id);
    if (tx.goal_id) {
      db.prepare('UPDATE goals SET saved_amount = MAX(0, saved_amount + ?), updated_at = ? WHERE id = ?')
        .run(delta, now, tx.goal_id);
      const goal = db.prepare('SELECT id, saved_amount, target_amount, status FROM goals WHERE id = ?').get(tx.goal_id);
      if (goal && goal.status !== 'archived') {
        const nextStatus = goal.saved_amount >= goal.target_amount ? 'completed' : 'active';
        if (nextStatus !== goal.status) {
          db.prepare('UPDATE goals SET status = ?, updated_at = ? WHERE id = ?').run(nextStatus, now, goal.id);
        }
      }
    }
  }
}

export function getDbPath() {
  return dbPath;
}
