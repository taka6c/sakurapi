import { getExpenseCategories, getIncomeCategories, getTodayDate } from './formatters.js';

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

export function guessCategoryFromDescription(desc = '', type = 'expense', settings = {}) {
  const upper = String(desc || '').toUpperCase();
  const customExp = Array.isArray(settings?.custom_expense_categories) ? settings.custom_expense_categories : [];
  const customInc = Array.isArray(settings?.custom_income_categories) ? settings.custom_income_categories : [];

  if (type === 'transfer') return 'Transfer Saldo';

  if (type === 'income') {
    for (const c of customInc) {
      if (upper.includes(c.toUpperCase())) return c;
    }
    if (/(GAJI|PAYROLL|SALARY|THR|INSENTIF|BONUS)/.test(upper)) return 'Gaji & Bonus';
    if (/(BUNGA|INTEREST|DIVIDEN|BAGI HASIL|CASHBACK)/.test(upper)) return 'Bunga & Dividen';
    if (/(FREELANCE|PROYEK|INVOICE|USAHA|DAGANG|PENJUALAN)/.test(upper)) return 'Usaha & Freelance';
    if (/(REFUND|HADIAH|KIRIMAN)/.test(upper)) return 'Hadiah & Refund';
    return getIncomeCategories(settings)[0] || 'Pemasukan Lainnya';
  }

  // Check user's custom expense categories first
  for (const c of customExp) {
    if (upper.includes(c.toUpperCase())) return c;
  }

  if (/(FIF|ADIRA|BAF|WOM|OTO|ACC|FINANCE|LEASING|CICILAN|ANGSURAN|KPR|KREDIT|PAYLATER|SPAYLATER|GOPAYLATER|KREDIVO|AKULAKU|HOME CREDIT)/.test(upper)) {
    return 'Cicilan & Leasing';
  }
  if (/(PLN|LISTRIK|TOKEN|PDAM|AIR|INDIHOME|BIZNET|FIRST MEDIA|MYREPUBLIC|TELKOM|TELKOMSEL|XL|INDOSAT|SMARTFREN|PULSA|PAKET DATA|BPJS|ASURANSI|PAJAK)/.test(upper)) {
    return 'Tagihan & Listrik';
  }
  if (/(GOFOOD|GRABFOOD|SHOPEEFOOD|RESTO|RESTORAN|CAFE|COFFEE|KOPI|WARUNG|WARTEG|PADANG|MCD|KFC|HOKBEN|STARBUCKS|FOREE|KENANGAN|JANJI JIWA|BAKMI|SATE|AYAM|MAKAN|MINUM|KULINER)/.test(upper)) {
    return 'Makan & Minum';
  }
  if (/(GOJEK|GORIDE|GOCAR|GRAB|MAXIM|BLUEBIRD|PERTAMINA|SHELL|BP AKR|VIVO|BENSIN|BBM|PARKIR|TOL|ETOLL|FLAZZ|EMONEY|BRIZZI|KAI|KERETA|MRT|LRT|TRANSJAKARTA|TIKET|TRAVELOKA)/.test(upper)) {
    return 'Transportasi';
  }
  if (/(INDOMARET|ALFAMART|ALFAMIDI|SUPERINDO|HYPERMART|TRANSMART|TOKOPEDIA|SHOPEE|LAZADA|TIKTOK|BLIBLI|ACE HARDWARE|IKEA|MINISO|UNICLO|BELANJA|MARKET|MALL)/.test(upper)) {
    return 'Belanja Harian';
  }
  if (/(SEWA|KOS|KOST|KONTRAKAN|APARTEMEN|IPL|PERBAIKAN RUMAH|TUKANG)/.test(upper)) {
    return 'Rumah & Sewa';
  }
  if (/(APOTEK|KIMIA FARMA|K24|GUARDIAN|WATSONS|RS |RUMAH SAKIT|KLINIK|DOKTER|HALODOC|OBAT|LAB|GIGI)/.test(upper)) {
    return 'Kesehatan';
  }
  if (/(NETFLIX|SPOTIFY|YOUTUBE|DISNEY|APPLE|GOOGLE PLAY|BIOSKOP|XXI|CGV|STEAM|GAME|KONSER|HIBURAN)/.test(upper)) {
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
  // Remove currency prefix and CR/DB flags
  s = s.replace(/Rp\.?\s*/gi, '').replace(/\b(IDR|DB|CR|DR|DEBIT|KREDIT|D|K)\b/gi, '').trim();
  // Handle parentheses as negative
  s = s.replace(/[()]/g, '');

  // Check if ends with decimal cents like ,00 or .00
  if (/[.,]\d{2}$/.test(s) && s.length > 4) {
    s = s.slice(0, -3);
  }

  // Strip all non-digits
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

  // 1. YYYY-MM-DD or YYYY/MM/DD
  const isoMatch = line.match(/\b(20\d{2})[-/](0[1-9]|1[0-2])[-/](0[1-9]|[12]\d|3[01])\b/);
  if (isoMatch) {
    return { date: `${isoMatch[1]}-${isoMatch[2]}-${isoMatch[3]}`, matchedText: isoMatch[0] };
  }

  // 2. DD/MM/YYYY or DD-MM-YYYY or DD/MM/YY
  const dmyMatch = line.match(/\b(0?[1-9]|[12]\d|3[01])[-/](0?[1-9]|1[0-2])[-/](20\d{2}|\d{2})\b/);
  if (dmyMatch) {
    const d = String(dmyMatch[1]).padStart(2, '0');
    const m = String(dmyMatch[2]).padStart(2, '0');
    const y = dmyMatch[3].length === 2 ? `20${dmyMatch[3]}` : dmyMatch[3];
    return { date: `${y}-${m}-${d}`, matchedText: dmyMatch[0] };
  }

  // 3. DD MMM YYYY or DD MMM (e.g., 14 Agu 2026, 05 Okt, 22 September 2025)
  const wordMonthRegex = /\b(0?[1-9]|[12]\d|3[01])\s+(Jan(?:uari|uary)?|Feb(?:ruari|ruary)?|Mar(?:et|ch)?|Apr(?:il)?|Mei|May|Jun(?:i|e)?|Jul(?:i|y)?|Agu(?:stus)?|Aug(?:ust)?|Sep(?:t(?:ember)?)?|Okt(?:ober)?|Oct(?:ober)?|Nov(?:ember)?|Nop|Des(?:ember)?|Dec(?:ember)?)(?:\s+(20\d{2}|\d{2}))?\b/i;
  const wmMatch = line.match(wordMonthRegex);
  if (wmMatch) {
    const d = String(wmMatch[1]).padStart(2, '0');
    const mKey = wmMatch[2].toLowerCase();
    const m = MONTH_MAP[mKey] || MONTH_MAP[mKey.slice(0, 3)] || defaultMonth;
    const y = wmMatch[3] ? (wmMatch[3].length === 2 ? `20${wmMatch[3]}` : wmMatch[3]) : defaultYear;
    return { date: `${y}-${m}-${d}`, matchedText: wmMatch[0] };
  }

  // 4. Short BCA/Mandiri style DD/MM at start of line (e.g. "05/10 TRSF E-BANKING...")
  const shortMatch = line.match(/(?:^|\s)(0[1-9]|[12]\d|3[01])\/(0[1-9]|1[0-2])(?:\s|$)/);
  if (shortMatch) {
    const d = shortMatch[1];
    const m = shortMatch[2];
    return { date: `${defaultYear}-${m}-${d}`, matchedText: shortMatch[0].trim() };
  }

  return null;
}

// Detects if a line represents an internal transfer to/from another one of the user's wallets
function detectInternalWalletMatch(desc, sourceAccountId, accounts = []) {
  const upper = String(desc || '').toUpperCase();
  const otherAccounts = accounts.filter((a) => a.id !== sourceAccountId);

  for (const acc of otherAccounts) {
    const nameUpper = String(acc.name || '').toUpperCase();
    const provUpper = String(acc.provider || '').toUpperCase();
    if (
      (provUpper.length >= 3 && upper.includes(provUpper) && /(TOP\s*UP|TRSF|TRANSFER|TF|ISI SALDO|PINDAH)/.test(upper)) ||
      (nameUpper.length >= 4 && upper.includes(nameUpper))
    ) {
      return acc.id;
    }
  }
  return null;
}

export function parseCsvOrTabLines(rawText, { fallbackMonth = '', sourceAccountId = '', accounts = [], settings = {} } = {}) {
  const lines = String(rawText || '')
    .split(/\r?\n/)
    .map((l) => l.trim())
    .filter(Boolean);

  const results = [];

  for (const line of lines) {
    // Skip obvious header/summary lines
    if (/^(tanggal|date|no\b|saldo awal|saldo akhir|mutasi debet|mutasi kredit|total|halaman|page\b|rekening|periode)/i.test(line)) {
      continue;
    }

    // Try CSV/TSV split first if line has real column delimiters (ignoring Indonesian decimal ",00")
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
      const dateInfo = extractDateFromLine(cols.slice(0, 3).join(' '), fallbackMonth);
      if (dateInfo) {
        // Find numeric columns for amount
        const amountCandidates = [];
        for (let i = 1; i < cols.length; i++) {
          if (/^20\d{2}[-/]/.test(cols[i])) continue;
          const num = parseIndonesianAmount(cols[i]);
          if (num >= 500 && num < 100_000_000_000) {
            amountCandidates.push({ colIdx: i, raw: cols[i], val: num });
          }
        }
        if (amountCandidates.length > 0) {
          // If 2 amounts at end of row (Mutasi + Saldo), pick the first one (Mutasi)
          const chosen = amountCandidates[0];
          const joinedUpper = line.toUpperCase();
          const isCredit =
            /\b(CR|KREDIT|CREDIT|MASUK|INCOME)\b/.test(joinedUpper) ||
            /\+\s*(Rp)?\s*\d/.test(chosen.raw) ||
            (/(GAJI|PAYROLL|BUNGA|TRSF CR)/.test(joinedUpper) && !/\b(DB|DEBIT)\b/.test(joinedUpper));

          const descParts = cols.filter((c, idx) =>
            idx !== chosen.colIdx &&
            c !== dateInfo.matchedText &&
            !/^[\d.,\s]+$/.test(c) &&
            !/^(DB|CR|DR|DEBIT|KREDIT|IDR|RP)$/i.test(c)
          );
          const note = descParts.join(' - ').replace(dateInfo.matchedText, '').trim() || 'Mutasi Rekening';
          const matchedWalletId = detectInternalWalletMatch(note, sourceAccountId, accounts);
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
            note: note.slice(0, 140)
          });
          continue;
        }
      }
    }

    // Free-form OCR / PDF text line parser
    const dateInfo = extractDateFromLine(line, fallbackMonth);
    const withoutDate = dateInfo ? line.replace(dateInfo.matchedText, ' ') : line;

    // Match formatted currency amounts (e.g. 150.000, 1,250,000.00, Rp 45.000, 85000)
    const amountRegex = /(?:[+-]?\s*(?:Rp\.?|IDR)\s*\d[\d.,]*)|(?:\b\d{1,3}(?:[.,]\d{3})+(?:[.,]\d{2})?\b)/gi;
    const matches = [...withoutDate.matchAll(amountRegex)];
    const validAmounts = matches
      .map((m) => ({ text: m[0], val: parseIndonesianAmount(m[0]), index: m.index }))
      .filter((m) => m.val >= 500 && m.val < 50_000_000_000);

    if (validAmounts.length === 0) continue;

    // Only accept lines that either have a date OR have clear transaction keywords + formatted Rupiah
    const hasKeyword = /(TRSF|TRANSFER|QRIS|BI-FAST|TOP\s*UP|PEMBAYARAN|BELANJA|TARIK|SETOR|GAJI|BUNGA|CICILAN|TAGIHAN|GOPAY|OVO|DANA|SHOPEE|TOKOPEDIA|BCA|MANDIRI|BRI|BNI|DB|CR|RP)/i.test(line);
    if (!dateInfo && !hasKeyword) continue;

    // When a bank statement line has 2 numbers at the end (e.g. Mutation Amount + Running Balance), take the mutation amount (first of the trailing pair)
    const chosenAmount = validAmounts.length >= 2
      ? validAmounts[validAmounts.length - 2]
      : validAmounts[0];

    let cleanDesc = withoutDate;
    for (const m of validAmounts) {
      cleanDesc = cleanDesc.replace(m.text, ' ');
    }
    cleanDesc = cleanDesc
      .replace(/\b(DB|CR|DR|DEBIT|KREDIT|IDR|RP|SALDO)\b/gi, ' ')
      .replace(/\s+/g, ' ')
      .replace(/^[-|:/.,\s]+|[-|:/.,\s]+$/g, '')
      .trim();

    if (!cleanDesc) cleanDesc = 'Mutasi Rekening';

    const upperLine = line.toUpperCase();
    const isCredit =
      /\b(CR|KREDIT|CREDIT|TRSF CR|UANG MASUK|DANA MASUK)\b/.test(upperLine) ||
      /\+\s*(?:RP\.?\s*)?\d/.test(chosenAmount.text) ||
      (/(GAJI|PAYROLL|BUNGA|CASHBACK|TERIMA DARI)/.test(upperLine) && !/\b(DB|DEBIT|TRSF DB)\b/.test(upperLine));

    const matchedWalletId = detectInternalWalletMatch(cleanDesc, sourceAccountId, accounts);
    const txType = matchedWalletId ? 'transfer' : isCredit ? 'income' : 'expense';
    const fallbackDate = fallbackMonth && /^\d{4}-\d{2}$/.test(fallbackMonth)
      ? `${fallbackMonth}-01`
      : getTodayDate();

    results.push({
      id: `imp-${results.length + 1}-${Date.now()}`,
      selected: true,
      occurred_date: dateInfo ? dateInfo.date : fallbackDate,
      type: txType,
      amount: chosenAmount.val,
      category: guessCategoryFromDescription(cleanDesc, txType, settings),
      account_id: sourceAccountId,
      to_account_id: matchedWalletId,
      note: cleanDesc.slice(0, 140)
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

    // Group PDF text items by Y coordinate so table columns stay on the same horizontal line
    const rowMap = new Map();
    for (const item of content.items) {
      if (!item.str || !item.str.trim()) continue;
      const y = Math.round((item.transform?.[5] || 0) / 4) * 4;
      const x = Math.round(item.transform?.[4] || 0);
      if (!rowMap.has(y)) rowMap.set(y, []);
      rowMap.get(y).push({ x, str: item.str.trim() });
    }

    const sortedYs = Array.from(rowMap.keys()).sort((a, b) => b - a);
    for (const y of sortedYs) {
      const rowItems = rowMap.get(y).sort((a, b) => a.x - b.x);
      pageLines.push(rowItems.map((i) => i.str).join('   '));
    }
  }

  const fullText = pageLines.join('\n');

  // If PDF is a scanned image with almost no text layer, rasterize first 2 pages and run OCR
  if (fullText.replace(/\s+/g, '').length < 30 && pdf.numPages > 0) {
    if (onProgress) onProgress('PDF berupa hasil scan gambar, menjalankan pemindaian OCR...');
    const ocrTexts = [];
    const maxPages = Math.min(3, pdf.numPages);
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

// Extract text from Screenshot / Image using Tesseract.js OCR in browser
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

// Optional high-accuracy extraction using Google Gemini Multimodal API (if user inputs a Gemini API Key)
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

  const prompt = `Anda adalah pembaca mutasi rekening bank dan e-wallet Indonesia.
Ekstrak seluruh baris transaksi dari dokumen/screenshot mutasi ini menjadi JSON array murni.
Gunakan bulan default "${fallbackMonth || getTodayDate().slice(0, 7)}" jika tahun/bulan tidak tertulis lengkap.
Format setiap objek di dalam JSON array:
{
  "occurred_date": "YYYY-MM-DD",
  "type": "expense" atau "income",
  "amount": angka_bulat_rupiah_tanpa_titik,
  "category": pilih yang paling cocok dari [${expenseCats}] untuk expense atau [${incomeCats}] untuk income,
  "note": "keterangan singkat mutasi"
}
Kembalikan HANYA JSON array valid tanpa markdown tambahan.`;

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
      const note = String(item.note || 'Mutasi Rekening').slice(0, 140);
      const matchedWalletId = detectInternalWalletMatch(note, sourceAccountId, accounts);
      const txType = matchedWalletId ? 'transfer' : item.type === 'income' ? 'income' : 'expense';
      return {
        id: `ai-${idx + 1}-${Date.now()}`,
        selected: true,
        occurred_date: /^\d{4}-\d{2}-\d{2}$/.test(item.occurred_date) ? item.occurred_date : `${fallbackMonth || getTodayDate().slice(0, 7)}-01`,
        type: txType,
        amount: Math.round(Number(item.amount) || 0),
        category: item.category || guessCategoryFromDescription(note, txType, settings),
        account_id: sourceAccountId,
        to_account_id: matchedWalletId,
        note
      };
    });
}
