import { useState, useEffect, useMemo } from 'react';
import { motion } from 'framer-motion';
import {
  formatAccountOptionLabel,
  formatRp,
  getCurrentMonth,
  getExpenseCategories,
  getIncomeCategories,
  groupAccountsByOwner,
  shiftMonth
} from '../lib/formatters.js';
import {
  detectPeriodMonthFromText,
  extractMutationsWithGeminiAi,
  extractTextFromImageFile,
  extractTextFromPdfFile,
  guessCategoryFromDescription,
  parseCsvOrTabLines
} from '../lib/mutationParser.js';
import { Modal } from './StateViews.jsx';
import { PlusIcon, TrashIcon } from './Icons.jsx';

const SAMPLE_MUTATION_TEXT = `05/10/2026 GAJI BULANAN OKTOBER CR 12.500.000
08/10/2026 ANGSURAN FIF CICILAN MOTOR DB 980.000
11/10/2026 PLN TOKEN LISTRIK RUMAH DB 450.000
15/10/2026 TOP UP GOPAY DARI BCA DB 500.000
19/10/2026 QRIS WARUNG MAKAN SIANG DB 65.000
24/10/2026 BELANJA INDOMARET HARIAN DB 185.000`;

export default function MutationImportModal({
  open,
  accounts = [],
  existingTransactions = [],
  settings = {},
  onClose,
  onImportBatch
}) {
  const defaultPrevMonth = useMemo(() => shiftMonth(getCurrentMonth(), -1), []);
  const [sourceAccountId, setSourceAccountId] = useState('');
  const [fallbackMonth, setFallbackMonth] = useState(defaultPrevMonth);
  const [updateAccountBalance, setUpdateAccountBalance] = useState(false);

  const [inputMode, setInputMode] = useState('file'); // 'file' | 'text'
  const [rawText, setRawText] = useState('');
  const [imagePreviewUrl, setImagePreviewUrl] = useState('');
  const [useGemini, setUseGemini] = useState(false);
  const [geminiKey, setGeminiKey] = useState(() => localStorage.getItem('sakurapi_gemini_key') || '');

  const [scanning, setScanning] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [detectedSummary, setDetectedSummary] = useState('');
  const [rows, setRows] = useState([]);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');

  const expenseCategories = getExpenseCategories(settings);
  const incomeCategories = getIncomeCategories(settings);
  const accountGroups = groupAccountsByOwner(accounts, settings);

  useEffect(() => {
    if (!open) return;
    setError('');
    setScanning(false);
    setScanStatus('');
    if (!sourceAccountId && accounts.length > 0) {
      setSourceAccountId(accounts[0].id);
    }
  }, [open, accounts, sourceAccountId]);

  function markDuplicates(parsedRows) {
    return parsedRows.map((row) => {
      const isDup = existingTransactions.some(
        (ex) =>
          ex.occurred_date === row.occurred_date &&
          Math.round(Number(ex.amount)) === Math.round(Number(row.amount)) &&
          ex.type === row.type &&
          ex.account_id === (row.account_id || sourceAccountId)
      );
      return {
        ...row,
        account_id: row.account_id || sourceAccountId,
        to_account_id:
          row.type === 'transfer'
            ? (row.to_account_id || accounts.find((a) => a.id !== (row.account_id || sourceAccountId))?.id || null)
            : null,
        isDuplicate: isDup,
        selected: !isDup
      };
    });
  }

  async function handleFileUpload(e) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;

    setError('');
    setScanning(true);
    setDetectedSummary('');
    setImagePreviewUrl('');

    try {
      if (useGemini && geminiKey.trim()) {
        localStorage.setItem('sakurapi_gemini_key', geminiKey.trim());
      }

      let combinedRows = [];
      let combinedRawText = [];
      const detectedMonthsSet = new Set();
      let failedFilesCount = 0;

      for (let i = 0; i < files.length; i++) {
        const file = files[i];
        try {
          const lowerName = (file.name || '').toLowerCase();
          const isImage = file.type.startsWith('image/') || /\.(png|jpe?g|webp|bmp)$/i.test(lowerName);
          const isPdf = file.type === 'application/pdf' || lowerName.endsWith('.pdf');

          if (isImage && i === 0) {
            setImagePreviewUrl(URL.createObjectURL(file));
          }

          if ((isImage || isPdf) && useGemini && geminiKey.trim()) {
            setScanStatus(`Membaca berkas ${i + 1}/${files.length} (${file.name}) dengan Gemini AI Vision...`);
            const fileMonth = detectPeriodMonthFromText('', file.name) || fallbackMonth;
            const aiRows = await extractMutationsWithGeminiAi(file, geminiKey.trim(), {
              fallbackMonth: fileMonth,
              sourceAccountId,
              accounts,
              settings
            });
            aiRows.forEach((r) => {
              if (r.occurred_date) detectedMonthsSet.add(r.occurred_date.slice(0, 7));
            });
            combinedRows.push(...aiRows);
            continue;
          }

          let extractedText = '';
          if (isPdf) {
            extractedText = await extractTextFromPdfFile(file, (msg) => setScanStatus(`Berkas ${i + 1}/${files.length}: ${msg}`));
          } else if (isImage) {
            extractedText = await extractTextFromImageFile(file, (msg) => setScanStatus(`Berkas ${i + 1}/${files.length}: ${msg}`));
          } else {
            setScanStatus(`Membaca berkas ${i + 1}/${files.length} (${file.name})...`);
            extractedText = await file.text();
          }

          combinedRawText.push(extractedText);
          const detectedMonth = detectPeriodMonthFromText(extractedText, file.name);
          if (detectedMonth) {
            detectedMonthsSet.add(detectedMonth);
            setFallbackMonth(detectedMonth);
          }
          const parsed = parseCsvOrTabLines(extractedText, {
            fallbackMonth: detectedMonth || fallbackMonth,
            fileName: file.name,
            sourceAccountId,
            accounts,
            settings
          });
          parsed.forEach((r) => {
            if (r.occurred_date) detectedMonthsSet.add(r.occurred_date.slice(0, 7));
          });
          combinedRows.push(...parsed);
        } catch {
          failedFilesCount += 1;
        }
      }

      // Deduplicate overlapping rows across multiple scroll screenshots
      const seenBatchSigs = new Set();
      combinedRows = combinedRows.filter((r) => {
        const normNote = String(r.note || '').toLowerCase().replace(/[^a-z0-9]/g, '').slice(0, 40);
        const sig = `${r.occurred_date}|${r.type}|${Math.round(Number(r.amount || 0))}|${normNote}`;
        if (seenBatchSigs.has(sig)) return false;
        seenBatchSigs.add(sig);
        return true;
      });

      if (combinedRawText.length > 0) {
        setRawText(combinedRawText.join('\n'));
      }

      const marked = markDuplicates(combinedRows);
      setRows(marked);
      const transferCount = marked.filter((r) => r.type === 'transfer').length;
      const monthList = Array.from(detectedMonthsSet).sort().join(', ');
      if (marked.length > 0) {
        setDetectedSummary(
          `${files.length} berkas diproses (${marked.length} transaksi)` +
          (monthList ? ` | Bulan otomatis: ${monthList}` : '') +
          (transferCount > 0 ? ` | ${transferCount} otomatis masuk ke dompet tujuan (GoPay/DANA/Cash/Pasangan)` : '')
        );
      }

      if (marked.length === 0) {
        setError('Belum ditemukan baris tanggal dan nominal Rupiah otomatis dari berkas tersebut. Anda tetap bisa memeriksa teks di tab "Tempel Teks" atau klik "+ Tambah Baris Manual" di bawah.');
      }
    } catch (err) {
      setError(err?.message || 'Gagal membaca berkas mutasi.');
    } finally {
      setScanning(false);
      setScanStatus('');
      if (e.target) e.target.value = '';
    }
  }

  function handleParseRawText(textToParse = rawText) {
    setError('');
    const detectedMonth = detectPeriodMonthFromText(textToParse);
    if (detectedMonth) {
      setFallbackMonth(detectedMonth);
    }
    const parsed = parseCsvOrTabLines(textToParse, {
      fallbackMonth: detectedMonth || fallbackMonth,
      sourceAccountId,
      accounts,
      settings
    });
    const marked = markDuplicates(parsed);
    setRows(marked);
    if (marked.length === 0) {
      setError('Tidak ditemukan baris mutasi yang memiliki nominal Rupiah. Pastikan setiap baris berisi tanggal, keterangan, dan nominal.');
    }
  }

  function handleAddManualRow() {
    const defaultTarget = accounts.find((a) => a.id !== sourceAccountId)?.id || null;
    setRows((prev) => [
      ...prev,
      {
        id: `man-${Date.now()}-${prev.length + 1}`,
        selected: true,
        isDuplicate: false,
        occurred_date: `${fallbackMonth || getCurrentMonth()}-15`,
        type: 'expense',
        amount: 50000,
        category: expenseCategories[0] || 'Lainnya',
        account_id: sourceAccountId,
        to_account_id: defaultTarget,
        note: 'Mutasi manual'
      }
    ]);
  }

  function updateRow(id, patch) {
    setRows((prev) =>
      prev.map((r) => {
        if (r.id !== id) return r;
        const next = { ...r, ...patch };
        if (patch.type === 'transfer') {
          next.category = 'Transfer Saldo';
          if (!next.to_account_id || next.to_account_id === sourceAccountId) {
            next.to_account_id = accounts.find((a) => a.id !== sourceAccountId)?.id || null;
          }
        } else if (patch.type === 'income') {
          next.to_account_id = null;
          if (!incomeCategories.includes(next.category)) {
            next.category = guessCategoryFromDescription(next.note, 'income', settings);
          }
        } else if (patch.type === 'expense') {
          next.to_account_id = null;
          if (!expenseCategories.includes(next.category)) {
            next.category = guessCategoryFromDescription(next.note, 'expense', settings);
          }
        }
        return next;
      })
    );
  }

  function handleConvertInternalTransfers() {
    const sourceAcc = accounts.find((a) => a.id === sourceAccountId);
    const sourceOwner = String(sourceAcc?.owner || 'Taka').toUpperCase();

    setRows((prev) =>
      prev.map((row) => {
        if (row.type !== 'expense') return row;
        const noteUpper = String(row.note || '').toUpperCase();
        let targetAcc = null;

        // 1. ATM withdrawal -> same owner's Cash Tunai wallet
        if (noteUpper.includes('TARIKAN TUNAI ATM') || noteUpper.includes('TARIKAN ATM')) {
          targetAcc = accounts.find(
            (a) => a.id !== sourceAccountId && a.type === 'cash' && String(a.owner || '').toUpperCase() === sourceOwner
          ) || accounts.find((a) => a.id !== sourceAccountId && a.type === 'cash');
        }

        // 2. GoPay / DANA / SeaBank top-up -> same owner's e-wallet
        if (!targetAcc) {
          for (const key of ['GOPAY', 'DANA', 'SEABANK', 'OVO', 'SHOPEEPAY']) {
            if (noteUpper.includes(key) && /(TOPUP|TOP UP|ISI SALDO|39010|70001)/.test(noteUpper)) {
              targetAcc = accounts.find(
                (a) =>
                  a.id !== sourceAccountId &&
                  String(a.owner || '').toUpperCase() === sourceOwner &&
                  (String(a.provider || '').toUpperCase().includes(key) || String(a.name || '').toUpperCase().includes(key))
              );
              if (targetAcc) break;
            }
          }
        }

        // 3. Transfer to partner's name (e.g. SALSABILA -> Salsa's BCA / primary bank)
        if (!targetAcc) {
          const otherOwners = accounts
            .filter((a) => a.id !== sourceAccountId && String(a.owner || '').toUpperCase() !== sourceOwner);
          for (const acc of otherOwners) {
            const ownerUpper = String(acc.owner || '').toUpperCase();
            if (ownerUpper.length >= 3 && noteUpper.includes(ownerUpper)) {
              targetAcc = otherOwners.find(
                (a) => String(a.owner || '').toUpperCase() === ownerUpper && a.type === 'bank'
              ) || acc;
              break;
            }
          }
        }

        if (!targetAcc) return row;
        return {
          ...row,
          type: 'transfer',
          category: 'Transfer Saldo',
          to_account_id: targetAcc.id
        };
      })
    );
  }

  function handleRemoveImportDuplicates() {
    const seen = new Set();
    const cleaned = [];
    // Also remove same-day same-amount temporary hold + reversal pairs (e.g. DB INTERCHANGE + KR INTERCHANGE)
    const skipIndices = new Set();
    for (let i = 0; i < rows.length; i++) {
      if (skipIndices.has(i)) continue;
      const a = rows[i];
      if (a.type === 'expense') {
        const revIdx = rows.findIndex(
          (b, j) =>
            j !== i &&
            !skipIndices.has(j) &&
            b.type === 'income' &&
            b.occurred_date === a.occurred_date &&
            Math.round(Number(b.amount)) === Math.round(Number(a.amount)) &&
            /TEMP|REVERSAL|INTERCHANGE|REFUND/i.test(`${a.note} ${b.note}`)
        );
        if (revIdx !== -1) {
          skipIndices.add(i);
          skipIndices.add(revIdx);
          continue;
        }
      }
      const key = `${a.occurred_date}|${a.type}|${Math.round(Number(a.amount))}|${a.account_id}`;
      if (seen.has(key) || a.isDuplicate) continue;
      seen.add(key);
      cleaned.push(a);
    }
    setRows(cleaned);
  }

  function removeRow(id) {
    setRows((prev) => prev.filter((r) => r.id !== id));
  }

  const selectedRows = rows.filter((r) => r.selected && Number(r.amount) > 0);
  const summaryStats = useMemo(() => {
    let income = 0;
    let incomeCount = 0;
    let expense = 0;
    let expenseCount = 0;
    let transfer = 0;
    let transferCount = 0;
    for (const r of selectedRows) {
      const amt = Number(r.amount) || 0;
      if (r.type === 'income') {
        income += amt;
        incomeCount += 1;
      } else if (r.type === 'transfer') {
        transfer += amt;
        transferCount += 1;
      } else {
        expense += amt;
        expenseCount += 1;
      }
    }
    return { income, incomeCount, expense, expenseCount, transfer, transferCount };
  }, [selectedRows]);

  async function handleConfirmImport() {
    setError('');
    if (!sourceAccountId) {
      setError('Pilih dompet rekening terlebih dahulu.');
      return;
    }
    if (selectedRows.length === 0) {
      setError('Centang minimal 1 baris mutasi untuk diimpor.');
      return;
    }
    for (const r of selectedRows) {
      if (r.type === 'transfer' && (!r.to_account_id || r.to_account_id === sourceAccountId)) {
        setError(`Baris transfer "${r.note}" membutuhkan minimal 2 dompet berbeda agar dana tidak terhitung ganda.`);
        return;
      }
    }

    setSubmitting(true);
    try {
      const items = selectedRows.map((r) => ({
        type: r.type,
        amount: Number(r.amount),
        category: r.type === 'transfer' ? 'Transfer Saldo' : r.category,
        account_id: sourceAccountId,
        to_account_id: r.type === 'transfer' ? r.to_account_id : null,
        occurred_date: r.occurred_date,
        note: r.note
      }));

      await onImportBatch({
        items,
        updateAccountBalance
      });
      setRows([]);
      setRawText('');
      setImagePreviewUrl('');
      onClose();
    } catch (err) {
      setError(err?.message || 'Gagal mengimpor mutasi rekening.');
    } finally {
      setSubmitting(false);
    }
  }

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Impor Mutasi Rekening (Screenshot, PDF, CSV)"
      subtitle="Baca otomatis mutasi dari bulan-bulan sebelumnya, koreksi kategori/transfer, lalu simpan sekaligus."
      maxWidth="max-w-4xl"
    >
      {accounts.length === 0 ? (
        <div
          className="rounded-2xl p-4 border text-sm"
          style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }}
        >
          Tambahkan minimal satu dompet atau rekening terlebih dahulu sebelum mengimpor mutasi rekening.
        </div>
      ) : (
        <div className="space-y-4">
          {/* Top Config: Target Wallet, Default Month, Balance Protection */}
          <div
            className="rounded-2xl p-4 border space-y-3"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
          >
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
              <div>
                <label htmlFor="imp-account" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  1. Mutasi Ini Milik Dompet / Rekening Mana?
                </label>
                <select
                  id="imp-account"
                  value={sourceAccountId}
                  onChange={(e) => {
                    const nextId = e.target.value;
                    setSourceAccountId(nextId);
                    setRows((prev) =>
                      prev.map((r) => ({
                        ...r,
                        account_id: nextId,
                        to_account_id:
                          r.type === 'transfer' && r.to_account_id === nextId
                            ? (accounts.find((a) => a.id !== nextId)?.id || null)
                            : r.to_account_id
                      }))
                    );
                  }}
                  className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-bold"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                >
                  {accountGroups.map((g) => (
                    <optgroup key={g.owner} label={`Dompet ${g.owner}`}>
                      {g.accounts.map((acc) => (
                        <option key={acc.id} value={acc.id}>
                          {formatAccountOptionLabel(acc)}
                        </option>
                      ))}
                    </optgroup>
                  ))}
                </select>
              </div>

              <div>
                <label htmlFor="imp-month" className="block text-xs font-semibold mb-1" style={{ color: 'var(--text-secondary)' }}>
                  2. Bulan &amp; Tahun Mutasi (Untuk Tanggal Tanpa Tahun)
                </label>
                <input
                  id="imp-month"
                  type="month"
                  value={fallbackMonth}
                  onChange={(e) => setFallbackMonth(e.target.value)}
                  className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-bold"
                  style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                />
              </div>
            </div>

            <label
              htmlFor="imp-update-bal"
              className="flex items-start gap-2.5 pt-1 text-xs sm:text-sm font-medium"
              style={{ color: 'var(--text-primary)' }}
            >
              <input
                id="imp-update-bal"
                type="checkbox"
                checked={updateAccountBalance}
                onChange={(e) => setUpdateAccountBalance(e.target.checked)}
                className="w-5 h-5 mt-0.5 accent-[var(--sage-600)] shrink-0"
              />
              <span>
                <strong>Ikut ubah saldo dompet saat ini</strong>{' '}
                <span className="text-xs block" style={{ color: 'var(--text-secondary)' }}>
                  Biarkan <strong>tidak dicentang</strong> jika saldo dompet Anda di RUMY WALLET sudah merupakan saldo akhir hari ini (agar mutasi bulan-bulan sebelumnya hanya masuk ke riwayat Analisa &amp; Google Sheets tanpa memotong saldo hari ini dua kali).
                </span>
              </span>
            </label>
          </div>

          {/* Mode Tabs: Unggah File vs Tempel Teks */}
          <div className="flex flex-wrap items-center justify-between gap-2">
            <div
              className="inline-flex rounded-full p-1 border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <button
                type="button"
                onClick={() => setInputMode('file')}
                className="min-h-10 px-4 rounded-full text-xs font-bold transition-colors"
                style={{
                  backgroundColor: inputMode === 'file' ? 'var(--sage-btn)' : 'transparent',
                  color: inputMode === 'file' ? '#FFFFFF' : 'var(--text-secondary)'
                }}
              >
                Unggah Screenshot / PDF / CSV
              </button>
              <button
                type="button"
                onClick={() => setInputMode('text')}
                className="min-h-10 px-4 rounded-full text-xs font-bold transition-colors"
                style={{
                  backgroundColor: inputMode === 'text' ? 'var(--sage-btn)' : 'transparent',
                  color: inputMode === 'text' ? '#FFFFFF' : 'var(--text-secondary)'
                }}
              >
                Tempel Teks Mutasi
              </button>
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={handleAddManualRow}
                className="min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold border flex items-center gap-1.5"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              >
                <PlusIcon size={14} />
                <span>Tambah Baris Manual</span>
              </button>
            </div>
          </div>

          {inputMode === 'file' ? (
            <div
              className="rounded-2xl p-4 border-2 border-dashed space-y-3"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--sage-600)' }}
            >
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <label htmlFor="mutation-file-input" className="block font-display font-bold text-sm" style={{ color: 'var(--text-primary)' }}>
                    Pilih Screenshot Mutasi (.png, .jpg), e-Statement (.pdf), atau Dokumen (.csv, .txt)
                  </label>
                  <p className="text-xs mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    Bisa pilih beberapa foto screenshot mutasi sekaligus dari galeri HP atau folder PC Anda.
                  </p>
                </div>
                <input
                  id="mutation-file-input"
                  type="file"
                  multiple
                  accept="image/*,.pdf,.csv,.txt,.tsv"
                  onChange={handleFileUpload}
                  disabled={scanning}
                  className="text-xs file:mr-3 file:py-2.5 file:px-4 file:rounded-xl file:border-0 file:font-bold file:bg-[var(--sage-btn)] file:text-white"
                />
              </div>

              {/* Optional Gemini AI Vision Toggle for complex mobile banking screenshots */}
              <div className="pt-2 border-t flex flex-col gap-2" style={{ borderColor: 'var(--border-subtle)' }}>
                <label htmlFor="use-gemini-ocr" className="inline-flex items-center gap-2 text-xs font-semibold">
                  <input
                    id="use-gemini-ocr"
                    type="checkbox"
                    checked={useGemini}
                    onChange={(e) => setUseGemini(e.target.checked)}
                    className="w-4 h-4 accent-[var(--sage-600)]"
                  />
                  <span>Gunakan Gemini AI Vision (Opsional, untuk screenshot m-banking/PDF multi-kolom yang rumit)</span>
                </label>

                {useGemini && (
                  <div className="flex flex-wrap items-center gap-2">
                    <label htmlFor="gemini-api-key" className="sr-only">Gemini API Key</label>
                    <input
                      id="gemini-api-key"
                      type="password"
                      placeholder="Masukkan Gemini API Key gratis dari aistudio.google.com"
                      value={geminiKey}
                      onChange={(e) => setGeminiKey(e.target.value)}
                      className="flex-1 min-w-[220px] min-h-10 px-3 rounded-xl border text-xs"
                      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                    />
                  </div>
                )}
              </div>

              {scanning && (
                <div className="rounded-xl p-3 flex items-center gap-3 border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                  <span
                    className="inline-block w-5 h-5 rounded-full border-2 border-t-transparent animate-spin shrink-0"
                    style={{ borderColor: 'var(--sage-600)', borderTopColor: 'transparent' }}
                  />
                  <span className="text-xs font-semibold" style={{ color: 'var(--text-primary)' }}>
                    {scanStatus || 'Memproses dokumen mutasi...'}
                  </span>
                </div>
              )}

              {imagePreviewUrl && (
                <details className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                  <summary className="text-xs font-bold" style={{ color: 'var(--sage-600)' }}>
                    Lihat Gambar Screenshot yang Diunggah
                  </summary>
                  <img
                    src={imagePreviewUrl}
                    alt="Pratinjau screenshot mutasi"
                    width={400}
                    height={300}
                    className="mt-2 max-h-64 w-auto mx-auto rounded-lg border object-contain"
                  />
                </details>
              )}
            </div>
          ) : (
            <div className="space-y-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <label htmlFor="raw-mutation-text" className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                  Tempel baris mutasi dari PDF, e-Statement, atau Excel (1 transaksi per baris):
                </label>
                <button
                  type="button"
                  onClick={() => {
                    setRawText(SAMPLE_MUTATION_TEXT);
                    handleParseRawText(SAMPLE_MUTATION_TEXT);
                  }}
                  className="min-h-9 px-3 py-1 rounded-xl text-xs font-bold border"
                  style={{ backgroundColor: 'var(--sage-soft)', borderColor: 'var(--sage-600)', color: 'var(--text-primary)' }}
                >
                  Muat Contoh Mutasi Bulan Lalu
                </button>
              </div>
              <textarea
                id="raw-mutation-text"
                rows={5}
                placeholder={'Contoh:\n05/10/2026 GAJI OKTOBER CR 12.500.000\n08/10/2026 ANGSURAN FIF CICILAN MOTOR DB 980.000\n15/10/2026 TOP UP GOPAY DB 500.000'}
                value={rawText}
                onChange={(e) => setRawText(e.target.value)}
                className="w-full p-3.5 rounded-2xl border text-xs font-mono"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
              />
              <div className="flex justify-end">
                <motion.button
                  type="button"
                  whileTap={{ scale: 0.96 }}
                  onClick={() => handleParseRawText(rawText)}
                  className="min-h-10 px-4 py-2 rounded-xl text-xs font-bold text-white"
                  style={{ backgroundColor: 'var(--sage-btn)' }}
                >
                  Baca &amp; Ekstrak Baris Mutasi
                </motion.button>
              </div>
            </div>
          )}

          {detectedSummary && (
            <div
              className="rounded-2xl p-3 border text-xs font-semibold"
              style={{ backgroundColor: 'var(--income-bg)', borderColor: 'var(--income)', color: 'var(--income)' }}
            >
              {detectedSummary}
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="rounded-2xl p-3.5 border text-xs font-semibold"
              style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }}
            >
              {error}
            </div>
          )}

          {/* Extracted Mutation Preview Table */}
          {rows.length > 0 && (
            <div className="space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2 pt-2 border-t" style={{ borderColor: 'var(--border-subtle)' }}>
                <div>
                  <h3 className="font-display font-bold text-sm sm:text-base" style={{ color: 'var(--text-primary)' }}>
                    Pratinjau &amp; Koreksi Mutasi ({selectedRows.length} dari {rows.length} baris dipilih)
                  </h3>
                  <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                    Periksa tanggal, kategori (seperti Cicilan &amp; Leasing), atau ubah menjadi Transfer Dompet jika pindah dana ke dompet sendiri.
                  </p>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  {accounts.length >= 2 && (
                    <button
                      type="button"
                      onClick={handleConvertInternalTransfers}
                      className="min-h-9 px-3 py-1 rounded-xl text-xs font-bold border"
                      style={{ backgroundColor: 'var(--sage-soft)', borderColor: 'var(--sage-600)', color: 'var(--text-primary)' }}
                    >
                      Ubah Otomatis Transfer Akun
                    </button>
                  )}
                  <button
                    type="button"
                    onClick={handleRemoveImportDuplicates}
                    className="min-h-9 px-3 py-1 rounded-xl text-xs font-bold border"
                    style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }}
                  >
                    Hapus Duplikat &amp; Bolak-Balik
                  </button>
                  <button
                    type="button"
                    onClick={() => setRows((prev) => prev.map((r) => ({ ...r, selected: true })))}
                    className="min-h-9 px-3 py-1 rounded-xl text-xs font-semibold border"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                  >
                    Pilih Semua
                  </button>
                  <button
                    type="button"
                    onClick={() => setRows([])}
                    className="min-h-9 px-3 py-1 rounded-xl text-xs font-semibold border"
                    style={{ backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }}
                  >
                    Kosongkan
                  </button>
                </div>
              </div>

              <div className="max-h-80 overflow-y-auto space-y-2.5 pr-1">
                {rows.map((row) => {
                  const rowCats = row.type === 'income' ? incomeCategories : expenseCategories;
                  return (
                    <div
                      key={row.id}
                      className="rounded-2xl p-3 border grid grid-cols-1 sm:grid-cols-12 gap-2.5 items-center"
                      style={{
                        backgroundColor: row.selected ? 'var(--bg-subtle)' : 'var(--bg-surface)',
                        borderColor: row.selected ? 'var(--sage-600)' : 'var(--border-subtle)',
                        opacity: row.selected ? 1 : 0.6
                      }}
                    >
                      <div className="sm:col-span-3 flex items-center gap-2">
                        <input
                          type="checkbox"
                          checked={row.selected}
                          onChange={(e) => updateRow(row.id, { selected: e.target.checked })}
                          aria-label={`Pilih mutasi ${row.note}`}
                          className="w-4 h-4 accent-[var(--sage-600)] shrink-0"
                        />
                        <input
                          type="date"
                          aria-label="Tanggal mutasi"
                          value={row.occurred_date}
                          onChange={(e) => updateRow(row.id, { occurred_date: e.target.value })}
                          className="w-full min-h-9 px-2 rounded-lg border text-xs font-semibold"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                        />
                      </div>

                      <div className="sm:col-span-2">
                        <select
                          aria-label="Tipe mutasi"
                          value={row.type}
                          onChange={(e) => updateRow(row.id, { type: e.target.value })}
                          className="w-full min-h-9 px-2 rounded-lg border text-xs font-bold"
                          style={{
                            backgroundColor: 'var(--bg-surface)',
                            borderColor: 'var(--border-subtle)',
                            color: row.type === 'income' ? 'var(--income)' : row.type === 'transfer' ? 'var(--sage-600)' : 'var(--danger-ink)'
                          }}
                        >
                          <option value="expense">Pengeluaran</option>
                          <option value="income">Pemasukan</option>
                          <option value="transfer">Transfer Dompet</option>
                        </select>
                      </div>

                      <div className="sm:col-span-3">
                        {row.type === 'transfer' ? (
                          <select
                            aria-label="Dompet tujuan transfer"
                            value={row.to_account_id || ''}
                            onChange={(e) => updateRow(row.id, { to_account_id: e.target.value })}
                            className="w-full min-h-9 px-2 rounded-lg border text-xs font-semibold"
                            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                          >
                            {accountGroups.map((g) => {
                              const targets = g.accounts.filter((a) => a.id !== sourceAccountId);
                              if (targets.length === 0) return null;
                              return (
                                <optgroup key={g.owner} label={`Dompet ${g.owner}`}>
                                  {targets.map((acc) => (
                                    <option key={acc.id} value={acc.id}>
                                      Ke: {formatAccountOptionLabel(acc, { includeBalance: false })}
                                    </option>
                                  ))}
                                </optgroup>
                              );
                            })}
                          </select>
                        ) : (
                          <select
                            aria-label="Kategori mutasi"
                            value={row.category}
                            onChange={(e) => updateRow(row.id, { category: e.target.value })}
                            className="w-full min-h-9 px-2 rounded-lg border text-xs font-semibold"
                            style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                          >
                            {rowCats.map((cat) => (
                              <option key={cat} value={cat}>{cat}</option>
                            ))}
                          </select>
                        )}
                      </div>

                      <div className="sm:col-span-2">
                        <input
                          type="number"
                          min="1"
                          step="any"
                          aria-label="Nominal mutasi"
                          value={row.amount}
                          onChange={(e) => updateRow(row.id, { amount: Number(e.target.value) || 0 })}
                          className="w-full min-h-9 px-2.5 rounded-lg border text-xs font-bold tabular-nums"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                        />
                      </div>

                      <div className="sm:col-span-2 flex items-center gap-1.5">
                        <input
                          type="text"
                          aria-label="Catatan mutasi"
                          value={row.note}
                          onChange={(e) => updateRow(row.id, { note: e.target.value })}
                          className="w-full min-h-9 px-2 rounded-lg border text-xs"
                          style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
                        />
                        {row.isDuplicate && (
                          <span
                            className="px-1.5 py-0.5 rounded text-[10px] font-bold shrink-0"
                            style={{ backgroundColor: 'var(--warning-bg)', color: 'var(--warning-ink)' }}
                            title="Transaksi dengan tanggal dan nominal sama sudah tercatat"
                          >
                            Duplikat
                          </span>
                        )}
                        <button
                          type="button"
                          onClick={() => removeRow(row.id)}
                          aria-label="Hapus baris mutasi ini"
                          className="w-8 h-8 rounded-lg flex items-center justify-center shrink-0"
                          style={{ color: 'var(--danger-ink)' }}
                        >
                          <TrashIcon size={14} />
                        </button>
                      </div>
                    </div>
                  );
                })}
              </div>

              {/* Summary Footer before Confirming */}
              <div
                className="rounded-2xl p-3.5 border flex flex-wrap items-center justify-between gap-3 text-xs font-semibold tabular-nums"
                style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
              >
                <div className="flex flex-wrap items-center gap-3">
                  <span style={{ color: 'var(--income)' }}>
                    Uang Masuk CR ({summaryStats.incomeCount}): +{formatRp(summaryStats.income)}
                  </span>
                  <span style={{ color: 'var(--danger-ink)' }}>
                    Uang Keluar DB ({summaryStats.expenseCount}): -{formatRp(summaryStats.expense)}
                  </span>
                  {summaryStats.transfer > 0 && (
                    <span style={{ color: 'var(--sage-600)' }}>
                      Transfer Internal ({summaryStats.transferCount}): {formatRp(summaryStats.transfer)}
                    </span>
                  )}
                </div>
                <span style={{ color: 'var(--text-secondary)' }}>
                  {updateAccountBalance ? 'Saldo dompet akan disesuaikan' : 'Hanya catat riwayat (saldo hari ini tetap)'}
                </span>
              </div>
            </div>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2.5 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 px-4 py-2.5 rounded-xl text-sm font-semibold border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-primary)' }}
            >
              Batal
            </button>
            <motion.button
              type="button"
              whileTap={{ scale: 0.97 }}
              disabled={submitting || selectedRows.length === 0}
              onClick={handleConfirmImport}
              className="min-h-11 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-opacity disabled:opacity-50"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {submitting ? 'Mengimpor...' : `Impor ${selectedRows.length} Mutasi ke RUMY WALLET`}
            </motion.button>
          </div>
        </div>
      )}
    </Modal>
  );
}
