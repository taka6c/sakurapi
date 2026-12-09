// Google Apps Script v2 untuk RUMY WALLET:
// 7 Tab Rapi & Berwarna (Ringkasan, Dompet, Transaksi, Tenggat_Tagihan, Anggaran, Target_Tabungan, Pengaturan_Alarm)
// + Warna Kode Per Kategori, Tipe, Status, & Prioritas + Grafik Pengeluaran Otomatis + Kompatibel Mundur Log_Alarm

export const RUMY_APPS_SCRIPT_V2 = `/**
 * RUMY WALLET - Google Sheets Cloud Sync Engine v2
 * 7 Tab Rapi & Berwarna:
 * 1. Ringkasan        (KPI Berumus Otomatis + Rekap Kategori + Grafik Donut)
 * 2. Dompet           (Warna Pemilik & Tipe + Format Rp)
 * 3. Transaksi        (Warna Kode Tipe & Warna Kode Per Kategori + Format Rp)
 * 4. Tenggat_Tagihan  (Warna Status Lunas / Belum Bayar / Terlambat)
 * 5. Anggaran         (Rumus Otomatis Terpakai & Sisa dari Transaksi)
 * 6. Target_Tabungan  (Progres % Otomatis + Warna Prioritas)
 * 7. Pengaturan_Alarm (Tabel Pengaturan Batas Harian, Alarm, & Profil)
 *
 * Cara Pasang / Update:
 * 1. Buka Google Spreadsheet -> Extensions -> Apps Script
 * 2. Hapus kode lama, tempel seluruh kode ini, lalu klik Save (Ctrl+S)
 * 3. Klik Deploy -> Manage deployments -> ikon pensil (Edit) -> Version: New version -> Deploy
 */

var TAB_CONFIG = {
  Dompet: {
    tabColor: '#2563EB',
    headerBg: '#1E3A8A',
    headers: ['ID', 'Nama Dompet', 'Penyedia', 'Tipe', 'Saldo (Rp)', 'Limit Kredit (Rp)', 'Tema Warna', 'Catatan & Pemilik', 'Urutan', 'Diperbarui'],
    currencyCols: [5, 6],
    textCols: [1, 10],
    dateCols: [],
    monthCols: []
  },
  Transaksi: {
    tabColor: '#4F46E5',
    headerBg: '#312E81',
    headers: ['ID', 'Tanggal', 'Waktu ISO', 'Tipe', 'Nominal (Rp)', 'Kategori', 'Dompet ID', 'Nama Dompet', 'Ke Dompet ID', 'Target ID', 'Catatan', 'Status Sync', 'Diperbarui'],
    currencyCols: [5],
    textCols: [1, 2, 3, 7, 9, 10, 13],
    dateCols: [2],
    monthCols: []
  },
  Tenggat_Tagihan: {
    tabColor: '#D97706',
    headerBg: '#78350F',
    headers: ['ID', 'Nama Tagihan / Cicilan', 'Nominal (Rp)', 'Jatuh Tempo', 'Kategori', 'Dompet ID', 'Pengulangan', 'Status', 'Terakhir Dibayar', 'Catatan', 'Diperbarui'],
    currencyCols: [3],
    textCols: [1, 4, 6, 9, 11],
    dateCols: [4, 9],
    monthCols: []
  },
  Anggaran: {
    tabColor: '#7C3AED',
    headerBg: '#4C1D95',
    headers: ['ID', 'Bulan (YYYY-MM)', 'Kategori', 'Batas Anggaran (Rp)', 'Diperbarui', 'Terpakai (Rp)', 'Sisa (Rp)'],
    currencyCols: [4, 6, 7],
    textCols: [1, 2, 5],
    dateCols: [],
    monthCols: [2]
  },
  Target_Tabungan: {
    tabColor: '#0D9488',
    headerBg: '#134E4A',
    headers: ['ID', 'Nama Target', 'Ikon', 'Warna', 'Target (Rp)', 'Terkumpul (Rp)', 'Tenggat', 'Prioritas', 'Status', 'Catatan', 'Diperbarui', 'Progres (%)'],
    currencyCols: [5, 6],
    textCols: [1, 7, 11],
    dateCols: [7],
    monthCols: []
  },
  Pengaturan_Alarm: {
    tabColor: '#475569',
    headerBg: '#1E293B',
    headers: ['Kunci', 'Nilai', 'Keterangan', 'Diperbarui'],
    currencyCols: [],
    textCols: [1, 2, 4],
    dateCols: [],
    monthCols: []
  },
  Log_Alarm: {
    tabColor: '#64748B',
    headerBg: '#334155',
    headers: ['ID', 'Tanggal Pemicu', 'Batas Harian (Rp)', 'Total Belanja Hari Itu (Rp)', 'Data / Transaksi', 'Status', 'Dicatat Pada'],
    currencyCols: [3, 4],
    textCols: [1, 2, 7],
    dateCols: [2],
    monthCols: []
  }
};

var CATEGORY_COLORS = {
  'Makan & Minum': { bg: '#FEF3C7', fg: '#92400E' },
  'Ngopi & Jajan': { bg: '#FFEDD5', fg: '#9A3412' },
  'Bensin & BBM': { bg: '#DBEAFE', fg: '#1E40AF' },
  'Rokok & Vape': { bg: '#F3E8FF', fg: '#6B21A8' },
  'Parkir & Tol': { bg: '#E0F2FE', fg: '#075985' },
  'Belanja Harian': { bg: '#DCFCE7', fg: '#166534' },
  'Cicilan & Leasing': { bg: '#FEE2E2', fg: '#991B1B' },
  'Tagihan & Utilitas': { bg: '#FCE7F3', fg: '#9D174D' },
  'Transportasi': { bg: '#E0E7FF', fg: '#3730A3' },
  'Hiburan': { bg: '#FAE8FF', fg: '#86198F' },
  'Kesehatan': { bg: '#CCFBF1', fg: '#115E59' },
  'Gaji & Bonus': { bg: '#D1FAE5', fg: '#065F46' },
  'Usaha & Freelance': { bg: '#DCFCE7', fg: '#14532D' },
  'Transfer Saldo': { bg: '#EFF6FF', fg: '#1D4ED8' },
  'Lainnya': { bg: '#F1F5F9', fg: '#334155' }
};

var TYPE_COLORS = {
  income: { bg: '#DCFCE7', fg: '#166534' },
  expense: { bg: '#FEE2E2', fg: '#991B1B' },
  transfer: { bg: '#DBEAFE', fg: '#1E40AF' },
  savings: { bg: '#CCFBF1', fg: '#115E59' }
};

var FALLBACK_ACCESS_KEY = '__RUMY_ACCESS_KEY__';

function getConfiguredAccessKey() {
  try {
    var propKey = PropertiesService.getScriptProperties().getProperty('RUMY_ACCESS_KEY');
    if (propKey && String(propKey).trim()) return String(propKey).trim();
  } catch (e) {
    // ignore ScriptProperties lookup failure
  }
  if (FALLBACK_ACCESS_KEY && FALLBACK_ACCESS_KEY !== '__RUMY_ACCESS_KEY__') {
    return String(FALLBACK_ACCESS_KEY).trim();
  }
  return '';
}

function isTokenAuthorized(provided) {
  var expected = getConfiguredAccessKey();
  if (!expected) return false;
  var a = String(provided || '');
  if (a.length !== expected.length) return false;
  var diff = 0;
  for (var i = 0; i < expected.length; i++) {
    diff |= a.charCodeAt(i) ^ expected.charCodeAt(i);
  }
  return diff === 0;
}

function doGet() {
  return jsonOut({ ok: true, service: 'RUMY WALLET Connector', scriptVersion: 'v2.3', protected: true });
}

function checkRateLimit(cacheKeyPrefix, limitCount, windowSec) {
  try {
    var cache = CacheService.getScriptCache();
    var bucket = Math.floor(Date.now() / (windowSec * 1000));
    var key = cacheKeyPrefix + '_' + bucket;
    var cur = Number(cache.get(key) || 0) + 1;
    cache.put(key, String(cur), windowSec + 10);
    return { allowed: cur <= limitCount, remaining: Math.max(0, limitCount - cur), count: cur };
  } catch (e) {
    return { allowed: true, remaining: limitCount, count: 0 };
  }
}

function getSyncRevision() {
  try {
    var cached = CacheService.getScriptCache().get('rumy_sync_rev');
    if (cached) return String(cached);
    var propRev = PropertiesService.getScriptProperties().getProperty('RUMY_SYNC_REVISION');
    if (propRev) {
      CacheService.getScriptCache().put('rumy_sync_rev', String(propRev), 21600);
      return String(propRev);
    }
  } catch (e) {
    // ignore cache/properties read error
  }
  return '';
}

function bumpSyncRevision() {
  var nextRev = String(Date.now()) + '-' + Utilities.getUuid().slice(0, 8);
  try {
    PropertiesService.getScriptProperties().setProperty('RUMY_SYNC_REVISION', nextRev);
    CacheService.getScriptCache().put('rumy_sync_rev', nextRev, 21600);
  } catch (e) {
    // ignore storage write failure
  }
  return nextRev;
}

function checkRevisionConflict(expectedRev, forceOverwrite) {
  if (forceOverwrite === true) return null;
  var curRev = getSyncRevision();
  if (!curRev) return null;
  var exp = String(expectedRev || '').trim();
  if (exp !== curRev) {
    return curRev;
  }
  return null;
}

function doPost(e) {
  try {
    var authCheckRl = checkRateLimit('rumy_rl_all', 60, 60);
    if (!authCheckRl.allowed) {
      return jsonOut({
        ok: false,
        code: 'RATE_LIMITED',
        error: 'Terlalu banyak permintaan ke Google Apps Script (maks 60/menit). Tunggu sebentar lalu coba lagi.'
      });
    }

    var failedAuthCount = 0;
    try {
      failedAuthCount = Number(CacheService.getScriptCache().get('rumy_rl_fail_5m_' + Math.floor(Date.now() / 300000)) || 0);
    } catch (errCache) {
      failedAuthCount = 0;
    }
    if (failedAuthCount >= 10) {
      return jsonOut({
        ok: false,
        code: 'AUTH_LOCKED',
        error: 'Terlalu banyak percobaan Token Rahasia yang salah. Tunggu 5 menit lalu coba lagi.'
      });
    }

    var payload = JSON.parse((e && e.postData && e.postData.contents) ? e.postData.contents : '{}');
    if (!isTokenAuthorized(payload.auth_token)) {
      checkRateLimit('rumy_rl_fail_5m', 100, 300);
      return jsonOut({
        ok: false,
        code: 'UNAUTHORIZED',
        error: 'Akses ditolak: Token Rahasia (auth_token) tidak cocok atau belum dipasang di Apps Script.'
      });
    }
    var action = payload.action || 'ping';
    var ss = SpreadsheetApp.getActiveSpreadsheet();

    if (action === 'ping') {
      return jsonOut({
        ok: true,
        version: 'v2',
        scriptVersion: 'v2.3',
        features: ['auth_token', 'rate_limit', 'lock_service', 'revision_cache', 'conflict_occ'],
        revision: getSyncRevision(),
        rateLimitRemaining: authCheckRl.remaining,
        spreadsheetName: ss.getName(),
        spreadsheetUrl: ss.getUrl()
      });
    }

    if (action === 'pull' && payload.skip_if_unchanged !== false) {
      var curRevQuick = getSyncRevision();
      if (payload.known_revision && curRevQuick && String(payload.known_revision) === String(curRevQuick)) {
        return jsonOut({
          ok: true,
          version: 'v2',
          scriptVersion: 'v2.3',
          unchanged: true,
          revision: curRevQuick
        });
      }
    }

    var lock = LockService.getScriptLock();
    if (!lock.tryLock(15000)) {
      return jsonOut({
        ok: false,
        code: 'BUSY',
        error: 'Spreadsheet sedang disinkronkan oleh perangkat lain. Silakan coba beberapa detik lagi.'
      });
    }

    try {
      if (action === 'full_sync') {
        var conflictRev = checkRevisionConflict(payload.expected_revision, payload.force_overwrite);
        if (conflictRev) {
          return jsonOut({
            ok: false,
            code: 'CONFLICT',
            revision: conflictRev,
            scriptVersion: 'v2.3',
            error: 'Terdapat pembaruan lebih baru di Google Spreadsheet dari perangkat lain.'
          });
        }
        var datasets = payload.datasets || {};
        var tabOrder = ['Dompet', 'Transaksi', 'Tenggat_Tagihan', 'Anggaran', 'Target_Tabungan', 'Pengaturan_Alarm', 'Log_Alarm'];
        for (var i = 0; i < tabOrder.length; i++) {
          var name = tabOrder[i];
          if (datasets.hasOwnProperty(name)) {
            writeFormattedTab(ss, name, datasets[name] || []);
          }
        }
        buildSummarySheet(ss);
        var nextRev = bumpSyncRevision();
        return jsonOut({
          ok: true,
          version: 'v2',
          scriptVersion: 'v2.3',
          revision: nextRev,
          syncedAt: new Date().toISOString()
        });
      }

      if (action === 'pull') {
        var out = {};
        var tz = ss.getSpreadsheetTimeZone() || 'Asia/Jakarta';
        var pullTabs = ['Transaksi', 'Dompet', 'Anggaran', 'Target_Tabungan', 'Tenggat_Tagihan', 'Pengaturan_Alarm', 'Log_Alarm'];
        for (var p = 0; p < pullTabs.length; p++) {
          var tName = pullTabs[p];
          var sh = ss.getSheetByName(tName);
          if (!sh || sh.getLastRow() <= 1) {
            out[tName] = [];
          } else {
            var cfg = TAB_CONFIG[tName];
            var colCount = cfg ? Math.min(sh.getLastColumn(), cfg.headers.length) : sh.getLastColumn();
            var rawVals = sh.getRange(2, 1, sh.getLastRow() - 1, colCount).getValues();
            var dateCols = cfg && cfg.dateCols ? cfg.dateCols : [];
            var monthCols = cfg && cfg.monthCols ? cfg.monthCols : [];
            for (var rIdx = 0; rIdx < rawVals.length; rIdx++) {
              for (var cIdx = 0; cIdx < colCount; cIdx++) {
                var cell = rawVals[rIdx][cIdx];
                if (Object.prototype.toString.call(cell) === '[object Date]' && !isNaN(cell.getTime())) {
                  var colOneBased = cIdx + 1;
                  if (monthCols.indexOf(colOneBased) !== -1) {
                    rawVals[rIdx][cIdx] = Utilities.formatDate(cell, tz, 'yyyy-MM');
                  } else if (dateCols.indexOf(colOneBased) !== -1) {
                    rawVals[rIdx][cIdx] = Utilities.formatDate(cell, tz, 'yyyy-MM-dd');
                  } else {
                    rawVals[rIdx][cIdx] = Utilities.formatDate(cell, tz, "yyyy-MM-dd'T'HH:mm:ssXXX");
                  }
                }
              }
            }
            out[tName] = rawVals;
          }
        }
        var curRev = getSyncRevision() || bumpSyncRevision();
        return jsonOut({
          ok: true,
          version: 'v2',
          scriptVersion: 'v2.3',
          unchanged: false,
          revision: curRev,
          datasets: out
        });
      }

      return jsonOut({ ok: false, error: 'Aksi tidak dikenal: ' + action });
    } finally {
      lock.releaseLock();
    }
  } catch (err) {
    return jsonOut({ ok: false, error: String(err && err.message ? err.message : err) });
  }
}

function getOrCreateSheet(ss, name, tabColor) {
  var sh = ss.getSheetByName(name);
  if (!sh) sh = ss.insertSheet(name);
  if (tabColor) sh.setTabColor(tabColor);
  return sh;
}

function writeFormattedTab(ss, name, rawRows) {
  var cfg = TAB_CONFIG[name];
  if (!cfg) return;
  var sh = getOrCreateSheet(ss, name, cfg.tabColor);
  sh.clearContents();
  sh.clearFormats();

  var headers = cfg.headers;
  var colCount = headers.length;
  var headerRange = sh.getRange(1, 1, 1, colCount);
  headerRange.setValues([headers])
    .setBackground(cfg.headerBg)
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setHorizontalAlignment('center')
    .setVerticalAlignment('middle');
  sh.setRowHeight(1, 30);
  sh.setFrozenRows(1);

  if (rawRows.length > 0) {
    var normalized = rawRows.map(function (r, idx) {
      var rowNum = idx + 2;
      var arr = [];
      for (var c = 0; c < colCount; c++) {
        arr.push(c < r.length ? r[c] : '');
      }
      if (name === 'Anggaran') {
        arr[5] = '=SUMIFS(Transaksi!E:E, Transaksi!D:D, "expense", Transaksi!F:F, C' + rowNum + ', Transaksi!B:B, ">="&B' + rowNum + '&"-01", Transaksi!B:B, "<="&B' + rowNum + '&"-31")';
        arr[6] = '=D' + rowNum + '-F' + rowNum;
      } else if (name === 'Target_Tabungan') {
        arr[11] = '=IF(E' + rowNum + '>0, F' + rowNum + '/E' + rowNum + ', 0)';
      }
      return arr;
    });

    var dataRange = sh.getRange(2, 1, normalized.length, colCount);
    // Force plain-text format BEFORE setValues so YYYY-MM-DD and YYYY-MM never auto-convert to UTC Date objects
    var textCols = cfg.textCols || [];
    for (var tc = 0; tc < textCols.length; tc++) {
      sh.getRange(2, textCols[tc], normalized.length, 1).setNumberFormat('@');
    }
    dataRange.setValues(normalized).setVerticalAlignment('middle');

    // Zebra striping + subtle borders
    var bgGrid = [];
    var fgGrid = [];
    for (var i = 0; i < normalized.length; i++) {
      var zebra = i % 2 === 0 ? '#FFFFFF' : '#F8FAFC';
      var bgRow = [];
      var fgRow = [];
      for (var c = 0; c < colCount; c++) {
        bgRow.push(zebra);
        fgRow.push('#0F172A');
      }

      if (name === 'Transaksi') {
        var txType = String(normalized[i][3] || '').toLowerCase();
        if (TYPE_COLORS[txType]) {
          bgRow[3] = TYPE_COLORS[txType].bg;
          fgRow[3] = TYPE_COLORS[txType].fg;
        }
        var cat = String(normalized[i][5] || '');
        if (CATEGORY_COLORS[cat]) {
          bgRow[5] = CATEGORY_COLORS[cat].bg;
          fgRow[5] = CATEGORY_COLORS[cat].fg;
        }
      } else if (name === 'Tenggat_Tagihan') {
        var st = String(normalized[i][7] || '').toLowerCase();
        if (st === 'paid') {
          bgRow[7] = '#DCFCE7'; fgRow[7] = '#166534';
        } else {
          bgRow[7] = '#FEF3C7'; fgRow[7] = '#92400E';
        }
      } else if (name === 'Target_Tabungan') {
        var prio = String(normalized[i][7] || '').toLowerCase();
        if (prio === 'tinggi') { bgRow[7] = '#FEE2E2'; fgRow[7] = '#991B1B'; }
        else if (prio === 'sedang') { bgRow[7] = '#FEF3C7'; fgRow[7] = '#92400E'; }
        else { bgRow[7] = '#DCFCE7'; fgRow[7] = '#166534'; }
      } else if (name === 'Dompet') {
        var noteStr = String(normalized[i][7] || '').toLowerCase();
        if (noteStr.indexOf('salsa') !== -1) { bgRow[1] = '#F3E8FF'; fgRow[1] = '#6B21A8'; }
        else if (noteStr.indexOf('taka') !== -1) { bgRow[1] = '#DBEAFE'; fgRow[1] = '#1E40AF'; }
      }

      bgGrid.push(bgRow);
      fgGrid.push(fgRow);
    }

    dataRange.setBackgrounds(bgGrid).setFontColors(fgGrid);
    dataRange.setBorder(true, true, true, true, true, true, '#E2E8F0', SpreadsheetApp.BorderStyle.SOLID);

    for (var k = 0; k < cfg.currencyCols.length; k++) {
      sh.getRange(2, cfg.currencyCols[k], normalized.length, 1).setNumberFormat('"Rp "#,##0');
    }
    if (name === 'Target_Tabungan') {
      sh.getRange(2, 12, normalized.length, 1).setNumberFormat('0.0%');
    }
  }

  for (var col = 1; col <= colCount; col++) {
    sh.autoResizeColumn(col);
  }
}

function buildSummarySheet(ss) {
  var sh = getOrCreateSheet(ss, 'Ringkasan', '#10B981');
  ss.setActiveSheet(sh);
  ss.moveActiveSheet(1);
  sh.clearContents();
  sh.clearFormats();

  // Remove old charts before rebuilding
  var charts = sh.getCharts();
  for (var c = 0; c < charts.length; c++) {
    sh.removeChart(charts[c]);
  }

  sh.getRange('A1:D1').merge()
    .setValue('RUMY WALLET - RINGKASAN KEUANGAN OTOMATIS')
    .setBackground('#064E3B')
    .setFontColor('#FFFFFF')
    .setFontWeight('bold')
    .setFontSize(13)
    .setVerticalAlignment('middle');
  sh.setRowHeight(1, 36);

  var kpiRows = [
    ['Indikator Utama', 'Nilai (Rp)', 'Sumber Rumus'],
    ['Total Saldo Semua Dompet', '=SUM(Dompet!E2:E)', 'Tab Dompet'],
    ['Total Pemasukan Tercatat', '=SUMIF(Transaksi!D2:D, "income", Transaksi!E2:E)', 'Tab Transaksi'],
    ['Total Pengeluaran Tercatat', '=SUMIF(Transaksi!D2:D, "expense", Transaksi!E2:E)', 'Tab Transaksi'],
    ['Selisih Arus Kas (Masuk - Keluar)', '=B4-B5', 'Otomatis'],
    ['Total Tagihan Belum Lunas', '=SUMIF(Tenggat_Tagihan!H2:H, "unpaid", Tenggat_Tagihan!C2:C)', 'Tab Tenggat_Tagihan'],
    ['Total Target Tabungan Terkumpul', '=SUM(Target_Tabungan!F2:F)', 'Tab Target_Tabungan']
  ];

  sh.getRange(3, 1, kpiRows.length, 3).setValues(kpiRows);
  sh.getRange('A3:C3').setBackground('#1E293B').setFontColor('#FFFFFF').setFontWeight('bold');
  sh.getRange('B4:B9').setNumberFormat('"Rp "#,##0').setFontWeight('bold');
  sh.getRange('A4:C9').setBorder(true, true, true, true, true, true, '#CBD5E1', SpreadsheetApp.BorderStyle.SOLID);

  // Rekap Pengeluaran per Kategori
  var cats = [
    'Makan & Minum', 'Ngopi & Jajan', 'Bensin & BBM', 'Rokok & Vape',
    'Belanja Harian', 'Cicilan & Leasing', 'Tagihan & Utilitas',
    'Parkir & Tol', 'Transportasi', 'Hiburan', 'Kesehatan', 'Lainnya'
  ];
  var catTable = [['Kategori Pengeluaran', 'Total (Rp)', 'Jumlah Transaksi']];
  for (var i = 0; i < cats.length; i++) {
    var catName = cats[i];
    var rIdx = 12 + i;
    catTable.push([
      catName,
      '=SUMIFS(Transaksi!E:E, Transaksi!D:D, "expense", Transaksi!F:F, A' + rIdx + ')',
      '=COUNTIFS(Transaksi!D:D, "expense", Transaksi!F:F, A' + rIdx + ')'
    ]);
  }

  sh.getRange(11, 1, catTable.length, 3).setValues(catTable);
  sh.getRange('A11:C11').setBackground('#312E81').setFontColor('#FFFFFF').setFontWeight('bold');
  sh.getRange(12, 2, cats.length, 1).setNumberFormat('"Rp "#,##0');
  sh.getRange(12, 1, cats.length, 3).setBorder(true, true, true, true, true, true, '#E2E8F0', SpreadsheetApp.BorderStyle.SOLID);

  for (var j = 0; j < cats.length; j++) {
    var cStyle = CATEGORY_COLORS[cats[j]];
    if (cStyle) {
      sh.getRange(12 + j, 1).setBackground(cStyle.bg).setFontColor(cStyle.fg).setFontWeight('bold');
    }
  }

  var chart = sh.newChart()
    .setChartType(Charts.ChartType.PIE)
    .addRange(sh.getRange(11, 1, cats.length + 1, 2))
    .setPosition(3, 5, 0, 0)
    .setOption('title', 'Porsi Pengeluaran per Kategori')
    .setOption('pieHole', 0.45)
    .setOption('width', 460)
    .setOption('height', 320)
    .build();
  sh.insertChart(chart);

  sh.autoResizeColumn(1);
  sh.autoResizeColumn(2);
  sh.autoResizeColumn(3);
}

function jsonOut(obj) {
  return ContentService.createTextOutput(JSON.stringify(obj)).setMimeType(ContentService.MimeType.JSON);
}
`;

export function buildAppsScriptWithToken(token = '') {
  const clean = String(token || '').replace(/['"\\]/g, '').trim();
  if (!clean) return RUMY_APPS_SCRIPT_V2;
  return RUMY_APPS_SCRIPT_V2.replace(
    "var FALLBACK_ACCESS_KEY = '__RUMY_ACCESS_KEY__';",
    `var FALLBACK_ACCESS_KEY = '${clean}';`
  );
}
