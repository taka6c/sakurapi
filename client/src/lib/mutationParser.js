import {
  detectOwnerByPhoneInText,
  getExpenseCategories,
  getIncomeCategories,
  getTodayDate
} from './formatters.js';

const MONTH_MAP = {
  jan: '01', januari: '01', january: '01',
  feb: '02', februari: '02', february: '02',
  mar: '03', maret: '03', march: '03',
  apr: '04', april: '04',
  mei: '05', may: '05',
  jun: '06', juni: '06', june: '06',
  jul: '07', juli: '07', july: '07',
  agu: '08', agustus: '08', aug: '08', august: '08',
  sep: '09', sept: '09', september: '09',
  okt: '10', oktober: '10', oct: '10', october: '10',
  nov: '11', november: '11', nop: '11',
  des: '12', desember: '12', dec: '12', december: '12'
};

export const BCA_SEP_2026_STATEMENT_TEXT = `PERIODE : SEPTEMBER 2026
01/09 TRANSAKSI DEBIT 00000.00CREATIVE M 50,000.00 DB 1,256,279.91
01/09 TRANSAKSI DEBIT 00000.00KREZZWAFA 10,000.00 DB
01/09 TRANSAKSI DEBIT 00000.00Nasi Goren 15,000.00 DB
01/09 TRANSAKSI DEBIT 00000.00WARKOP PET 6,000.00 DB
01/09 TARIKAN ATM 01/09 90895378113246 50,000.00 DB
01/09 TRANSAKSI DEBIT 00000.00GULTIK REM 42,000.00 DB
01/09 TRANSAKSI DEBIT 00000.00SECOND CUP 28,000.00 DB
01/09 TRANSAKSI DEBIT 00000.00SECOND CUP 33,000.00 DB
01/09 BIAYA ADM 0998 10,000.00 DB
01/09 TRANSAKSI DEBIT 00000.00MR.D.I.Y B 13,000.00 DB
01/09 TRANSAKSI DEBIT 00000.00DAKOCI KOR 20,000.00 DB
01/09 TRANSAKSI DEBIT 00000.00Dimsum 072 20,000.00 DB
01/09 TRSF E-BANKING DB 15000.00 SALSABILA DWI ANGG 15,000.00 DB 994,279.91
01/09 TRSF E-BANKING DB 39010/DANA 20,000.00 DB 974,279.91
02/09 TRANSAKSI DEBIT 00000.00WARTEG CAH 13,000.00 DB
02/09 TRANSAKSI DEBIT 00000.00Carnival S 16,000.00 DB
02/09 TRANSAKSI DEBIT 00000.00PARKIR P3 5,000.00 DB
02/09 TRANSAKSI DEBIT 00000.00FISHSOCKS 15,000.00 DB
02/09 TARIKAN ATM 02/09 90895378113246 100,000.00 DB
02/09 TRANSAKSI DEBIT 00000.00Shopee Ind 23,298.00 DB 801,981.91
03/09 TRSF E-BANKING CR 4710000.00 Agustus DUTA RAYA MAKMUR C 4,710,000.00
03/09 TRANSAKSI DEBIT 00000.00Cafe Qita 28,500.00 DB
03/09 TRSF E-BANKING CR 1000000.00 IDWAR MISPAR 1,000,000.00
03/09 TRSF E-BANKING DB 1800000.00 Kontrakan Kebonsari 11D MUWAFIL AZIS 1,800,000.00 DB 4,683,481.91
03/09 TARIKAN ATM 03/09 5379413156537240 100,000.00 DB 4,583,481.91
03/09 TRANSAKSI DEBIT 00000.00WARKOP MIE 67,100.00 DB
03/09 TRANSAKSI DEBIT 00000.00Three Vi T 33,500.00 DB
03/09 TRANSAKSI DEBIT 00000.00YULISTIA, 21,000.00 DB
03/09 TRANSAKSI DEBIT 00000.00ALFAMART R 32,000.00 DB 4,429,881.91
04/09 TRSF E-BANKING DB 70001/GOPAY TOPUP 26,000.00 DB
04/09 TRSF E-BANKING CR 10981.00 DUTA RAYA MAKMUR C 10,981.00
04/09 BIAYA KARTU ATM BIAYA KARTU ATM 0429 25,000.00 DB
04/09 TRANSAKSI DEBIT 00000.00RMU RESTO 11,000.00 DB
04/09 TRANSAKSI DEBIT 00000.00RMU RESTO 14,000.00 DB
04/09 TRSF E-BANKING DB 70001/GOPAY TOPUP 51,000.00 DB
04/09 TRANSAKSI DEBIT 00000.00LAWSON BAN 18,000.00 DB 4,295,862.91
04/09 TRSF E-BANKING DB 50000.00 SALSABILA DWI ANGG 50,000.00 DB 4,245,862.91
04/09 TRANSAKSI DEBIT 00000.00ROTI'O BOT 40,000.00 DB
04/09 TRSF E-BANKING DB 79001/BAYAR2.COM 1,000,000.00 DB 3,205,862.91
05/09 TRSF E-BANKING DB 71225/BFI FINANCE 1,538,500.00 DB
05/09 TRSF E-BANKING DB 70001/GOPAY TOPUP 51,000.00 DB
05/09 TRANSAKSI DEBIT 00000.00WARKOP TAM 93,000.00 DB 1,523,362.91
06/09 TRANSAKSI DEBIT 00000.00PUKIS KANG 15,000.00 DB
06/09 TRANSAKSI DEBIT 00000.00MADURA SEM 27,500.00 DB
06/09 TRANSAKSI DEBIT 00000.00IKKUDO KOK 364,900.00 DB
06/09 TRSF E-BANKING DB 70001/GOPAY TOPUP 51,000.00 DB 1,064,962.91
06/09 TRANSAKSI DEBIT 00000.00JURNAL RIS 72,765.00 DB 992,197.91
07/09 TRANSAKSI DEBIT 00000.00Fore Coffe 23,000.00 DB
07/09 BI-FAST CR BIF TRANSFER DR NAZHIFA DENIA AFRI 104,000.00
07/09 TRSF E-BANKING CR 89000.00 SANTIKA DEVANI ZAB 89,000.00
07/09 TRSF E-BANKING CR 79000.00 DZAKY FAWWAZ RIZQU 79,000.00
07/09 TRANSAKSI DEBIT 00000.00MADURA SEM 27,500.00 DB 1,213,697.91
08/09 TRSF E-BANKING DB 39712/KREDIVO 274,000.00 DB
08/09 TRANSAKSI DEBIT 00000.00ESB RESTAU 32,800.00 DB
08/09 TRSF E-BANKING CR 20000.00 Youtube premium RISKI RAMADHAN NAD 20,000.00
08/09 TRSF E-BANKING DB 20000.00 SALSABILA DWI ANGG 20,000.00 DB
08/09 TRSF E-BANKING DB 20239/TIKET KERETA 310,000.00 DB 596,897.91
08/09 TRANSAKSI DEBIT 00000.00FAUZAN MAR 18,328.00 DB 578,569.91
08/09 TRANSAKSI DEBIT 00000.00SOTO KUNIN 88,000.00 DB 490,569.91
09/09 TRANSAKSI DEBIT 00000.00Nasi Keman 20,000.00 DB
09/09 TRSF E-BANKING DB 70001/GOPAY TOPUP 50,000.00 DB 420,569.91
10/09 SWITCHING DB TRF QR KE 002 MUSAFFAK /SURABAYA KO 67,000.00 DB
10/09 SWITCHING DB FEE TRF QR KE 002 MUSAFFAK /SURABAYA KO 2,000.00 DB
10/09 TARIKAN ATM 10/09 5379413156537240 50,000.00 DB
10/09 TARIKAN ATM 10/09 5379413156537240 100,000.00 DB 201,569.91
11/09 TRANSAKSI DEBIT 00000.00Dimsum Loc 20,000.00 DB 181,569.91
12/09 TRANSAKSI DEBIT 00000.00SPBU 54.60 15,000.00 DB
12/09 TARIKAN ATM 12/09 5379413156537240 50,000.00 DB 116,569.91
14/09 TRANSAKSI DEBIT 00000.00kedai bism 5,000.00 DB
14/09 TARIKAN ATM 14/09 5379413156537240 50,000.00 DB 61,569.91
14/09 TRSF E-BANKING DB 50000.00 SALSABILA DWI ANGG 50,000.00 DB 11,569.91
15/09 TRSF E-BANKING CR 4000.00 SALSABILA DWI ANGG 4,000.00
15/09 TRANSAKSI DEBIT 00000.00WARKOP PET 5,000.00 DB 10,569.91
17/09 TRSF E-BANKING CR 220400.00 GUSTI DRAJAD 220,400.00
17/09 TRANSAKSI DEBIT 00000.00WARTEG CAH 14,000.00 DB
17/09 TRSF E-BANKING DB 100000.00 SALSABILA DWI ANGG 100,000.00 DB
17/09 TARIKAN ATM 17/09 5379413156537240 50,000.00 DB
17/09 TRANSAKSI DEBIT 00000.00PT Tokoped 16,200.00 DB
17/09 DB INTERCHANGE GOOGLE *GPAY TEMP 10,000.00 DB
17/09 KR INTERCHANGE GOOGLE *GPAY TEMP 10,000.00
17/09 DB INTERCHANGE GOOGLE *GPAY TEMP 10,000.00 DB
17/09 KR INTERCHANGE GOOGLE *GPAY TEMP 10,000.00 50,769.91
18/09 TRSF E-BANKING DB 22000.00 SALSABILA DWI ANGG 22,000.00 DB 28,769.91
20/09 TRSF E-BANKING CR 575000.00 IDWAR MISPAR 575,000.00 603,769.91
20/09 TRSF E-BANKING DB 573000.00 SALSABILA DWI ANGG 573,000.00 DB 30,769.91
20/09 TRANSAKSI DEBIT 00000.00SPBU 51.60 10,000.00 DB
20/09 TRSF E-BANKING CR 1000.00 SALSABILA DWI ANGG 1,000.00
20/09 TRANSAKSI DEBIT 00000.00kedai bism 11,000.00 DB 10,769.91
22/09 TRSF E-BANKING CR 10000.00 SALSABILA DWI ANGG 10,000.00
22/09 TRANSAKSI DEBIT 00000.00SPBU 54.60 10,000.00 DB 10,769.91
24/09 TRSF E-BANKING CR 100000.00 SALSABILA DWI ANGG 100,000.00
24/09 BI-FAST CR BIF TRANSFER DR NENI ANGGRAINI 101,000.00
24/09 TRANSAKSI DEBIT 00000.00PT INDOSAT 15,000.00 DB
24/09 TARIKAN ATM 24/09 5379413156537240 100,000.00 DB
24/09 TRSF E-BANKING DB 85000.00 SALSABILA DWI ANGG 85,000.00 DB 11,769.91
26/09 TRSF E-BANKING CR 100000.00 SALSABILA DWI ANGG 100,000.00
26/09 TRANSAKSI DEBIT 00000.00cut of hop 60,000.00 DB 51,769.91
26/09 TRANSAKSI DEBIT 00000.00IDM INDOMA 25,300.00 DB 26,469.91
26/09 TRANSAKSI DEBIT 00000.00SBY TP1 ET 12,000.00 DB
26/09 TRSF E-BANKING CR 100000.00 DZAKY FAWWAZ RIZQU 100,000.00
26/09 TRSF E-BANKING DB 50000.00 SALSABILA DWI ANGG 50,000.00 DB 64,469.91
27/09 TRANSAKSI DEBIT 00000.00MIE RAMEN 8,000.00 DB 56,469.91
28/09 TRSF E-BANKING DB 80777/TOKOPEDIA 18,000.00 DB
28/09 TRSF E-BANKING DB 70001/GOPAY TOPUP 25,000.00 DB 13,469.91
29/09 TRSF E-BANKING CR 90092.00 UVTCZX - SINAR DIGITAL TERD 90,092.00
29/09 TRSF E-BANKING DB 93000.00 SALSABILA DWI ANGG 93,000.00 DB 10,561.91
30/09 TRSF E-BANKING CR 200000.00 RR ANDIN GIRI 200,000.00
30/09 TRANSAKSI DEBIT 00000.00Ampera Pad 80,000.00 DB 130,561.91
30/09 TRANSAKSI DEBIT 00000.00PT INDOSAT 16,000.00 DB 114,561.91
30/09 TARIKAN ATM 30/09 5379413156537240 50,000.00 DB
30/09 TRANSAKSI DEBIT 00000.00PT Tokoped 13,000.00 DB
30/09 TRANSAKSI DEBIT 00000.00PARKIR BAP 3,000.00 DB
30/09 TRSF E-BANKING DB 38000.00 SALSABILA DWI ANGG 38,000.00 DB 10,561.91`;

