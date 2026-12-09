import { useState, useEffect } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import {
  formatAccountOptionLabel,
  getExpenseCategories,
  getIncomeCategories,
  formatRp,
  getTodayDate,
  groupAccountsByOwner
} from '../lib/formatters.js';
import { unlockAudio } from '../lib/alarmAudio.js';
import { TransferIcon, PlusIcon } from './Icons.jsx';
import { Modal } from './StateViews.jsx';

const QUICK_CHIPS = [10000, 25000, 50000, 100000];
const FEE_CHIPS = [0, 1000, 2500, 6500];

const CALC_KEYS = [
  ['7', '8', '9', '/'],
  ['4', '5', '6', '*'],
  ['1', '2', '3', '-'],
  ['0', '000', 'BACK', '+']
];

const OP_DISPLAY = { '/': '÷', '*': '×', '-': '-', '+': '+' };

function evaluateMoneyExpression(raw) {
  const cleaned = String(raw || '')
    .replace(/×|x|X/g, '*')
    .replace(/÷|:/g, '/')
    .replace(/,/g, '.')
    .replace(/\b(\d{1,3}(?:\.\d{3})+)\b/g, (m) => m.replace(/\./g, ''))
    .replace(/\s+/g, '');

  if (!cleaned) return { value: 0, isExpression: false, valid: false };

  const hasOperator = /[+\-*/()]/.test(cleaned.slice(1));
  if (!/^[0-9+\-*/().]+$/.test(cleaned)) {
    return { value: 0, isExpression: hasOperator, valid: false };
  }

  // Tokenize numbers and operators
  const tokens = [];
  let i = 0;
  while (i < cleaned.length) {
    const ch = cleaned[i];
    if ((ch >= '0' && ch <= '9') || ch === '.') {
      let numStr = '';
      let dotCount = 0;
      while (i < cleaned.length && ((cleaned[i] >= '0' && cleaned[i] <= '9') || cleaned[i] === '.')) {
        if (cleaned[i] === '.') dotCount += 1;
        if (dotCount > 1) return { value: 0, isExpression: hasOperator, valid: false };
        numStr += cleaned[i];
        i += 1;
      }
      tokens.push({ type: 'num', val: Number(numStr) });
    } else if ('+-*/()'.includes(ch)) {
      tokens.push({ type: 'op', val: ch });
      i += 1;
    } else {
      return { value: 0, isExpression: hasOperator, valid: false };
    }
  }

  let pos = 0;
  function peek() {
    return tokens[pos];
  }
  function consume() {
    const t = tokens[pos];
    pos += 1;
    return t;
  }

  function parseExpression() {
    let left = parseTerm();
    while (peek() && peek().type === 'op' && (peek().val === '+' || peek().val === '-')) {
      const op = consume().val;
      const right = parseTerm();
      left = op === '+' ? left + right : left - right;
    }
    return left;
  }

  function parseTerm() {
    let left = parseFactor();
    while (peek() && peek().type === 'op' && (peek().val === '*' || peek().val === '/')) {
      const op = consume().val;
      const right = parseFactor();
      if (op === '/' && right === 0) throw new Error('DIV_ZERO');
      left = op === '*' ? left * right : left / right;
    }
    return left;
  }

  function parseFactor() {
    const t = peek();
    if (!t) throw new Error('UNEXPECTED_END');
    if (t.type === 'op' && (t.val === '+' || t.val === '-')) {
      consume();
      const val = parseFactor();
      return t.val === '-' ? -val : val;
    }
    if (t.type === 'op' && t.val === '(') {
      consume();
      const val = parseExpression();
      if (!peek() || peek().val !== ')') throw new Error('UNCLOSED_PAREN');
      consume();
      return val;
    }
    if (t.type === 'num') {
      consume();
      return t.val;
    }
    throw new Error('BAD_TOKEN');
  }

  try {
    const result = parseExpression();
    if (pos !== tokens.length || !Number.isFinite(result)) {
      return { value: 0, isExpression: hasOperator, valid: false };
    }
    return {
      value: Math.max(0, Math.round(result)),
      isExpression: hasOperator,
      valid: result > 0
    };
  } catch {
    return { value: 0, isExpression: hasOperator, valid: false };
  }
}

