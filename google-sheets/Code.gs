/**
 * SakuRapi Google Apps Script Webhook Connector
 * --------------------------------------------
 * Cara pasang:
 * 1. Buka Google Spreadsheet Anda (atau buat baru di sheets.new).
 * 2. Klik menu Extensions -> Apps Script.
 * 3. Hapus kode bawaan, lalu tempel seluruh kode ini dan klik Simpan (Ctrl+S).
 * 4. Klik Deploy -> New deployment -> pilih jenis "Web app".
 * 5. Atur "Execute as": Me, dan "Who has access": Anyone.
 * 6. Klik Deploy, izinkan akses Google Account Anda, lalu salin "Web app URL".
 * 7. Tempel URL tersebut ke menu Pengaturan -> Sinkronisasi Google Spreadsheet di SakuRapi.
 */

const SHEET_SCHEMAS = {
  Transaksi: {
    headers: [
      'ID', 'Tanggal', 'Waktu ISO', 'Tipe', 'Nominal (Rp)', 'Kategori',
      'Dompet ID', 'Nama Dompet', 'Ke Dompet ID', 'Target ID', 'Catatan', 'Status Sync', 'Diperbarui'
    ],
    numericCols: [5]
  },
  Dompet: {
    headers: [
      'ID', 'Nama Dompet', 'Penyedia', 'Tipe', 'Saldo (Rp)', 'Limit Kredit (Rp)', 'Tema Warna', 'Catatan', 'Urutan', 'Diperbarui'
    ],
    numericCols: [5, 6]
  },
  Anggaran: {
    headers: [
      'ID', 'Bulan (YYYY-MM)', 'Kategori', 'Batas Anggaran (Rp)', 'Diperbarui'
    ],
    numericCols: [4]
  },
  Target_Tabungan: {
    headers: [
      'ID', 'Nama Target', 'Ikon', 'Warna', 'Target (Rp)', 'Terkumpul (Rp)', 'Tenggat', 'Prioritas', 'Status', 'Catatan', 'Diperbarui'
    ],
    numericCols: [5, 6]
  },
  Log_Alarm: {
    headers: [
      'ID', 'Tanggal Pemicu', 'Batas Harian (Rp)', 'Total Belanja Hari Itu (Rp)', 'ID Transaksi Pemicu', 'Sudah Dikonfirmasi', 'Dicatat Pada'
    ],
    numericCols: [3, 4]
  }
};

const FALLBACK_ACCESS_KEY = '__RUMY_ACCESS_KEY__';

function getConfiguredAccessKey() {
  try {
    const propKey = PropertiesService.getScriptProperties().getProperty('RUMY_ACCESS_KEY');
    if (propKey && String(propKey).trim()) return String(propKey).trim();
  } catch {
    // ignore ScriptProperties lookup error
  }
  if (FALLBACK_ACCESS_KEY && FALLBACK_ACCESS_KEY !== '__RUMY_ACCESS_KEY__') {
    return String(FALLBACK_ACCESS_KEY).trim();
  }
  return '';
}