export function detectPeriodMonthFromText(rawText = '', fileName = '') {
  const m = String(rawText).match(/PERIODE\s*:\s*([A-Za-z]+)\s+(20\d{2})/i);
  if (m) {
    const monthKey = m[1].toLowerCase();
    const mm = MONTH_MAP[monthKey] || MONTH_MAP[monthKey.slice(0, 3)];
    if (mm) return `${m[2]}-${mm}`;
  }

  // Fallback 1: YYYY-MM or MM-YYYY / MM_YYYY in filename or header
  const combined = `${fileName} ${String(rawText).slice(0, 500)}`;
  const ymMatch = combined.match(/\b(20\d{2})[-_/](0[1-9]|1[0-2])\b/);
  if (ymMatch) return `${ymMatch[1]}-${ymMatch[2]}`;

  const myMatch = combined.match(/\b(0[1-9]|1[0-2])[-_/](20\d{2})\b/);
  if (myMatch) return `${myMatch[2]}-${myMatch[1]}`;

  // Fallback 2: Indonesian/English month name + year anywhere in header or filename
  const wordYearMatch = combined.match(/\b(Jan(?:uari|uary)?|Feb(?:ruari|ruary)?|Mar(?:et|ch)?|Apr(?:il)?|Mei|May|Jun(?:i|e)?|Jul(?:i|y)?|Agu(?:stus)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Okt(?:ober)?|Oct(?:ober)?|Nov(?:ember)?|Nop|Des(?:ember)?|Dec(?:ember)?)[_\s-]*(20\d{2})\b/i);
  if (wordYearMatch) {
    const mk = wordYearMatch[1].toLowerCase();
    const mm = MONTH_MAP[mk] || MONTH_MAP[mk.slice(0, 3)];
    if (mm) return `${wordYearMatch[2]}-${mm}`;
  }

  return null;
}


