import 'dotenv/config';
import express from 'express';
import cors from 'cors';
import crypto from 'node:crypto';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { ZodError } from 'zod';
import { db, getDbPath, getSettingsMap, getTodayDateString } from './db.js';
import { pullFromSheets } from './sheetsSync.js';
import accountsRouter from './routes/accounts.js';
import transactionsRouter from './routes/transactions.js';
import budgetsRouter from './routes/budgets.js';
import goalsRouter from './routes/goals.js';
import billsRouter from './routes/bills.js';
import insightsRouter from './routes/insights.js';
import settingsRouter from './routes/settings.js';

const __dirname = path.dirname(fileURLToPath(import.meta.url));
const clientDistDir = path.resolve(__dirname, '../../client/dist');
const PORT = Number(process.env.PORT) || 4000;

const app = express();
app.disable('x-powered-by');
app.use((_req, res, next) => {
  res.setHeader('X-Content-Type-Options', 'nosniff');
  res.setHeader('X-Frame-Options', 'DENY');
  res.setHeader('Referrer-Policy', 'no-referrer');
  res.setHeader('Permissions-Policy', 'camera=(self), microphone=(), geolocation=()');
  next();
});
const allowedOrigins = String(process.env.ALLOWED_ORIGINS || '')
  .split(',')
  .map((o) => o.trim())
  .filter(Boolean);

function isOriginAllowed(origin) {
  if (!origin) return true; // same-origin / server-to-server / curl
  if (allowedOrigins.length > 0) {
    return allowedOrigins.includes('*') || allowedOrigins.includes(origin);
  }
  return /^https?:\/\/(localhost|127\.0\.0\.1|192\.168\.\d+\.\d+|10\.\d+\.\d+\.\d+)(:\d+)?$/i.test(origin);
}

app.use(cors({
  origin(origin, callback) {
    if (isOriginAllowed(origin)) return callback(null, true);
    return callback(new Error('Origin tidak diizinkan oleh kebijakan CORS.'));
  }
}));
app.use(express.json({ limit: '1mb' }));

// Optional Bearer / x-rumy-token API authentication when API_ACCESS_TOKEN env is configured
const serverApiToken = String(process.env.API_ACCESS_TOKEN || '').trim();
app.use('/api', (req, res, next) => {
  if (!serverApiToken || req.path === '/health') return next();
  const authHeader = String(req.headers.authorization || '');
  const bearer = authHeader.startsWith('Bearer ') ? authHeader.slice(7).trim() : '';
  const provided = bearer || String(req.headers['x-rumy-token'] || '').trim();
  const a = Buffer.from(provided);
  const b = Buffer.from(serverApiToken);
  if (a.length !== b.length || !crypto.timingSafeEqual(a, b)) {
    return res.status(401).json({ error: 'Akses API ditolak: token autentikasi server tidak valid.' });
  }
  next();
});

// Lightweight per-IP rate limiter for API routes (180 requests / minute)
const rateMap = new Map();
setInterval(() => {
  const now = Date.now();
  for (const [ip, entry] of rateMap.entries()) {
    if (now > entry.resetAt) rateMap.delete(ip);
  }
}, 5 * 60_000).unref();

app.use('/api', (req, res, next) => {
  const ip = req.ip || 'local';
  const now = Date.now();
  const entry = rateMap.get(ip) || { count: 0, resetAt: now + 60_000 };
  if (now > entry.resetAt) {
    entry.count = 0;
    entry.resetAt = now + 60_000;
  }
  entry.count += 1;
  rateMap.set(ip, entry);
  if (entry.count > 180) {
    return res.status(429).json({ error: 'Terlalu banyak permintaan. Coba lagi sebentar.' });
  }
  next();
});

app.get('/api/health', (_req, res) => {
  res.json({
    status: 'ok',
    app: 'SakuRapi API',
    date: getTodayDateString(),
    db: 'sqlite',
    uptimeSec: Math.round(process.uptime()),
    time: new Date().toISOString()
  });
});

app.use('/api/accounts', accountsRouter);
app.use('/api/transactions', transactionsRouter);
app.use('/api/budgets', budgetsRouter);
app.use('/api/goals', goalsRouter);
app.use('/api/bills', billsRouter);
app.use('/api/insights', insightsRouter);
app.use('/api/settings', settingsRouter);
app.get('/api/alarms', (_req, res) => {
  const alarms = db.prepare('SELECT * FROM alarm_logs ORDER BY created_at DESC LIMIT 30').all();
  res.json({ alarms });
});

app.use('/api/*', (_req, res) => {
  res.status(404).json({ error: 'Endpoint API tidak ditemukan.' });
});

if (fs.existsSync(path.join(clientDistDir, 'index.html'))) {
  app.use(express.static(clientDistDir));
  app.get('*', (req, res, next) => {
    if (req.path.startsWith('/api')) return next();
    res.sendFile(path.join(clientDistDir, 'index.html'));
  });
}

app.use((err, _req, res, _next) => {
  if (err instanceof ZodError) {
    const firstIssue = err.issues[0];
    return res.status(400).json({
      error: firstIssue?.message || 'Data yang dimasukkan tidak valid.',
      issues: err.issues
    });
  }
  console.error('[SakuRapi Server Error]', err);
  res.status(500).json({
    error: 'Terjadi kesalahan pada server. Silakan coba lagi.'
  });
});

function getLocalLanUrls(port) {
  const urls = [];
  const nets = os.networkInterfaces();
  for (const entries of Object.values(nets)) {
    if (!entries) continue;
    for (const net of entries) {
      if (net.family === 'IPv4' && !net.internal) {
        urls.push(`http://${net.address}:${port}`);
      }
    }
  }
  return urls;
}

app.listen(PORT, '0.0.0.0', async () => {
  console.log(`\nSakuRapi berjalan di:`);
  console.log(`  PC Lokal   : http://localhost:${PORT}`);
  for (const url of getLocalLanUrls(PORT)) {
    console.log(`  HP / Tablet: ${url}`);
  }
  console.log(`  Database   : ${getDbPath()}\n`);

  // Auto-hydrate from Google Spreadsheet when starting with an empty SQLite DB (e.g. cloud container boot)
  try {
    const settings = getSettingsMap();
    const accCount = Number(db.prepare('SELECT COUNT(*) AS c FROM accounts').get()?.c || 0);
    const txCount = Number(db.prepare('SELECT COUNT(*) AS c FROM transactions').get()?.c || 0);
    if (settings.sheets_mode && settings.sheets_mode !== 'none' && accCount === 0 && txCount === 0) {
      const pulled = await pullFromSheets();
      console.log('[SakuRapi Cloud Sync] Data awal dipulihkan dari Google Spreadsheet:', pulled.imported);
    }
  } catch (err) {
    console.warn('[SakuRapi Cloud Sync] Lewati pemulihan awal Google Sheets:', err?.message || err);
  }
});