function isTokenAuthorized(provided) {
  const expected = getConfiguredAccessKey();
  if (!expected) return false;
  const a = String(provided || '');
  if (a.length !== expected.length) return false;
  let diff = 0;
  for (let i = 0; i < expected.length; i += 1) {
    diff |= a.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

function doGet() {
  return jsonResponse({
    ok: true,
    app: 'SakuRapi Google Sheets Connector',
    protected: true
  });
}

function checkRateLimit(cacheKeyPrefix, limitCount, windowSec) {
  try {
    const cache = CacheService.getScriptCache();
    const bucket = Math.floor(Date.now() / (windowSec * 1000));
    const key = cacheKeyPrefix + '_' + bucket;
    const cur = Number(cache.get(key) || 0) + 1;
    cache.put(key, String(cur), windowSec + 10);
    return { allowed: cur <= limitCount, remaining: Math.max(0, limitCount - cur) };
  } catch {
    return { allowed: true, remaining: limitCount };
  }
}

function doPost(e) {
  try {
    const rl = checkRateLimit('sr_rl_all', 60, 60);
    if (!rl.allowed) {
      return jsonResponse({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'Terlalu banyak permintaan ke Apps Script. Tunggu sebentar.'
      });
    }
    const raw = (e && e.postData && e.postData.contents) ? e.postData.contents : '{}';
    const payload = JSON.parse(raw);
    if (!isTokenAuthorized(payload.auth_token)) {
      return jsonResponse({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'Akses ditolak: Token Rahasia tidak cocok atau belum dipasang di Code.gs.'
      });
    }
    const action = payload.action || 'ping';
    const ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      ensureAllSheets(ss);
      return jsonResponse({
        ok: true,
        scriptVersion: 'v2.2',
        rateLimitRemaining: rl.remaining,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl(),
        timestamp: new Date().toISOString()
      });
    }

    const lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return jsonResponse({
        ok: false,
        code: 'BUSY',
        error: 'Spreadsheet sedang disinkronkan perangkat lain. Coba sebentar lagi.'
      });
    }

    try {
      if (action === 'full_sync') {
        ensureAllSheets(ss);
        const datasets = payload.datasets || {};
        const counts = {};
        Object.keys(SHEET_SCHEMAS).forEach((tabName) => {
          if (Array.isArray(datasets[tabName])) {
            writeTabRows(ss, tabName, datasets[tabName]);
            counts[tabName] = datasets[tabName].length;
          }
        });
        return jsonResponse({
          ok: true,
          action: 'full_sync',
          counts: counts,
          timestamp: new Date().toISOString()
        });
      }

      if (action === 'upsert') {
        const tabName = payload.entity;
        if (!SHEET_SCHEMAS[tabName]) {
          return jsonResponse({ ok: false, error: 'Tab tidak dikenal: ' + tabName });
        }
        const sheet = ensureSheet(ss, tabName);
        upsertRowById(sheet, payload.row || []);
        return jsonResponse({ ok: true, action: 'upsert', entity: tabName });
      }

      if (action === 'delete') {
        const tabName = payload.entity;
        if (!SHEET_SCHEMAS[tabName]) {
          return jsonResponse({ ok: false, error: 'Tab tidak dikenal: ' + tabName });
        }
        const sheet = ensureSheet(ss, tabName);
        deleteRowById(sheet, payload.id);
        return jsonResponse({ ok: true, action: 'delete', entity: tabName, id: payload.id });
      }

      if (action === 'pull') {
        ensureAllSheets(ss);
        const data = {};
        Object.keys(SHEET_SCHEMAS).forEach((tabName) => {
          data[tabName] = readTabRows(ss, tabName);
        });
        return jsonResponse({
          ok: true,
          action: 'pull',
          datasets: data,
          timestamp: new Date().toISOString()
        });
      }

      return jsonResponse({ ok: false, error: 'Aksi tidak dikenal: ' + action });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonResponse({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function ensureAllSheets(ss) {
  Object.keys(SHEET_SCHEMAS).forEach((tabName) => ensureSheet(ss, tabName));
}

function ensureSheet(ss, tabName) {
  const schema = SHEET_SCHEMAS[tabName];
  let sheet = ss.getSheetByName(tabName);
  if (!sheet) {
    sheet = ss.insertSheet(tabName);
  }
  const existingHeaders = sheet.getLastRow() >= 1
    ? sheet.getRange(1, 1, 1, schema.headers.length).getValues()[0]
    : [];

  const needsHeader = existingHeaders.join('|') !== schema.headers.join('|');
  if (needsHeader) {
    const headerRange = sheet.getRange(1, 1, 1, schema.headers.length);
    headerRange.setValues([schema.headers]);
    headerRange.setBackground('#3D634B');
    headerRange.setFontColor('#FFFFFF');
    headerRange.setFontWeight('bold');
    sheet.setFrozenRows(1);
  }
  return sheet;
}

function writeTabRows(ss, tabName, rows) {
  const schema = SHEET_SCHEMAS[tabName];
  const sheet = ensureSheet(ss, tabName);
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    sheet.getRange(2, 1, lastRow - 1, schema.headers.length).clearContent();
  }
  if (!rows || rows.length === 0) return;

  const width = schema.headers.length;
  const normalized = rows.map((r) => {
    const arr = Array.isArray(r) ? r.slice(0, width) : [];
    while (arr.length < width) arr.push('');
    return arr;
  });

  sheet.getRange(2, 1, normalized.length, width).setValues(normalized);
  schema.numericCols.forEach((colIdx) => {
    sheet.getRange(2, colIdx, normalized.length, 1).setNumberFormat('#,##0');
  });
  sheet.autoResizeColumns(1, width);
}

function upsertRowById(sheet, row) {
  if (!row || !row[0]) return;
  const id = String(row[0]);
  const lastRow = sheet.getLastRow();
  if (lastRow > 1) {
    const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
    for (let i = 0; i < ids.length; i++) {
      if (String(ids[i][0]) === id) {
        sheet.getRange(i + 2, 1, 1, row.length).setValues([row]);
        return;
      }
    }
  }
  sheet.appendRow(row);
}

function deleteRowById(sheet, id) {
  if (!id) return;
  const lastRow = sheet.getLastRow();
  if (lastRow <= 1) return;
  const ids = sheet.getRange(2, 1, lastRow - 1, 1).getValues();
  for (let i = ids.length - 1; i >= 0; i--) {
    if (String(ids[i][0]) === String(id)) {
      sheet.deleteRow(i + 2);
    }
  }
}

function readTabRows(ss, tabName) {
  const schema = SHEET_SCHEMAS[tabName];
  const sheet = ss.getSheetByName(tabName);
  if (!sheet || sheet.getLastRow() <= 1) return [];
  const rows = sheet.getRange(2, 1, sheet.getLastRow() - 1, schema.headers.length).getValues();
  return rows.filter((r) => String(r[0] || '').trim() !== '');
}

function jsonResponse(obj) {
  return ContentService
    .createTextOutput(JSON.stringify(obj))
    .setMimeType(ContentService.MimeType.JSON);
}