export function guessCategoryFromDescription(desc = '', type = 'expense', settings = {}) {
  const upper = String(desc || '').toUpperCase();
  const customExp = Array.isArray(settings?.custom_expense_categories) ? settings.custom_expense_categories : [];
  const customInc = Array.isArray(settings?.custom_income_categories) ? settings.custom_income_categories : [];

  if (type === 'transfer') return 'Transfer Saldo';

  if (type === 'income') {
    for (const c of customInc) {
      if (upper.includes(c.toUpperCase())) return c;
    }
    if (/(GAJI|PAYROLL|SALARY|THR|INSENTIF|BONUS|DUTA RAYA MAKMUR|PT |CV |SINAR DIGITAL)/.test(upper)) return 'Gaji & Bonus';
    if (/(BUNGA|INTEREST|DIVIDEN|BAGI HASIL|CASHBACK)/.test(upper)) return 'Bunga & Dividen';
    if (/(FREELANCE|PROYEK|INVOICE|USAHA|DAGANG|PENJUALAN)/.test(upper)) return 'Usaha & Freelance';
    if (/(REFUND|HADIAH|KIRIMAN|INTERCHANGE)/.test(upper)) return 'Hadiah & Refund';
    return 'Pemasukan Lainnya';
  }

  for (const c of customExp) {
    if (upper.includes(c.toUpperCase())) return c;
  }

  if (/(BFI FINANCE|FIF|ADIRA|BAF|WOM|OTO|ACC|FINANCE|LEASING|CICILAN|ANGSURAN|KPR|KREDIT|PAYLATER|SPAYLATER|GOPAYLATER|KREDIVO|AKULAKU|HOME CREDIT)/.test(upper)) {
    return 'Cicilan & Leasing';
  }
  if (/(ROKOK|SAMPOERNA|GUDANG GARAM|DJARUM|SURYA|MARLBORO|ESSE|DUNHILL|LA BOLD|CAMEL|MAGNUM|JUUL|VAPE|LIQUID|POD|RELX|FOOM)/.test(upper)) {
    return 'Rokok & Vape';
  }
  if (/(BENSIN|PERTAMINA|PERTALITE|PERTAMAX|SOLAR|DEXLITE|SPBU|SHELL|BP AKR|VIVO|BBM|ISI BBM)/.test(upper)) {
    return 'Bensin & BBM';
  }
  if (/(NGOPI|KOPI|COFFEE|CAFE|FORE COFFE|KENANGAN|JANJI JIWA|STARBUCKS|TOMORO|POINT COFFEE|TUKU|SECOND CUP|WARKOP|ES TEH|BOBA|MIXUE|JAJAN|SNACK|PUKIS|ROTI'O|ROTI O|DIMSUM|DAKOCI|KREZZWAFA)/.test(upper)) {
    return 'Ngopi & Jajan';
  }
  if (/(PARKIR|TOL|ETOLL|E-TOLL|FLAZZ|EMONEY|BRIZZI|JASA MARGA)/.test(upper)) {
    return 'Parkir & Tol';
  }
  if (/(PULSA|KUOTA|PAKET DATA|TELKOMSEL|INDOSAT|XL AXIATA|AXIS|TRI|SMARTFREN|BY\.U|IM3)/.test(upper)) {
    return 'Pulsa & Kuota';
  }
  if (/(KONTRAKAN|SEWA|KOS|KOST|APARTEMEN|IPL|HUNIAN)/.test(upper)) {
    return 'Rumah & Sewa';
  }
  if (/(PLN|LISTRIK|TOKEN|PDAM|AIR|INDIHOME|BIZNET|FIRST MEDIA|MYREPUBLIC|TELKOM|BPJS|ASURANSI|PAJAK|BIAYA ADM|BIAYA KARTU|BAYAR2\.COM|FEE TRF)/.test(upper)) {
    return 'Tagihan & Listrik';
  }
  if (/(GOFOOD|GRABFOOD|SHOPEEFOOD|RESTO|RESTORAN|WARUNG|WARTEG|PADANG|AMPERA|MCD|KFC|HOKBEN|BAKMI|MIE |RAMEN|SOTO|GULTIK|NASI|MADURA SEM|IKKUDO|KEDAI|MAKAN|MINUM|KULINER)/.test(upper)) {
    return 'Makan & Minum';
  }
  if (/(GOJEK|GORIDE|GOCAR|GRAB|MAXIM|BLUEBIRD|KAI|KERETA|TIKET KERETA|MRT|LRT|TRANSJAKARTA|TRAVELOKA)/.test(upper)) {
    return 'Transportasi';
  }
  if (/(INDOMARET|IDM INDOMA|ALFAMART|ALFAMIDI|SUPERINDO|HYPERMART|TRANSMART|TOKOPEDIA|TOKOPED|SHOPEE|LAZADA|TIKTOK|BLIBLI|MR\.D\.I\.Y|ACE HARDWARE|IKEA|MINISO|UNICLO|CARNIVAL|FISHSOCKS|LAWSON|BELANJA|MARKET|MALL)/.test(upper)) {
    return 'Belanja Harian';
  }
  if (/(APOTEK|KIMIA FARMA|K24|GUARDIAN|WATSONS|RS |RUMAH SAKIT|KLINIK|DOKTER|HALODOC|OBAT|LAB|GIGI)/.test(upper)) {
    return 'Kesehatan';
  }
  if (/(NETFLIX|SPOTIFY|YOUTUBE|DISNEY|APPLE|GOOGLE PLAY|GPAY|BIOSKOP|XXI|CGV|STEAM|GAME|KONSER|HIBURAN)/.test(upper)) {
    return 'Hiburan';
  }
  if (/(SPP|KULIAH|SEKOLAH|KURSUS|BUKU|GRAMEDIA|UDEMY|COURSERA)/.test(upper)) {
    return 'Pendidikan';
  }

  return getExpenseCategories(settings).includes('Lainnya') ? 'Lainnya' : (getExpenseCategories(settings)[0] || 'Lainnya');
}

export function parseIndonesianAmount(rawStr) {
  if (!rawStr) return 0;
  let s = String(rawStr).trim();
  s = s.replace(/Rp\.?\s*/gi, '').replace(/\b(IDR|DB|CR|DR|DEBIT|KREDIT|D|K)\b/gi, '').trim();
  s = s.replace(/[()]/g, '');

  // If ends with .00 or ,00 or .91 (2 decimal digits after separator), strip the cents
  const decMatch = s.match(/^([\d.,]+)[.,](\d{2})$/);
  if (decMatch && s.length > 4) {
    const intPart = decMatch[1].replace(/[^\d]/g, '');
    const centsPart = Number(decMatch[2]) || 0;
    const val = Number(intPart) + (centsPart > 0 ? centsPart / 100 : 0);
    return Number.isFinite(val) ? Math.round(val) : 0;
  }

  const digits = s.replace(/[^\d]/g, '');
  if (!digits) return 0;
  const val = Number(digits);
  return Number.isFinite(val) ? val : 0;
}

export function extractDateFromLine(line, fallbackMonth = '') {
  const defaultYear = fallbackMonth && /^\d{4}-\d{2}$/.test(fallbackMonth)
    ? fallbackMonth.slice(0, 4)
    : getTodayDate().slice(0, 4);
  const defaultMonth = fallbackMonth && /^\d{4}-\d{2}$/.test(fallbackMonth)
    ? fallbackMonth.slice(5, 7)
    : getTodayDate().slice(5, 7);

  const isoMatch = line.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])[-/](0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return { date: `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`, matchedText: isoMatch[0] };
  }

  const dmyMatch = line.match(/\b(0?[1-9]|[12]\d|3[01])[-/.](0?[1-9]|1[0-2])[-/.](20\d{2}|\d{2})\b/);
  if (dmyMatch) {
    const d = String(dmyMatch[1]).padStart(2, '0');
    const m = String(dmyMatch[2]).padStart(2, '0');
    const y = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    return { date: `${y}-${m}-${d}`, matchedText: dmyMatch[0] };
  }

  const wordMonthRegex = /\b(0?[1-9]|[12]\d|3[01])\s+(Jan(?:uari|uary)?|Feb(?:ruari|ruary)?|Mar(?:et|ch)?|Apr(?:il)?|Mei|May|Jun(?:i|e)?|Jul(?:i|y)?|Agu(?:stus)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Okt(?:ober)?|Oct(?:ober)?|Nov(?:ember)?|Nop|Des(?:ember)?|Dec(?:ember)?)(?:\s+(20\d{2}|\d{2}))?\b/i;
  const wmMatch = line.match(wordMonthRegex);
  if (wmMatch) {
    const d = String(wmMatch[1]).padStart(2, '0');
    const mKey = wmMatch[2].toLowerCase();
    const m = MONTH_MAP[mKey] || MONTH_MAP[mKey.slice(0, 3)] || defaultMonth;
    const y = wmMatch[3] ? (wmMatch[3].length === 2 ? `20${wmMatch[3]}` : wmMatch[3]) : defaultYear;
    return { date: `${y}-${m}-${d}`, matchedText: wmMatch[0] };
  }

  const shortMatch = line.match(/(?:^|\s)(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])(?:\s|$)/);
  if (shortMatch) {
    const d = shortMatch[1];
    const m = shortMatch[2];
    return { date: `${defaultYear}-${m}-${d}`, matchedText: shortMatch[0].trim() };
  }

  return null;
}