export default function QuickLogModal({
  open,
  initialType = 'expense',
  defaultAccountId = '',
  editingTx = null,
  accounts = [],
  dailyBudget,
  settings = {},
  onAddCustomCategory,
  onClose,
  onSubmit
}) {
  const expenseCategories = getExpenseCategories(settings);
  const incomeCategories = getIncomeCategories(settings);
  const accountGroups = groupAccountsByOwner(accounts, settings);

  const [type, setType] = useState(initialType);
  const [amount, setAmount] = useState('');
  const [transferFee, setTransferFee] = useState('0');
  const [category, setCategory] = useState(expenseCategories[0]);
  const [accountId, setAccountId] = useState('');
  const [toAccountId, setToAccountId] = useState('');
  const [occurredDate, setOccurredDate] = useState(getTodayDate());
  const [note, setNote] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [streakCount, setStreakCount] = useState(0);

  // Inline custom category state
  const [addingCat, setAddingCat] = useState(false);
  const [newCatName, setNewCatName] = useState('');

  // Receipt auto-scan state
  const [scanningReceipt, setScanningReceipt] = useState(false);
  const [scanStatus, setScanStatus] = useState('');
  const [receiptPreview, setReceiptPreview] = useState('');

  // Compact money calculator toggle
  const [showCalculator, setShowCalculator] = useState(false);

  useEffect(() => {
    if (!open) return;
    setError('');
    setStreakCount(0);
    setAddingCat(false);
    setNewCatName('');
    setTransferFee('0');
    setScanningReceipt(false);
    setScanStatus('');
    setReceiptPreview('');
    setShowCalculator(false);

    const expCats = getExpenseCategories(settings);
    const incCats = getIncomeCategories(settings);

    if (editingTx) {
      setType(editingTx.type === 'savings' ? 'expense' : editingTx.type);
      setAmount(String(editingTx.amount));
      setCategory(editingTx.category);
      setAccountId(editingTx.account_id || accounts[0]?.id || '');
      const fallbackTarget = accounts.find((a) => a.id !== (editingTx.account_id || accounts[0]?.id))?.id || '';
      setToAccountId(editingTx.to_account_id || fallbackTarget);
      setOccurredDate(editingTx.occurred_date || getTodayDate());
      setNote(editingTx.note || '');
    } else {
      const nextType = initialType || 'expense';
      setType(nextType);
      setAmount('');
      setCategory(nextType === 'income' ? incCats[0] : nextType === 'transfer' ? 'Transfer Saldo' : expCats[0]);
      const preferredId = defaultAccountId && accounts.some((a) => a.id === defaultAccountId)
        ? defaultAccountId
        : (accounts[0]?.id || '');
      const secondId = accounts.find((a) => a.id !== preferredId)?.id || preferredId;
      setAccountId(preferredId);
      setToAccountId(secondId);
      setOccurredDate(getTodayDate());
      setNote('');
    }
  }, [open, initialType, editingTx, defaultAccountId]);

  function handleTypeChange(nextType) {
    setType(nextType);
    setAddingCat(false);
    setError('');
    if (nextType === 'income') {
      setCategory(incomeCategories[0]);
    } else if (nextType === 'transfer') {
      setCategory('Transfer Saldo');
      if (toAccountId === accountId && accounts.length > 1) {
        const other = accounts.find((a) => a.id !== accountId);
        if (other) setToAccountId(other.id);
      }
    } else {
      setCategory(expenseCategories[0]);
    }
  }

  function handleSourceAccountChange(nextId) {
    setAccountId(nextId);
    if (type === 'transfer' && nextId === toAccountId && accounts.length > 1) {
      const other = accounts.find((a) => a.id !== nextId);
      if (other) setToAccountId(other.id);
    }
  }

  function handleSwapWallets() {
    if (!accountId || !toAccountId || accountId === toAccountId) return;
    const prevSource = accountId;
    setAccountId(toAccountId);
    setToAccountId(prevSource);
  }

  function addChip(chip) {
    const currentEval = evaluateMoneyExpression(amount);
    const current = currentEval.valid ? currentEval.value : (Number(amount) || 0);
    setAmount(String(current + chip));
  }

  function handleCalcKey(key) {
    if (key === 'CLEAR') {
      setAmount('');
      return;
    }
    if (key === 'BACK') {
      setAmount((prev) => String(prev || '').slice(0, -1));
      return;
    }
    if (key === 'EVAL') {
      const evaluated = evaluateMoneyExpression(amount);
      if (evaluated.valid) {
        setAmount(String(evaluated.value));
      }
      return;
    }
    setAmount((prev) => {
      const str = String(prev || '');
      const isOp = ['+', '-', '*', '/'].includes(key);
      if (isOp) {
        if (!str) return '';
        if (/[+\-*/]$/.test(str)) {
          return `${str.slice(0, -1)}${key}`;
        }
      }
      return `${str}${key}`;
    });
  }

  async function handleSaveInlineCategory() {
    const clean = newCatName.trim();
    if (!clean) return;
    if (onAddCustomCategory) {
      await onAddCustomCategory(clean, type === 'income' ? 'income' : 'expense');
    }
    setCategory(clean);
    setNewCatName('');
    setAddingCat(false);
  }

  async function handleReceiptUpload(e) {
    const file = e.target.files?.[0];
    if (!file) return;
    setError('');
    setScanningReceipt(true);
    setScanStatus('Membaca struk pembelanjaan...');
    setReceiptPreview(URL.createObjectURL(file));

    try {
      const savedGeminiKey = localStorage.getItem('sakurapi_gemini_key') || '';
      const { scanReceiptImage } = await import('../lib/mutationParser.js');
      const result = await scanReceiptImage(file, {
        apiKey: savedGeminiKey,
        settings,
        onProgress: setScanStatus
      });
      if (result.amount > 0) setAmount(String(result.amount));
      if (result.occurred_date) setOccurredDate(result.occurred_date);
      if (result.category) setCategory(result.category);
      if (result.note) setNote(result.note);
      setScanStatus(
        result.amount > 0
          ? `Struk terbaca: ${result.note} (${formatRp(result.amount)}). Silakan periksa lalu simpan.`
          : 'Teks struk dibaca, silakan lengkapi nominal total belanja.'
      );
    } catch (err) {
      setError(err?.message || 'Gagal memindai struk pembelanjaan.');
      setScanStatus('');
    } finally {
      setScanningReceipt(false);
    }
  }

  const calcResult = evaluateMoneyExpression(amount);
  const parsedAmount = calcResult.valid ? calcResult.value : 0;
  const parsedFee = type === 'transfer' ? Math.max(0, Number(transferFee) || 0) : 0;
  const today = getTodayDate();
  const showDailyImpact =
    type === 'expense' &&
    occurredDate === today &&
    dailyBudget &&
    dailyBudget.limit > 0 &&
    parsedAmount > 0;

  const existingContribution = editingTx && editingTx.type === 'expense' && editingTx.occurred_date === today
    ? Number(editingTx.amount || 0)
    : 0;
  const projectedDailySpent = showDailyImpact
    ? Math.max(0, Number(dailyBudget.spent || 0) - existingContribution + parsedAmount)
    : 0;
  const willExceedDaily = showDailyImpact && projectedDailySpent >= dailyBudget.limit;

  const sourceAccObj = accounts.find((a) => a.id === accountId);
  const targetAccObj = accounts.find((a) => a.id === toAccountId);

  async function submitTransferOrTx({ keepOpen = false } = {}) {
    setError('');
    unlockAudio();

    if (accounts.length === 0) {
      setError('Buat minimal satu dompet terlebih dahulu sebelum mencatat transaksi.');
      return;
    }
    if (type === 'transfer' && accounts.length < 2) {
      setError('Tambahkan minimal 2 dompet untuk melakukan transfer antar dompet.');
      return;
    }
    if (parsedAmount <= 0) {
      setError('Masukkan nominal lebih dari Rp 0.');
      return;
    }
    if (!accountId) {
      setError('Pilih dompet sumber dana.');
      return;
    }
    if (type === 'transfer' && (!toAccountId || toAccountId === accountId)) {
      setError('Pilih dompet tujuan yang berbeda dari dompet asal agar dana tidak terhitung ganda.');
      return;
    }

    setSubmitting(true);
    try {
      await onSubmit(
        {
          type,
          amount: parsedAmount,
          category: type === 'transfer' ? 'Transfer Saldo' : category,
          account_id: accountId,
          to_account_id: type === 'transfer' ? toAccountId : null,
          occurred_date: occurredDate,
          note: note.trim(),
          transfer_fee: parsedFee
        },
        editingTx?.id || null
      );

      if (keepOpen && type === 'transfer' && !editingTx) {
        setStreakCount((c) => c + 1);
        setAmount('');
        setTransferFee('0');
        setNote('');
      } else {
        onClose();
      }
    } catch (err) {
      setError(err?.message || 'Gagal menyimpan transaksi.');
    } finally {
      setSubmitting(false);
    }
  }

  function handleFormSubmit(e) {
    e.preventDefault();
    submitTransferOrTx({ keepOpen: false });
  }

  const categories = type === 'income' ? incomeCategories : expenseCategories;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingTx ? 'Ubah Transaksi' : 'Catat Transaksi'}
      subtitle="Saldo dompet dan Google Spreadsheet otomatis diperbarui."
    >
      {accounts.length === 0 ? (
        <div
          className="rounded-2xl p-4 border text-sm"
          style={{ backgroundColor: 'var(--warning-bg)', borderColor: 'var(--warning)', color: 'var(--warning-ink)' }}
        >
          Anda belum memiliki dompet atau rekening. Tutup jendela ini lalu tekan tombol + di kartu dompet untuk menambahkan dompet pertama.
        </div>
      ) : (
        <form onSubmit={handleFormSubmit} className="space-y-4">
          {/* Segmented Type Selector */}
          <div
            className="grid grid-cols-3 gap-1.5 p-1 rounded-2xl border"
            style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            role="group"
            aria-label="Jenis transaksi"
          >
            {[
              { id: 'expense', label: 'Pengeluaran' },
              { id: 'income', label: 'Pemasukan' },
              { id: 'transfer', label: 'Transfer Dompet' }
            ].map((item) => {
              const active = type === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => handleTypeChange(item.id)}
                  className="relative min-h-11 rounded-xl text-xs sm:text-sm font-semibold transition-colors"
                  style={{
                    color: active ? '#FFFFFF' : 'var(--text-secondary)'
                  }}
                >
                  {active && (
                    <motion.span
                      layoutId="tx-type-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 30 }}
                      className="absolute inset-0 rounded-xl"
                      style={{ backgroundColor: 'var(--sage-btn)' }}
                      aria-hidden="true"
                    />
                  )}
                  <span className="relative z-10">{item.label}</span>
                </button>
              );
            })}
          </div>

          {streakCount > 0 && type === 'transfer' && (
            <motion.div
              initial={{ opacity: 0, y: -6 }}
              animate={{ opacity: 1, y: 0 }}
              className="rounded-2xl px-3.5 py-2.5 text-xs font-semibold border flex items-center justify-between"
              style={{ backgroundColor: 'var(--income-bg)', borderColor: 'var(--income)', color: 'var(--income)' }}
            >
              <span>{streakCount}x transfer beruntun berhasil dicatat tanpa menggandakan total dana.</span>
              <span>Silakan lanjut transfer berikutnya</span>
            </motion.div>
          )}

          {type === 'expense' && !editingTx && (
            <div
              className="rounded-2xl p-3 border space-y-2"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <div className="min-w-0">
                  <p className="text-xs font-bold" style={{ color: 'var(--text-primary)' }}>
                    Auto-Scan Struk Pembelanjaan
                  </p>
                  <p className="text-[11px]" style={{ color: 'var(--text-secondary)' }}>
                    Foto struk Alfamart, Indomaret, SPBU, atau Kopi untuk isi nominal &amp; kategori otomatis
                  </p>
                </div>
                <label
                  htmlFor="quick-receipt-scan"
                  className="min-h-9 px-3 py-1.5 rounded-xl text-xs font-bold text-white inline-flex items-center gap-1.5 shrink-0"
                  style={{ backgroundColor: 'var(--sage-btn)' }}
                >
                  <span>{scanningReceipt ? 'Memindai...' : 'Scan Struk'}</span>
                  <input
                    id="quick-receipt-scan"
                    type="file"
                    accept="image/*"
                    capture="environment"
                    onChange={handleReceiptUpload}
                    disabled={scanningReceipt}
                    className="sr-only"
                  />
                </label>
              </div>
              {scanStatus && (
                <p className="text-[11px] font-medium" style={{ color: 'var(--sage-600)' }}>
                  {scanStatus}
                </p>
              )}
              {receiptPreview && (
                <details className="text-[11px]">
                  <summary className="font-semibold" style={{ color: 'var(--text-secondary)' }}>
                    Lihat foto struk
                  </summary>
                  <img
                    src={receiptPreview}
                    alt="Pratinjau struk belanja"
                    width={240}
                    height={320}
                    className="mt-2 max-h-40 w-auto rounded-lg border object-contain"
                  />
                </details>
              )}
            </div>
          )}

          <div>
            <div className="flex items-center justify-between gap-2 mb-1.5">
              <label htmlFor="tx-amount" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                {type === 'transfer' ? 'Nominal Transfer Antar Dompet (Rp)' : 'Nominal (Rupiah) / Bisa Ketik Rumus'}
              </label>
              <button
                type="button"
                onClick={() => setShowCalculator((v) => !v)}
                aria-expanded={showCalculator}
                className="min-h-8 px-2.5 py-1 rounded-lg text-[11px] font-bold border transition-colors"
                style={{
                  backgroundColor: showCalculator ? 'var(--sage-soft)' : 'var(--bg-subtle)',
                  borderColor: showCalculator ? 'var(--sage-btn)' : 'var(--border-subtle)',
                  color: showCalculator ? 'var(--text-primary)' : 'var(--text-secondary)'
                }}
              >
                {showCalculator ? 'Tutup Kalkulator' : 'Kalkulator'}
              </button>
            </div>
            <input
              id="tx-amount"
              type="text"
              required
              inputMode="decimal"
              autoComplete="off"
              placeholder="Contoh: 45000 atau 25000+15000*2"
              value={amount}
              onChange={(e) => setAmount(e.target.value)}
              className="w-full min-h-12 px-4 rounded-xl border text-lg font-display font-bold tabular-nums"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            />

            {calcResult.isExpression && (
              <div
                className="mt-2 rounded-xl px-3 py-2 border flex items-center justify-between gap-2 text-xs"
                style={{
                  backgroundColor: calcResult.valid ? 'var(--sage-soft)' : 'var(--warning-bg)',
                  borderColor: calcResult.valid ? 'var(--sage-600)' : 'var(--warning)',
                  color: 'var(--text-primary)'
                }}
              >
                <span className="font-semibold tabular-nums">
                  {calcResult.valid
                    ? `Hasil hitung: ${formatRp(calcResult.value)}`
                    : 'Lanjutkan rumus (contoh: 25000+15000)'}
                </span>
                {calcResult.valid && (
                  <button
                    type="button"
                    onClick={() => handleCalcKey('EVAL')}
                    className="min-h-7 px-2.5 py-0.5 rounded-lg text-[11px] font-bold text-white shrink-0"
                    style={{ backgroundColor: 'var(--sage-btn)' }}
                  >
                    = Pakai Hasil
                  </button>
                )}
              </div>
            )}

            <AnimatePresence initial={false}>
              {showCalculator && (
                <motion.div
                  initial={{ opacity: 0, height: 0 }}
                  animate={{ opacity: 1, height: 'auto' }}
                  exit={{ opacity: 0, height: 0 }}
                  transition={{ duration: 0.18 }}
                  className="overflow-hidden"
                >
                  <div
                    className="mt-2.5 p-2.5 rounded-2xl border space-y-2"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                  >
                    <div className="grid grid-cols-4 gap-1.5">
                      {CALC_KEYS.flat().map((key) => {
                        const isOp = ['+', '-', '*', '/'].includes(key);
                        const isBack = key === 'BACK';
                        const label = isBack ? '⌫' : OP_DISPLAY[key] || key;
                        return (
                          <button
                            key={key}
                            type="button"
                            onClick={() => handleCalcKey(key)}
                            className="min-h-10 rounded-xl border text-sm font-display font-bold tabular-nums transition-colors active:scale-95"
                            style={{
                              backgroundColor: isOp ? 'var(--sage-soft)' : 'var(--bg-surface)',
                              borderColor: isOp ? 'var(--sage-600)' : 'var(--border-subtle)',
                              color: isOp ? 'var(--sage-700)' : 'var(--text-primary)'
                            }}
                          >
                            {label}
                          </button>
                        );
                      })}
                    </div>
                    <div className="grid grid-cols-4 gap-1.5">
                      <button
                        type="button"
                        onClick={() => handleCalcKey('CLEAR')}
                        className="min-h-10 rounded-xl border text-xs font-bold transition-colors active:scale-95"
                        style={{
                          backgroundColor: 'var(--danger-bg)',
                          borderColor: 'var(--danger)',
                          color: 'var(--danger-ink)'
                        }}
                      >
                        C
                      </button>
                      <button
                        type="button"
                        onClick={() => handleCalcKey('EVAL')}
                        className="col-span-3 min-h-10 rounded-xl text-xs font-bold text-white transition-colors active:scale-95"
                        style={{ backgroundColor: 'var(--sage-btn)' }}
                      >
                        = Hitung Total {calcResult.valid ? `(${formatRp(calcResult.value)})` : ''}
                      </button>
                    </div>
                  </div>
                </motion.div>
              )}
            </AnimatePresence>

            <div className="flex flex-wrap gap-2 mt-2">
              {QUICK_CHIPS.map((chip) => (
                <motion.button
                  key={chip}
                  type="button"
                  whileTap={{ scale: 0.94 }}
                  onClick={() => addChip(chip)}
                  className="min-h-9 px-3 py-1 rounded-xl text-xs font-semibold border transition-colors"
                  style={{
                    backgroundColor: 'var(--bg-subtle)',
                    borderColor: 'var(--border-subtle)',
                    color: 'var(--text-primary)'
                  }}
                >
                  +{chip / 1000}rb
                </motion.button>
              ))}
            </div>
          </div>

          {showDailyImpact && (
            <div
              className="rounded-2xl px-3.5 py-2.5 text-xs border font-medium tabular-nums"
              style={
                willExceedDaily
                  ? { backgroundColor: 'var(--danger-bg)', borderColor: 'var(--danger)', color: 'var(--danger-ink)' }
                  : { backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)', color: 'var(--text-secondary)' }
              }
            >
              {willExceedDaily
                ? `Peringatan: Total belanja hari ini menjadi ${formatRp(projectedDailySpent)} dari batas ${formatRp(dailyBudget.limit)}. Alarm batas harian akan berbunyi.`
                : `Estimasi belanja hari ini setelah dicatat: ${formatRp(projectedDailySpent)} / ${formatRp(dailyBudget.limit)}.`}
            </div>
          )}

          {type === 'transfer' ? (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-11 gap-2.5 items-end">
                <div className="sm:col-span-5">
                  <label htmlFor="tx-account" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                    Dari Dompet Asal
                  </label>
                  <select
                    id="tx-account"
                    value={accountId}
                    onChange={(e) => handleSourceAccountChange(e.target.value)}
                    className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)'
                    }}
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

                <div className="sm:col-span-1 flex justify-center">
                  <motion.button
                    type="button"
                    whileHover={{ rotate: 180 }}
                    whileTap={{ scale: 0.9 }}
                    onClick={handleSwapWallets}
                    disabled={accounts.length < 2}
                    aria-label="Tukar posisi dompet asal dan tujuan"
                    title="Tukar posisi dompet"
                    className="min-w-11 min-h-11 rounded-xl border flex items-center justify-center"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--sage-600)'
                    }}
                  >
                    <TransferIcon size={16} />
                  </motion.button>
                </div>

                <div className="sm:col-span-5">
                  <label htmlFor="tx-to-account" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                    Ke Dompet Tujuan
                  </label>
                  <select
                    id="tx-to-account"
                    value={toAccountId}
                    onChange={(e) => setToAccountId(e.target.value)}
                    className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)'
                    }}
                  >
                    {accountGroups.map((g) => (
                      <optgroup key={g.owner} label={`Dompet ${g.owner}`}>
                        {g.accounts.map((acc) => (
                          <option key={acc.id} value={acc.id} disabled={acc.id === accountId}>
                            {formatAccountOptionLabel(acc)}{acc.id === accountId ? ' - [Dompet Asal]' : ''}
                          </option>
                        ))}
                      </optgroup>
                    ))}
                  </select>
                </div>
              </div>

              {!editingTx && (
                <div>
                  <label htmlFor="tx-fee" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                    Biaya Admin Bank / Top Up (Opsional, Rp 0 jika gratis)
                  </label>
                  <div className="flex flex-wrap items-center gap-2">
                    <input
                      id="tx-fee"
                      type="number"
                      min="0"
                      step="any"
                      inputMode="numeric"
                      value={transferFee}
                      onChange={(e) => setTransferFee(e.target.value)}
                      className="w-36 min-h-10 px-3 rounded-xl border text-sm font-bold tabular-nums"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)'
                      }}
                    />
                    {FEE_CHIPS.map((fee) => (
                      <button
                        key={fee}
                        type="button"
                        onClick={() => setTransferFee(String(fee))}
                        className="min-h-9 px-2.5 py-1 rounded-xl text-xs font-semibold border"
                        style={{
                          backgroundColor: Number(transferFee) === fee ? 'var(--sage-soft)' : 'var(--bg-subtle)',
                          borderColor: Number(transferFee) === fee ? 'var(--sage-600)' : 'var(--border-subtle)',
                          color: 'var(--text-primary)'
                        }}
                      >
                        {fee === 0 ? 'Gratis' : `Rp ${fee.toLocaleString('id-ID')}`}
                      </button>
                    ))}
                  </div>
                </div>
              )}

              {/* Live Anti-Double Balance Preview */}
              {sourceAccObj && targetAccObj && sourceAccObj.id !== targetAccObj.id && (
                <div
                  className="rounded-2xl p-3.5 border text-xs space-y-2"
                  style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                >
                  <div className="flex items-center justify-between gap-2 font-semibold">
                    <span style={{ color: 'var(--text-secondary)' }}>Simulasi Perpindahan Saldo (Anti-Double)</span>
                    <span className="px-2 py-0.5 rounded-md text-[11px]" style={{ backgroundColor: 'var(--sage-soft)', color: 'var(--sage-600)' }}>
                      Mutasi Internal
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                      <p className="font-bold truncate" style={{ color: 'var(--text-primary)' }}>{sourceAccObj.name}</p>
                      <p className="tabular-nums mt-0.5" style={{ color: 'var(--danger-ink)' }}>
                        {formatRp(sourceAccObj.balance)} -&gt; {formatRp(Number(sourceAccObj.balance) - parsedAmount - parsedFee)}
                      </p>
                    </div>
                    <div className="rounded-xl p-2.5 border" style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}>
                      <p className="font-bold truncate" style={{ color: 'var(--text-primary)' }}>{targetAccObj.name}</p>
                      <p className="tabular-nums mt-0.5" style={{ color: 'var(--income)' }}>
                        {formatRp(targetAccObj.balance)} -&gt; {formatRp(Number(targetAccObj.balance) + parsedAmount)}
                      </p>
                    </div>
                  </div>
                  <p className="text-[11px] leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
                    Nominal transfer hanya memindahkan saldo antar dompet. Total Kekayaan Bersih, Pemasukan, dan Pengeluaran Anda tidak akan bertambah ganda.
                  </p>
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label htmlFor="tx-account" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                    {type === 'income' ? 'Masuk ke Dompet' : 'Bayar Pakai Dompet'}
                  </label>
                  <select
                    id="tx-account"
                    value={accountId}
                    onChange={(e) => setAccountId(e.target.value)}
                    className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)'
                    }}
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
                  <div className="flex items-center justify-between mb-1.5">
                    <label htmlFor="tx-category" className="block text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
                      Kategori
                    </label>
                    <button
                      type="button"
                      onClick={() => setAddingCat((v) => !v)}
                      className="text-xs font-bold flex items-center gap-1"
                      style={{ color: 'var(--sage-600)' }}
                    >
                      <PlusIcon size={13} />
                      <span>{addingCat ? 'Tutup' : 'Kategori Baru'}</span>
                    </button>
                  </div>
                  <select
                    id="tx-category"
                    value={category}
                    onChange={(e) => setCategory(e.target.value)}
                    className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                    style={{
                      backgroundColor: 'var(--bg-subtle)',
                      borderColor: 'var(--border-subtle)',
                      color: 'var(--text-primary)'
                    }}
                  >
                    {categories.map((cat) => (
                      <option key={cat} value={cat}>{cat}</option>
                    ))}
                  </select>
                </div>
              </div>

              <AnimatePresence>
                {addingCat && (
                  <motion.div
                    initial={{ opacity: 0, height: 0 }}
                    animate={{ opacity: 1, height: 'auto' }}
                    exit={{ opacity: 0, height: 0 }}
                    className="rounded-2xl p-3 border flex flex-wrap items-center gap-2"
                    style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
                  >
                    <label htmlFor="new-inline-cat" className="sr-only">Nama kategori baru</label>
                    <input
                      id="new-inline-cat"
                      type="text"
                      maxLength={50}
                      placeholder={type === 'income' ? 'Contoh: Komisi Proyek' : 'Contoh: Cicilan Motor Leasing'}
                      value={newCatName}
                      onChange={(e) => setNewCatName(e.target.value)}
                      className="flex-1 min-w-[180px] min-h-10 px-3 rounded-xl border text-xs font-medium"
                      style={{
                        backgroundColor: 'var(--bg-surface)',
                        borderColor: 'var(--border-subtle)',
                        color: 'var(--text-primary)'
                      }}
                    />
                    <button
                      type="button"
                      onClick={handleSaveInlineCategory}
                      className="min-h-10 px-3.5 py-1.5 rounded-xl text-xs font-bold text-white"
                      style={{ backgroundColor: 'var(--sage-btn)' }}
                    >
                      Simpan & Pilih
                    </button>
                  </motion.div>
                )}
              </AnimatePresence>
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div>
              <label htmlFor="tx-date" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Tanggal Transaksi
              </label>
              <input
                id="tx-date"
                type="date"
                value={occurredDate}
                onChange={(e) => setOccurredDate(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm font-medium"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              />
            </div>

            <div>
              <label htmlFor="tx-note" className="block text-xs font-semibold mb-1.5" style={{ color: 'var(--text-secondary)' }}>
                Catatan (Opsional)
              </label>
              <input
                id="tx-note"
                type="text"
                maxLength={160}
                placeholder={type === 'transfer' ? 'Contoh: Top up saldo GoPay dari BCA' : 'Contoh: Angsuran leasing ke-5'}
                value={note}
                onChange={(e) => setNote(e.target.value)}
                className="w-full min-h-11 px-3.5 rounded-xl border text-sm"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              />
            </div>
          </div>

          {error && (
            <p role="alert" className="text-xs font-semibold" style={{ color: 'var(--danger-ink)' }}>
              {error}
            </p>
          )}

          <div className="flex flex-wrap items-center justify-end gap-2 pt-2">
            <button
              type="button"
              onClick={onClose}
              className="min-h-11 px-4 py-2.5 rounded-xl text-sm font-semibold border"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              {streakCount > 0 ? 'Selesai' : 'Batal'}
            </button>

            {type === 'transfer' && !editingTx && accounts.length >= 2 && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.96 }}
                disabled={submitting}
                onClick={() => submitTransferOrTx({ keepOpen: true })}
                className="min-h-11 px-4 py-2.5 rounded-xl text-xs sm:text-sm font-bold border transition-opacity disabled:opacity-60"
                style={{
                  backgroundColor: 'var(--sage-soft)',
                  borderColor: 'var(--sage-600)',
                  color: 'var(--text-primary)'
                }}
              >
                {submitting ? 'Menyimpan...' : 'Simpan & Transfer Lagi'}
              </motion.button>
            )}

            <motion.button
              type="submit"
              whileTap={{ scale: 0.97 }}
              disabled={submitting}
              className="min-h-11 px-5 py-2.5 rounded-xl text-sm font-bold text-white transition-opacity disabled:opacity-60"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {submitting ? 'Menyimpan...' : editingTx ? 'Simpan Perubahan' : 'Simpan Transaksi'}
            </motion.button>
          </div>
        </form>
      )}
    </Modal>
  );
}