// Clean up BCA/bank statement multi-line description into a concise human-readable note
function cleanStatementDescription(rawDesc) {
  let s = String(rawDesc || '')
    // Replace 00000.00MERCHANT prefix from BCA QRIS lines
    .replace(/\b0{4,}\.00/g, ' ')
    // Remove unformatted raw amount echoes like 4710000.00 or 1800000.00 or 15000.00 inside BCA KETERANGAN
    .replace(/\b\d{4,10}\.00\b/g, ' ')
    // Remove BCA switching codes like 0109/FTSCY/WS95271 or 0309/FTFVA/WS95051
    .replace(/\b\d{4}\/[A-Z]{4,6}\/[A-Z0-9]+\b/g, ' ')
    // Remove long card/VA digit strings (10+ digits) and optional /Y suffix
    .replace(/\b\d{10,18}(?:\/[A-Z])?\b/gi, ' ')
    // Remove redundant TGL: DD/MM and TANGGAL :DD/MM
    .replace(/TANGGAL\s*:\s*\d{2}\/\d{2}/gi, ' ')
    .replace(/TGL\s*:\s*\d{2}\/\d{2}/gi, ' ')
    // Remove standalone DD/MM dates inside KETERANGAN
    .replace(/\b(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\b/g, ' ')
    // Remove QR code terminal prefixes like QR 014, QR 008, QRC014, QR 915
    .replace(/\bQRC?\s*\d{3}\b/gi, ' ')
    // Remove standalone 3-to-4 digit bank/CBG codes like 0998, 0429, 542, 002 at start
    .replace(/\b0\d{2,3}\b/g, ' ')
    // Remove virtual account company code prefix like 70001/ or 71225/ or 39712/ or 20239/ or 80777/ or 39010/
    .replace(/\b\d{5}\//g, '')
    // Collapse boilerplate header labels when a better merchant description exists
    .replace(/\b(TRANSAKSI DEBIT|TRSF E-BANKING DB|TRSF E-BANKING CR|BI-FAST CR|BI-FAST DB|BIF TRANSFER DR)\b/gi, ' ')
    // Fix OCR split word "Kebonsar i" -> "Kebonsari"
    .replace(/Kebonsar\s+i\b/gi, 'Kebonsari')
    .replace(/[-•]+/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();

  if (!s) return 'Mutasi Rekening';
  return s.slice(0, 140);
}

// Specialized Multi-Line Block Parser for BCA & Indonesian Bank e-Statements (PDF & OCR)
function parseBankStatementBlocks(lines, { effectiveMonth, sourceAccountId, accounts = [], settings }) {
  const defaultYear = effectiveMonth.slice(0, 4);

  // Header regex for a new BCA/Bank statement transaction row:
  // Starts with DD/MM followed by a known transaction header keyword
  const txStartRegex = /^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\s+(TRANSAKSI DEBIT|TRSF E-BANKING\s+(?:DB|CR)|TARIKAN ATM|BIAYA ADM|BIAYA KARTU ATM|BI-FAST\s+(?:CR|DB)|SWITCHING\s+(?:DB|CR)|DB INTERCHANGE|KR INTERCHANGE|SETORAN|PEMBAYARAN|TRANSFER|QRIS|AUTODEBET|BUNGA|PAJAK)\b/i;

  const blocks = [];
  let currentBlock = null;

  for (const rawLine of lines) {
    const line = rawLine.trim();
    if (!line) continue;

    // Skip page headers, footers, notes, and summary totals
    if (
      /^(REKENING TAHAPAN|KCP\s|NO\.\s*REKENING|HALAMAN\s*:|PERIODE\s*:|MATA UANG\s*:|CATATAN\s*:|Apabila nasabah|Rekening ini|telah menyetujui|BCA berhak|Laporan Mutasi|TANGGAL\s+KETERANGAN|Bersambung ke halaman|SALDO AWAL|MUTASI CR|MUTASI DB|SALDO AKHIR)/i.test(line) ||
      /^\d+\s*\/\s*\d+$/.test(line) ||
      /^(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])\s+SALDO AWAL\b/i.test(line)
    ) {
      continue;
    }

    const startMatch = line.match(txStartRegex);
    if (startMatch) {
        if (currentBlock) blocks.push(currentBlock);
        const dd = startMatch[1];
        const mm = startMatch[2];
        const kind = startMatch[3].toUpperCase().replace(/\s+/g, ' ');
        currentBlock = {
          date: `${defaultYear}-${mm}-${dd}`,
          kind,
          lines: [line],
          rawHeaderLine: line
        };
    } else if (currentBlock) {
      currentBlock.lines.push(line);
    }
  }
  if (currentBlock) blocks.push(currentBlock);

  if (blocks.length === 0) return null;

  const results = [];
  for (const b of blocks) {
    const fullBlockText = b.lines.join(' ');
    const bodyAfterHeader = [b.lines[0].replace(txStartRegex, '').trim(), ...b.lines.slice(1)].join(' ');

    // Determine Credit (income) vs Debit (expense) from the BCA transaction type header
    const isCredit =
      /\b(TRSF E-BANKING CR|BI-FAST CR|SWITCHING CR|KR INTERCHANGE|SETORAN|BUNGA)\b/i.test(b.kind);

    // Find all comma-formatted decimal numbers in the block (e.g. "50,000.00 DB", "4,710,000.00", "1,256,279.91")
    // In BCA statements, MUTASI and SALDO are ALWAYS formatted with commas (or >= 1,000.00) and 2 decimal places (.00),
    // whereas raw numbers inside KETERANGAN are unformatted (e.g. 4710000.00 or 00000.00).
    const formattedMoneyRegex = /\b(\d{1,3}(?:,\d{3})+\.\d{2})(?:\s*(DB|CR))?\b/gi;
    const formattedMatches = [...fullBlockText.matchAll(formattedMoneyRegex)];

    let amount = 0;
    let textWithoutAmounts = bodyAfterHeader;

    if (formattedMatches.length > 0) {
      // The FIRST comma-formatted decimal number in a BCA transaction block is ALWAYS the MUTASI amount;
      // if a second comma-formatted decimal number exists at the end of the block, it is the running SALDO.
      const mutasiMatch = formattedMatches[0];
      amount = parseIndonesianAmount(mutasiMatch[1]);
      for (const m of formattedMatches) {
        textWithoutAmounts = textWithoutAmounts.replace(m[0], ' ');
      }
    } else {
      // Fallback if amount was < 1,000.00 or formatted with dots
      const fallbackRegex = /\b(\d{1,3}(?:[.,]\d{3})*(?:[.,]\d{2}))(?:\s*(DB|CR))?\b/gi;
      const fbMatches = [...fullBlockText.matchAll(fallbackRegex)]
        .filter((m) => !/^0+\.00$/.test(m[1]));
      if (fbMatches.length > 0) {
        amount = parseIndonesianAmount(fbMatches[0][1]);
        for (const m of fbMatches) {
          textWithoutAmounts = textWithoutAmounts.replace(m[0], ' ');
        }
      }
    }

    if (amount <= 0) continue;

    let cleanNote = cleanStatementDescription(textWithoutAmounts);
    if (cleanNote === 'Mutasi Rekening') {
      if (b.kind.includes('TARIKAN ATM')) cleanNote = 'Tarikan Tunai ATM';
      else if (b.kind.includes('BIAYA ADM')) cleanNote = 'Biaya Admin Bulanan Bank';
      else if (b.kind.includes('BIAYA KARTU')) cleanNote = 'Biaya Kartu ATM';
      else cleanNote = b.kind;
    }

    const initialType = isCredit ? 'income' : 'expense';
    const matchedWalletId =
      initialType === 'expense'
        ? detectInternalWalletMatch(`${b.kind} ${cleanNote}`, sourceAccountId, accounts, settings)
        : null;
    const txType = matchedWalletId ? 'transfer' : initialType;
    const category = guessCategoryFromDescription(`${b.kind} ${cleanNote}`, txType, settings);

    results.push({
      id: `bca-${results.length + 1}-${Date.now()}`,
      selected: true,
      occurred_date: b.date,
      type: txType,
      amount,
      category,
      account_id: sourceAccountId,
      to_account_id: matchedWalletId,
      note: cleanNote
    });
  }

  return results;
}

function detectInternalWalletMatch() {
  // Auto-conversion to internal transfer is disabled so imported mutations stay
  // strictly as income/expense and never distort manual wallet balances.
  return null;
}

function _legacyDetectInternalWalletMatch(desc, sourceAccountId, accounts = [], settings = {}) {
  const upper = String(desc || '').toUpperCase();
  const sourceAcc = accounts.find((a) => a.id === sourceAccountId);
  const sourceOwner = String(sourceAcc?.owner || 'Taka').toUpperCase();
  const otherAccounts = accounts.filter((a) => a.id !== sourceAccountId);
  if (otherAccounts.length === 0) return null;

  // 1. ATM Cash Withdrawal -> Cash Tunai wallet of same owner
  if (/(TARIKAN\s*ATM|TARIK\s*TUNAI|ATM\s*WITHDRAW)/i.test(upper)) {
    const cashMatch =
      otherAccounts.find((a) => a.type === 'cash' && String(a.owner || '').toUpperCase() === sourceOwner) ||
      otherAccounts.find((a) => a.type === 'cash');
    if (cashMatch) return cashMatch.id;
  }

  // Never classify house/rent/bill/merchant payments as internal wallet transfers
  if (/\b(RUMAH|KONTRAKAN|SEWA|KOST|CICILAN|KPR|ANGSURAN|LISTRIK|PLN|PDAM|WIFI|INTERNET|BPJS|PAJAK|QRIS|MERCHANT|INDOMARET|ALFAMART|GOFOOD|GRABFOOD|TAGIHAN)\b/i.test(upper)) {
    return null;
  }

  // Check if description contains an explicit phone number (e.g. 0895378113246 for Taka, 082138624952 for Salsa)
  const phoneOwner = detectOwnerByPhoneInText(desc, settings);
  const hasAnyPhoneNumber = /\b(?:0?8\d{8,12}|628\d{8,12})\b/.test(upper.replace(/[\s\-+]/g, ''));
  // If there IS a phone number in the description and it belongs to NEITHER Taka NOR Salsa, it is an external expense!
  if (hasAnyPhoneNumber && !phoneOwner) {
    return null;
  }

  const targetOwnerUpper = (phoneOwner || sourceOwner).toUpperCase();

  // 2. Top-up / Transfer to E-Wallet or another Bank (GoPay, DANA, SeaBank, OVO, ShopeePay, Mandiri)
  const providerPatterns = [
    { key: 'GOPAY', regex: /(GOPAY|70001)/ },
    { key: 'DANA', regex: /(DANA|39010)/ },
    { key: 'SEABANK', regex: /SEABANK/ },
    { key: 'OVO', regex: /\bOVO\b/ },
    { key: 'SHOPEEPAY', regex: /SHOPEEPAY/ },
    { key: 'MANDIRI', regex: /MANDIRI/ }
  ];
  for (const p of providerPatterns) {
    if (p.regex.test(upper) && /(TOP\s*UP|TOPUP|TRSF|TRANSFER|TF|ISI\s*SALDO|PINDAH|E-BANKING|SWITCHING|BI-FAST|70001|39010)/.test(upper)) {
      const ownerMatch = otherAccounts.find(
        (a) =>
          String(a.owner || '').toUpperCase() === targetOwnerUpper &&
          (String(a.provider || '').toUpperCase().includes(p.key) || String(a.name || '').toUpperCase().includes(p.key))
      );
      if (ownerMatch) return ownerMatch.id;
      if (!phoneOwner) {
        const anyMatch = otherAccounts.find(
          (a) => String(a.provider || '').toUpperCase().includes(p.key) || String(a.name || '').toUpperCase().includes(p.key)
        );
        if (anyMatch) return anyMatch.id;
      }
    }
  }

  // 3. Direct match ONLY for Taka or Salsa/Salsabila (any other recipient name stays an expense!)
  const isTakaOrSalsa = /\b(TAKA|IMAM TAKA|SALSA|SALSABILA)\b/i.test(upper);
  if (isTakaOrSalsa) {
    const targetName = /\b(SALSA|SALSABILA)\b/i.test(upper) ? 'SALSA' : 'TAKA';
    const partnerBank =
      otherAccounts.find((a) => String(a.owner || '').toUpperCase() === targetName && a.type === 'bank') ||
      otherAccounts.find((a) => String(a.owner || '').toUpperCase() === targetName);
    if (partnerBank) return partnerBank.id;
  }

  return null;
}

function parseMyBcaMobileBlocks(lines, { effectiveMonth, sourceAccountId, accounts = [], settings = {} }) {
  const fullText = lines.join('\n');
  if (!/\bIDR\s*[\d.,]+/i.test(fullText) || !/(TRANSAKSI DEBIT|TRSF E-BANKING|BI-FAST|TARIKAN ATM|BIAYA ADM|KARTU DEBIT)/i.test(fullText)) {
    return null;
  }

  const fallbackYear = (effectiveMonth || getTodayDate().slice(0, 7)).slice(0, 4);
  const fallbackMonthNum = (effectiveMonth || getTodayDate().slice(0, 7)).slice(5, 7);
  const monthNamesPattern = 'jan|januari|january|feb|februari|february|mar|maret|march|apr|april|mei|may|jun|juni|june|jul|juli|july|agu|agustus|aug|august|sep|sept|september|okt|oktober|oct|october|nov|november|nop|des|desember|dec|december';

  const results = [];
  let currentDate = `${fallbackYear}-${fallbackMonthNum}-01`;
  let buffer = [];

  for (let i = 0; i < lines.length; i++) {
    const line = lines[i];

    // Match "02 Nov 2026" or "02\nNov\n2026" or "02 Nov"
    const inlineDate = line.match(new RegExp(`^(\\d{1,2})\\s+(${monthNamesPattern})(?:\\s+(20\\d{2}))?$`, 'i'));
    if (inlineDate) {
      const dd = inlineDate[1].padStart(2, '0');
      const mm = MONTH_MAP[inlineDate[2].toLowerCase()] || fallbackMonthNum;
      const yyyy = inlineDate[3] || fallbackYear;
      currentDate = `${yyyy}-${mm}-${dd}`;
      buffer = [];
      continue;
    }

    if (/^\d{1,2}$/.test(line) && i + 1 < lines.length) {
      const nextLine = lines[i + 1];
      const nextMonthMatch = nextLine.match(new RegExp(`^(${monthNamesPattern})(?:\\s+(20\\d{2}))?$`, 'i'));
      if (nextMonthMatch) {
        const dd = line.padStart(2, '0');
        const mm = MONTH_MAP[nextMonthMatch[1].toLowerCase()] || fallbackMonthNum;
        let yyyy = nextMonthMatch[2] || fallbackYear;
        if (!nextMonthMatch[2] && i + 2 < lines.length && /^20\d{2}$/.test(lines[i + 2])) {
          yyyy = lines[i + 2];
          i += 2;
        } else {
          i += 1;
        }
        currentDate = `${yyyy}-${mm}-${dd}`;
        buffer = [];
        continue;
      }
    }

    const idrMatch = line.match(/\bIDR\s*([\d.,]+)\b/i);
    if (idrMatch) {
      const amount = parseIndonesianAmount(idrMatch[1]);
      if (amount > 0 && buffer.length > 0) {
        const rawBlock = buffer.join(' ');
        const isCredit = /\b(TRSF E-BANKING CR|BI-FAST CR|SWITCHING CR|KR INTERCHANGE|SETORAN|BUNGA)\b/i.test(rawBlock);
        const cleanNote = cleanStatementDescription(
          rawBlock.replace(/\b(TRANSAKSI DEBIT|TRSF E-BANKING CR|TRSF E-BANKING DB|BI-FAST CR|BI-FAST DB|Account Information|Account Transactions|Card|Pocket|Search|November)\b/gi, ' ')
        );
        if (cleanNote && cleanNote !== 'Mutasi Rekening') {
          const initialType = isCredit ? 'income' : 'expense';
          const matchedWalletId =
            initialType === 'expense'
              ? detectInternalWalletMatch(rawBlock, sourceAccountId, accounts, settings)
              : null;
          const txType = matchedWalletId ? 'transfer' : initialType;
          const category = guessCategoryFromDescription(rawBlock, txType, settings);
          results.push({
            id: `mybca-${results.length + 1}-${Date.now()}`,
            selected: true,
            occurred_date: currentDate,
            type: txType,
            amount,
            category,
            account_id: sourceAccountId,
            to_account_id: matchedWalletId,
            note: cleanNote
          });
        }
      }
      buffer = [];
      continue;
    }

    if (!/^(Account Information|Account Transactions|Account No\.|Card|Pocket|Search|November|721\s*-)/i.test(line)) {
      buffer.push(line);
    }
  }

  return results.length > 0 ? results : null;
}

function parseDanaMobileBlocks(lines, { effectiveMonth, sourceAccountId, accounts = [], settings = {} }) {
  const fullText = lines.join('\n');
  const hasDanaCue = /(DANA\s*Statement|Riwayat\s*Transaksi|Isi\s*Saldo|Kirim\s*Uang|Terima\s*Uang)/i.test(fullText);
  const hasRpAmount = /[+-]?\s*Rp\s*\d{1,3}(?:\.\d{3})+/i.test(fullText);
  const monthNamesPattern = 'jan|januari|january|feb|februari|february|mar|maret|march|apr|april|mei|may|jun|juni|june|jul|juli|july|agu|agustus|aug|august|ags|sep|sept|september|okt|oktober|oct|october|nov|november|nop|des|desember|dec|december';
  const dateRegex = new RegExp(`(\\d{1,2})\\s+(${monthNamesPattern})\\s+(20\\d{2})`, 'i');

  if (!hasDanaCue || !hasRpAmount || !dateRegex.test(fullText)) {
    return null;
  }

  const results = [];
  let pendingTitle = '';
  let pendingAmount = 0;
  let pendingIsNegative = true;
  let pendingDate = '';

  const flushEntry = () => {
    if (pendingAmount <= 0 || !pendingDate) return;
    const note = cleanStatementDescription(pendingTitle || (pendingIsNegative ? 'Transaksi DANA' : 'Isi Saldo DANA'));
    const isCredit = !pendingIsNegative || /\b(isi\s*saldo|terima\s*uang|cashback|refund)\b/i.test(note);
    const initialType = isCredit ? 'income' : 'expense';
    const matchedWalletId =
      initialType === 'expense'
        ? detectInternalWalletMatch(note, sourceAccountId, accounts, settings)
        : null;
    const txType = matchedWalletId ? 'transfer' : initialType;
    const category = guessCategoryFromDescription(note, txType, settings);

    results.push({
      id: `dana-${results.length + 1}-${Date.now()}`,
      selected: true,
      occurred_date: pendingDate,
      type: txType,
      amount: pendingAmount,
      category,
      account_id: sourceAccountId,
      to_account_id: matchedWalletId,
      note
    });

    pendingTitle = '';
    pendingAmount = 0;
    pendingIsNegative = true;
    pendingDate = '';
  };

  for (const line of lines) {
    if (/^(Riwayat\s*Transaksi|Berlangsung|Selesai|DANA\s*Statement|Klik\s*di\s*sini|Urutkan|Filter|\d{1,2}:\d{2}\b)/i.test(line)) {
      continue;
    }

    const dm = line.match(dateRegex);
    const am = line.match(/([+-])?\s*Rp\s*(\d{1,3}(?:\.\d{3})+|\d+)/i);

    if (am) {
      if (pendingAmount > 0 && pendingDate) {
        flushEntry();
      }
      pendingIsNegative = am[1] === '-';
      pendingAmount = parseIndonesianAmount(am[2]);
      const leftover = line.replace(am[0], '').replace(dateRegex, '').replace(/[•·|]/g, ' ').trim();
      if (leftover && !pendingTitle) {
        pendingTitle = leftover;
      }
    }

    if (dm) {
      const dd = dm[1].padStart(2, '0');
      const mmKey = dm[2].toLowerCase() === 'ags' ? 'agu' : dm[2].toLowerCase();
      const mm = MONTH_MAP[mmKey] || (effectiveMonth || getTodayDate().slice(0, 7)).slice(5, 7);
      const yyyy = dm[3];
      pendingDate = `${yyyy}-${mm}-${dd}`;
    }

    if (!am && !dm) {
      if (pendingAmount > 0 && pendingDate) {
        flushEntry();
      }
      const cleaned = line.replace(/[•·|]/g, ' ').trim();
      if (cleaned.length >= 2) {
        pendingTitle = cleaned;
      }
    }

    if (pendingAmount > 0 && pendingDate) {
      flushEntry();
    }
  }

  return results.length > 0 ? results : null;
}

export function parseCsvOrTabLines(rawText, { fallbackMonth = '', fileName = '', sourceAccountId = '', accounts = [], settings = {} } = {}) {
  const detectedPeriod = detectPeriodMonthFromText(rawText, fileName);
  const effectiveMonth = detectedPeriod || fallbackMonth || getTodayDate().slice(0, 7);

  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  // 0a. Check if text matches myBCA Mobile App OCR layout
  const myBcaMobileResults = parseMyBcaMobileBlocks(lines, {
    effectiveMonth,
    sourceAccountId,
    accounts,
    settings
  });
  if (myBcaMobileResults && myBcaMobileResults.length > 0) {
    return myBcaMobileResults;
  }

  // 0b. Check if text matches DANA Mobile App OCR layout
  const danaMobileResults = parseDanaMobileBlocks(lines, {
    effectiveMonth,
    sourceAccountId,
    accounts,
    settings
  });
  if (danaMobileResults && danaMobileResults.length > 0) {
    return danaMobileResults;
  }

  // 1. Check if text matches multi-line BCA / Indonesian Bank e-Statement format
  const bcaBlockResults = parseBankStatementBlocks(lines, {
    effectiveMonth,
    sourceAccountId,
    accounts,
    settings
  });
  if (bcaBlockResults && bcaBlockResults.length >= 2) {
    return bcaBlockResults;
  }

  // 2. General single-line CSV / TSV / OCR statement parser
  const results = [];

  for (const line of lines) {
    if (/^(tanggal|date|no\b|saldo awal|saldo akhir|mutasi debet|mutasi kredit|mutasi cr|mutasi db|total|halaman|page\b|rekening|periode)/i.test(line)) {
      continue;
    }

    const lineWithoutDecimalCommas = line.replace(/,\d{2}\b/g, '');
    const delim = line.includes('\t')
      ? '\t'
      : line.includes(';')
        ? ';'
        : lineWithoutDecimalCommas.split(',').length >= 3
          ? ','
          : null;

    if (delim) {
      const cols = line.split(delim).map((c) => c.replace(/^"|"$/g, '').trim());
      const dateInfo = extractDateFromLine(cols.slice(0, 3).join(' '), effectiveMonth);
      if (dateInfo) {
        const amountCandidates = [];
        for (let i = 1; i < cols.length; i++) {
          if (/^20\d{2}[-/]/.test(cols[i])) continue;
          const num = parseIndonesianAmount(cols[i]);
          if (num >= 500 && num < 100_000_000_000) {
            amountCandidates.push({ colIdx: i, raw: cols[i], val: num });
          }
        }
        if (amountCandidates.length > 0) {
          const chosen = amountCandidates[0];
          const joinedUpper = line.toUpperCase();
          const isCredit =
            /\b(CR|KREDIT|CREDIT|MASUK|INCOME|TRSF E-BANKING CR|BI-FAST CR|KR INTERCHANGE)\b/.test(joinedUpper) ||
            /\+\s*(Rp)?\s*\d/.test(chosen.raw) ||
            (/(GAJI|PAYROLL|BUNGA)/.test(joinedUpper) && !/\b(DB|DEBIT)\b/.test(joinedUpper));

          const descParts = cols.filter((c, idx) =>
            idx !== chosen.colIdx &&
            c !== dateInfo.matchedText &&
            !/^[\d.,\s]+$/.test(c) &&
            !/^(DB|CR|DR|DEBIT|KREDIT|IDR|RP)$/i.test(c)
          );
          const note = cleanStatementDescription(descParts.join(' - ').replace(dateInfo.matchedText, ''));
          const matchedWalletId = detectInternalWalletMatch(note, sourceAccountId, accounts, settings);
          const txType = matchedWalletId ? 'transfer' : isCredit ? 'income' : 'expense';

          results.push({
            id: `imp-${results.length + 1}-${Date.now()}`,
            selected: true,
            occurred_date: dateInfo.date,
            type: txType,
            amount: chosen.val,
            category: guessCategoryFromDescription(note, txType, settings),
            account_id: sourceAccountId,
            to_account_id: matchedWalletId,
            note
          });
          continue;
        }
      }
    }

    const dateInfo = extractDateFromLine(line, effectiveMonth);
    const withoutDate = dateInfo ? line.replace(dateInfo.matchedText, ' ') : line;

    const amountRegex = /(?:[+-]?\s*(?:Rp\.?|IDR)\s*\d[\d.,]*)|(?:\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?\b)/gi;
    const matches = [...withoutDate.matchAll(amountRegex)]
      .filter((m) => !/^0+[.,]00$/.test(m[0].trim()));
    const validAmounts = matches
      .map((m) => ({ text: m[0], val: parseIndonesianAmount(m[0]), index: m.index }))
      .filter((m) => m.val >= 500 && m.val < 50_000_000_000);

    if (validAmounts.length === 0) continue;

    const hasKeyword = /(TRSF|TRANSFER|QRIS|BI-FAST|TOP\s*UP|PEMBAYARAN|BELANJA|TARIK|SETOR|GAJI|BUNGA|CICILAN|TAGIHAN|GOPAY|OVO|DANA|SHOPEE|TOKOPEDIA|BCA|MANDIRI|BRI|BNI|DB|CR|RP)/i.test(line);
    if (!dateInfo && !hasKeyword) continue;

    // First formatted currency on the line is the mutation amount; second (if present) is the running balance
    const chosenAmount = validAmounts[0];

    let cleanDesc = withoutDate;
    for (const m of validAmounts) {
      cleanDesc = cleanDesc.replace(m.text, ' ');
    }
    cleanDesc = cleanStatementDescription(cleanDesc);

    const upperLine = line.toUpperCase();
    const isCredit =
      /\b(CR|KREDIT|CREDIT|TRSF CR|TRSF E-BANKING CR|BI-FAST CR|KR INTERCHANGE|UANG MASUK|DANA MASUK)\b/.test(upperLine) ||
      /\+\s*(?:RP\.?\s*)?\d/.test(chosenAmount.text) ||
      (/(GAJI|PAYROLL|BUNGA|CASHBACK|TERIMA DARI)/.test(upperLine) && !/\b(DB|DEBIT|TRSF DB|TRSF E-BANKING DB)\b/.test(upperLine));

    const matchedWalletId = detectInternalWalletMatch(cleanDesc, sourceAccountId, accounts, settings);
    const txType = matchedWalletId ? 'transfer' : isCredit ? 'income' : 'expense';
    const fallbackDate = `${effectiveMonth}-01`;

    results.push({
      id: `imp-${results.length + 1}-${Date.now()}`,
      selected: true,
      occurred_date: dateInfo ? dateInfo.date : fallbackDate,
      type: txType,
      amount: chosenAmount.val,
      category: guessCategoryFromDescription(cleanDesc, txType, settings),
      account_id: sourceAccountId,
      to_account_id: matchedWalletId,
      note: cleanDesc
    });
  }

  return results;
}

// Extract text from PDF file in browser using PDF.js from jsDelivr ESM CDN
export async function extractTextFromPdfFile(file, onProgress) {
  if (onProgress) onProgress('Memuat pembaca dokumen PDF...');
  const pdfjs = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/+esm');
  pdfjs.GlobalWorkerOptions.workerSrc = 'https://cdn.jsdelivr.net/npm/pdfjs-dist@4.8.69/build/pdf.worker.min.mjs';

  const arrayBuffer = await file.arrayBuffer();
  const pdf = await pdfjs.getDocument({ data: arrayBuffer }).promise;
  const pageLines = [];

  for (let pageNum = 1; pageNum <= pdf.numPages; pageNum++) {
    if (onProgress) onProgress(`Membaca halaman PDF ${pageNum} dari ${pdf.numPages}...`);
    const page = await pdf.getPage(pageNum);
    const content = await page.getTextContent();

    // Group PDF text items by Y coordinate (tolerance 4px) so columns on the same horizontal row stay together,
    // then sort X left-to-right so TANGGAL (x~45) and KETERANGAN (x~120) always precede MUTASI (x~380) and SALDO (x~490)
    const rowMap = new Map();
    for (const item of content.items) {
      if (!item.str || !item.str.trim()) continue;
      const rawY = item.transform?.[5] || 0;
      let matchedY = null;
      for (const existingY of rowMap.keys()) {
        if (Math.abs(existingY - rawY) <= 4.0) {
          matchedY = existingY;
          break;
        }
      }
      const yKey = matchedY !== null ? matchedY : rawY;
      const x = Math.round(item.transform?.[4] || 0);
      if (!rowMap.has(yKey)) rowMap.set(yKey, []);
      rowMap.get(yKey).push({ x, str: item.str.trim() });
    }

    const sortedYs = Array.from(rowMap.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const rowItems = rowMap.get(y).sort((a, b) => a.x - b.x);
      pageLines.push(rowItems.map((i) => i.str).join(' '));
    }
  }

  const fullText = pageLines.join('\n');

  if (fullText.replace(/\s+/g, '').length < 30 && pdf.numPages > 0) {
    if (onProgress) onProgress('PDF berupa hasil scan gambar, menjalankan pemindaian OCR...');
    const ocrTexts = [];
    const maxPages = Math.min(5, pdf.numPages);
    for (let p = 1; p <= maxPages; p++) {
      const page = await pdf.getPage(p);
      const viewport = page.getViewport({ scale: 1.8 });
      const canvas = document.createElement('canvas');
      canvas.width = viewport.width;
      canvas.height = viewport.height;
      const ctx = canvas.getContext('2d');
      await page.render({ canvasContext: ctx, viewport }).promise;
      const blob = await new Promise((resolve) => canvas.toBlob(resolve, 'image/png'));
      const pageOcr = await extractTextFromImageFile(blob, (msg) => onProgress && onProgress(`Halaman ${p}: ${msg}`));
      ocrTexts.push(pageOcr);
    }
    return ocrTexts.join('\n');
  }

  return fullText;
}

export async function extractTextFromImageFile(fileOrBlob, onProgress) {
  if (onProgress) onProgress('Memuat mesin pemindai gambar (OCR)...');
  const TesseractModule = await import(/* @vite-ignore */ 'https://cdn.jsdelivr.net/npm/tesseract.js@5.1.1/+esm');
  const Tesseract = TesseractModule.default || TesseractModule;

  const result = await Tesseract.recognize(fileOrBlob, 'ind+eng', {
    logger: (m) => {
      if (m.status === 'recognizing text' && onProgress) {
        onProgress(`Memindai teks dari screenshot (${Math.round((m.progress || 0) * 100)}%)...`);
      }
    }
  });

  return result?.data?.text || '';
}

export async function extractMutationsWithGeminiAi(file, apiKey, { fallbackMonth = '', sourceAccountId = '', accounts = [], settings = {} } = {}) {
  const base64Data = await new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const res = String(reader.result || '');
      resolve(res.split(',')[1] || '');
    };
    reader.onerror = reject;
    reader.readAsDataURL(file);
  });

  const mimeType = file.type || (file.name?.toLowerCase().endsWith('.pdf') ? 'application/pdf' : 'image/jpeg');
  const expenseCats = getExpenseCategories(settings).join(', ');
  const incomeCats = getIncomeCategories(settings).join(', ');

  const prompt = `Anda adalah pembaca mutasi rekening bank Indonesia (khususnya e-Statement BCA).
Ekstrak seluruh baris transaksi dari dokumen/screenshot mutasi ini menjadi JSON array murni.
PENTING:
- Kolom MUTASI yang berakhiran "DB" atau bertipe TRANSAKSI DEBIT / TRSF E-BANKING DB / TARIKAN ATM / BIAYA ADM / SWITCHING DB / DB INTERCHANGE adalah "expense" (uang keluar).
- Bertipe TRSF E-BANKING CR / BI-FAST CR / KR INTERCHANGE adalah "income" (uang masuk).
- Jangan ambil angka kolom SALDO (kolom paling kanan) sebagai nominal transaksi! Ambil angka kolom MUTASI.
- Abaikan baris SALDO AWAL, MUTASI CR, MUTASI DB, dan SALDO AKHIR.
Format setiap objek:
{
  "occurred_date": "YYYY-MM-DD",
  "type": "expense" atau "income",
  "amount": angka_bulat_rupiah_tanpa_titik_dan_tanpa_desimal_sen,
  "category": pilih yang paling cocok dari [${expenseCats}] untuk expense atau [${incomeCats}] untuk income,
  "note": "keterangan nama merchant atau penerima/pengirim"
}
Kembalikan HANYA JSON array valid.`;

  const res = await fetch(
    `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
    {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        contents: [
          {
            parts: [
              { text: prompt },
              { inline_data: { mime_type: mimeType, data: base64Data } }
            ]
          }
        ],
        generationConfig: {
          temperature: 0.1,
          responseMimeType: 'application/json'
        }
      })
    }
  );

  const data = await res.json();
  if (!res.ok) {
    throw new Error(data.error?.message || 'Gagal membaca dokumen dengan Gemini AI.');
  }
  const rawJson = data.candidates?.[0]?.content?.parts?.[0]?.text || '[]';
  const cleaned = rawJson.replace(/^```json\s*|\s*```$/g, '').trim();
  const parsed = JSON.parse(cleaned);
  if (!Array.isArray(parsed)) return [];

  return parsed
    .filter((item) => Number(item.amount) > 0)
    .map((item, idx) => {
      const note = cleanStatementDescription(item.note || 'Mutasi Rekening');
      const initialType = item.type === 'income' ? 'income' : 'expense';
      const matchedWalletId =
        initialType === 'expense'
          ? detectInternalWalletMatch(note, sourceAccountId, accounts, settings)
          : null;
      const txType = matchedWalletId ? 'transfer' : initialType;
      return {
        id: `ai-${idx + 1}-${Date.now()}`,
        selected: true,
        occurred_date: /^\d{4}-\d{2}-\d{2}$/.test(item.occurred_date) ? item.occurred_date : `${fallbackMonth || getTodayDate().slice(0, 7)}-01`,
        type: txType,
        amount: Math.round(Number(item.amount) || 0),
        category: txType === 'transfer' ? 'Transfer Saldo' : (item.category || guessCategoryFromDescription(note, txType, settings)),
        account_id: sourceAccountId,
        to_account_id: matchedWalletId,
        note
      };
    });
}

// Parse Indonesian retail/SPBU/cafe receipt OCR text into a single structured transaction
export function parseReceiptText(rawText = '', settings = {}) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  if (lines.length === 0) {
    return { amount: 0, occurred_date: getTodayDate(), category: 'Belanja Harian', note: '', rawText: '' };
  }

  // 1. Detect merchant from top lines or known Indonesian brands
  const fullUpper = lines.join(' ').toUpperCase();
  const knownBrands = [
    ['INDOMARET', 'Indomaret'],
    ['INDOMARCO', 'Indomaret'],
    ['ALFAMART', 'Alfamart'],
    ['ALFAMIDI', 'Alfamidi'],
    ['PERTAMINA', 'SPBU Pertamina'],
    ['SHELL', 'SPBU Shell'],
    ['SUPERINDO', 'Superindo'],
    ['FORE COFFEE', 'Fore Coffee'],
    ['KOPI KENANGAN', 'Kopi Kenangan'],
    ['TOMORO', 'Tomoro Coffee'],
    ['STARBUCKS', 'Starbucks'],
    ['JANJI JIWA', 'Janji Jiwa'],
    ['MIXUE', 'Mixue'],
    ['LAWSON', 'Lawson'],
    ['WARTEG', 'Warteg'],
    ['MCDONALD', 'McDonald'],
    ['KFC', 'KFC'],
    ['HOKBEN', 'HokBen'],
    ['SOLARIA', 'Solaria']
  ];
  let merchant = '';
  for (const [key, label] of knownBrands) {
    if (fullUpper.includes(key)) {
      merchant = label;
      break;
    }
  }
  if (!merchant) {
    const firstValid = lines.find((l) => /[A-Za-z]{3,}/.test(l) && !/^(JL\.|JALAN|NPWP|TELP|NO\.|STRUK|RECEIPT|TGL|DATE)/i.test(l));
    merchant = (firstValid || 'Struk Belanja').slice(0, 48);
  }

  // 2. Detect date
  let occurredDate = getTodayDate();
  for (const line of lines) {
    const d = extractDateFromLine(line);
    if (d?.date) {
      occurredDate = d.date;
      break;
    }
  }

  // 3. Detect total amount: prioritize lines containing TOTAL / GRAND TOTAL / BAYAR / TUNAI / QRIS / EDC
  const moneyPattern = /(?:Rp\.?\s*)?\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?\b|\b\d{4,9}\b/gi;
  let totalAmount = 0;

  const totalLinePriority = lines.filter((l) =>
    /\b(GRAND\s*TOTAL|TOTAL\s*BAYAR|TOTAL\s*BELANJA|TOTAL\s*INC\s*TAX|HARGA\s*JUAL|NON\s*TUNAI|SUBTOTAL|TOTAL|TAGIHAN|PURCHASE|QRIS|DEBIT|KREDIT|EDC|GOPAY|OVO|DANA|SHOPEEPAY|TUNAI|CASH|BAYAR)\b/i.test(l) &&
    !/\b(KEMBALI|KEMBALIAN|CHANGE|DISKON|VOUCHER|HEMAT|PPN|DPP|PB1|PAJAK|NET\s*SALES|QTY|ITEM|TOTAL\s*ORDER|PROMO|BERLANGGANAN|HANYA|ONGKIR)\b/i.test(l)
  );

  for (const line of totalLinePriority.reverse()) {
    const matches = [...line.matchAll(moneyPattern)]
      .map((m) => parseIndonesianAmount(m[0]))
      .filter((n) => n >= 500 && n <= 100_000_000);
    if (matches.length > 0) {
      totalAmount = Math.max(...matches);
      break;
    }
  }

  // Fallback: largest reasonable money amount on the receipt (excluding phone numbers / NPWP / promo lines)
  if (totalAmount <= 0) {
    const nonPromoText = lines
      .filter((l) => !/\b(NPWP|TELP|PROMO|BERLANGGANAN|MYFORE|HANYA|VOUCHER|PPN|PB1)\b/i.test(l))
      .join(' ');
    const allAmounts = [...nonPromoText.matchAll(/\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?\b/g)]
      .map((m) => parseIndonesianAmount(m[0]))
      .filter((n) => n >= 1000 && n <= 50_000_000);
    if (allAmounts.length > 0) {
      totalAmount = Math.max(...allAmounts);
    }
  }

  const category = guessCategoryFromDescription(`${merchant} ${fullUpper}`, 'expense', settings);

  return {
    amount: totalAmount,
    occurred_date: occurredDate,
    category,
    note: merchant,
    rawText: lines.join('\n')
  };
}

export async function scanReceiptImage(file, { apiKey = '', settings = {}, onProgress } = {}) {
  if (!file) throw new Error('Pilih foto struk terlebih dahulu.');

  if (apiKey && apiKey.trim()) {
    if (onProgress) onProgress('Membaca struk pembelanjaan dengan Gemini AI Vision...');
    const base64Data = await new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result || '').split(',')[1] || '');
      reader.onerror = reject;
      reader.readAsDataURL(file);
    });
    const expenseCats = getExpenseCategories(settings).join(', ');
    const prompt = `Baca struk pembelanjaan Indonesia ini dan kembalikan JSON object murni:
{
  "amount": total_bayar_rupiah_angka_bulat,
  "occurred_date": "YYYY-MM-DD",
  "category": pilih satu yang paling sesuai dari [${expenseCats}],
  "note": "Nama toko/merchant + ringkasan barang utama (contoh: Indomaret - Rokok & Kopi, atau SPBU Pertamina - Pertamax)"
}`;
    const res = await fetch(
      `https://generativelanguage.googleapis.com/v1beta/models/gemini-2.5-flash:generateContent?key=${encodeURIComponent(apiKey.trim())}`,
      {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          contents: [{ parts: [{ text: prompt }, { inline_data: { mime_type: file.type || 'image/jpeg', data: base64Data } }] }],
          generationConfig: { temperature: 0.1, responseMimeType: 'application/json' }
        })
      }
    );
    const data = await res.json();
    if (!res.ok) throw new Error(data.error?.message || 'Gagal membaca struk.');
    const raw = (data.candidates?.[0]?.content?.parts?.[0]?.text || '{}').replace(/^```json\s*|\s*```$/g, '').trim();
    const obj = JSON.parse(raw);
    return {
      amount: Math.round(Number(obj.amount) || 0),
      occurred_date: /^\d{4}-\d{2}-\d{2}$/.test(obj.occurred_date) ? obj.occurred_date : getTodayDate(),
      category: obj.category || guessCategoryFromDescription(obj.note || '', 'expense', settings),
      note: String(obj.note || 'Struk Belanja').slice(0, 120)
    };
  }

  const ocrText = await extractTextFromImageFile(file, onProgress);
  return parseReceiptText(ocrText, settings);
}
