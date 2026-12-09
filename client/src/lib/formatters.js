const MONTHS_ID = [
  'Januari', 'Februari', 'Maret', 'April', 'Mei', 'Juni',
  'Juli', 'Agustus', 'September', 'Oktober', 'November', 'Desember'
];

export function formatRp(value, { masked = false, signed = false } = {}) {
  if (masked) return 'Rp ••••••';
  const num = Number(value) || 0;
  const abs = Math.abs(Math.round(num));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  if (signed) {
    if (num > 0) return `+Rp ${formatted}`;
    if (num < 0) return `-Rp ${formatted}`;
  }
  return num < 0 ? `-Rp ${formatted}` : `Rp ${formatted}`;
}

export function formatPlainAmount(value, { masked = false, signed = false } = {}) {
  if (masked) return '••••••';
  const num = Number(value) || 0;
  const abs = Math.abs(Math.round(num));
  const formatted = new Intl.NumberFormat('id-ID').format(abs);
  if (signed) {
    if (num > 0) return `+${formatted}`;
    if (num < 0) return `-${formatted}`;
  }
  return num < 0 ? `-${formatted}` : formatted;
}

export function formatCompactRp(value, { masked = false } = {}) {
  if (masked) return 'Rp •••';
  const num = Number(value) || 0;
  const abs = Math.abs(num);
  const sign = num < 0 ? '-' : '';
  if (abs >= 1_000_000_000) {
    return `${sign}Rp ${(abs / 1_000_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')} M`;
  }
  if (abs >= 1_000_000) {
    return `${sign}Rp ${(abs / 1_000_000).toFixed(1).replace(/\.0$/, '').replace('.', ',')} Jt`;
  }
  if (abs >= 1_000) {
    return `${sign}Rp ${Math.round(abs / 1_000)} Rb`;
  }
  return `${sign}Rp ${Math.round(abs)}`;
}

const JAKARTA_TZ = 'Asia/Jakarta';

function formatJakartaParts(dateObj) {
  const parts = new Intl.DateTimeFormat('en-GB', {
    timeZone: JAKARTA_TZ,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).formatToParts(dateObj);
  const map = {};
  for (const p of parts) {
    if (p.type !== 'literal') map[p.type] = p.value;
  }
  const hour = map.hour === '24' ? '00' : (map.hour || '00');
  return {
    year: map.year,
    month: map.month,
    day: map.day,
    hour,
    minute: map.minute || '00',
    second: map.second || '00'
  };
}

export function getTodayDate() {
  try {
    const p = formatJakartaParts(new Date());
    return `${p.year}-${p.month}-${p.day}`;
  } catch {
    return new Date().toISOString().slice(0, 10);
  }
}

export function normalizeJakartaDate(rawValue, fallback = '') {
  if (rawValue === null || rawValue === undefined) return fallback;
  const raw = String(rawValue).trim();
  if (!raw) return fallback;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    return raw;
  }
  const slashYmd = raw.match(/^(\d{4})\/(\d{2})\/(\d{2})$/);
  if (slashYmd) {
    return `${slashYmd[1]}-${slashYmd[2]}-${slashYmd[3]}`;
  }
  const dmy = raw.match(/^(\d{2})[/-](\d{2})[/-](\d{4})$/);
  if (dmy) {
    return `${dmy[3]}-${dmy[2]}-${dmy[1]}`;
  }
  // Naive local timestamp without explicit timezone offset: keep its literal calendar date
  const naiveIso = raw.match(/^(\d{4}-\d{2}-\d{2})[T ]\d{2}:\d{2}/);
  if (naiveIso && !/(Z|[+-]\d{2}:?\d{2})$/i.test(raw)) {
    return naiveIso[1];
  }

  const parsed = new Date(raw);
  if (!Number.isNaN(parsed.getTime())) {
    try {
      const p = formatJakartaParts(parsed);
      return `${p.year}-${p.month}-${p.day}`;
    } catch {
      return parsed.toISOString().slice(0, 10);
    }
  }
  return /^\d{4}-\d{2}-\d{2}/.test(raw) ? raw.slice(0, 10) : fallback;
}

export function normalizeJakartaMonth(rawValue, fallback = '') {
  if (rawValue === null || rawValue === undefined) return fallback;
  const raw = String(rawValue).trim();
  if (!raw) return fallback;
  if (/^\d{4}-\d{2}$/.test(raw)) {
    return raw;
  }
  const slashYm = raw.match(/^(\d{4})\/(\d{2})$/);
  if (slashYm) {
    return `${slashYm[1]}-${slashYm[2]}`;
  }
  const normalizedDate = normalizeJakartaDate(raw, '');
  if (normalizedDate && /^\d{4}-\d{2}/.test(normalizedDate)) {
    return normalizedDate.slice(0, 7);
  }
  return fallback;
}

export function buildJakartaIso(dateStr, refDate = new Date()) {
  const cleanDate = normalizeJakartaDate(dateStr, getTodayDate());
  try {
    const p = formatJakartaParts(refDate instanceof Date ? refDate : new Date(refDate));
    return `${cleanDate}T${p.hour}:${p.minute}:${p.second}+07:00`;
  } catch {
    return `${cleanDate}T12:00:00+07:00`;
  }
}

export function getCurrentMonth() {
  return getTodayDate().slice(0, 7);
}

export function shiftMonth(monthStr, delta) {
  const clean = normalizeJakartaMonth(monthStr, getCurrentMonth());
  const [y, m] = clean.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthStr) {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
  const [y, m] = monthStr.split('-').map(Number);
  return `${MONTHS_ID[m - 1] || m} ${y}`;
}

export function formatDateIndo(dateStr) {
  const clean = normalizeJakartaDate(dateStr, '');
  if (!clean) return dateStr || '';
  const today = getTodayDate();
  if (clean === today) return 'Hari Ini';
  const d = new Date(`${clean}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return clean;
  return `${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
}

export function formatTimeShort(isoStr) {
  if (!isoStr || typeof isoStr !== 'string') return '';
  if (/(Z|[+-]\d{2}:?\d{2})$/i.test(isoStr)) {
    const parsed = new Date(isoStr);
    if (!Number.isNaN(parsed.getTime())) {
      try {
        const p = formatJakartaParts(parsed);
        return `${p.hour}:${p.minute}`;
      } catch {
        // fallback below
      }
    }
  }
  if (isoStr.length < 16) return '';
  return isoStr.slice(11, 16);
}

export const EXPENSE_CATEGORIES = [
  'Makan & Minum',
  'Ngopi & Jajan',
  'Bensin & BBM',
  'Rokok & Vape',
  'Parkir & Tol',
  'Pulsa & Kuota',
  'Transportasi',
  'Cicilan & Leasing',
  'Belanja Harian',
  'Tagihan & Listrik',
  'Rumah & Sewa',
  'Kesehatan',
  'Hiburan',
  'Pendidikan',
  'Lainnya'
];

export const INCOME_CATEGORIES = [
  'Gaji & Bonus',
  'Usaha & Freelance',
  'Bunga & Dividen',
  'Hadiah & Refund',
  'Pemasukan Lainnya'
];

export function getExpenseCategories(settings = {}) {
  const custom = Array.isArray(settings?.custom_expense_categories)
    ? settings.custom_expense_categories
    : [];
  const merged = [...EXPENSE_CATEGORIES];
  for (const item of custom) {
    const clean = String(item || '').trim();
    if (clean && !merged.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      merged.splice(merged.length - 1, 0, clean);
    }
  }
  return merged;
}

export function getIncomeCategories(settings = {}) {
  const custom = Array.isArray(settings?.custom_income_categories)
    ? settings.custom_income_categories
    : [];
  const merged = [...INCOME_CATEGORIES];
  for (const item of custom) {
    const clean = String(item || '').trim();
    if (clean && !merged.some((c) => c.toLowerCase() === clean.toLowerCase())) {
      merged.splice(merged.length - 1, 0, clean);
    }
  }
  return merged;
}

export const DEFAULT_WALLET_OWNERS = ['Taka', 'Salsa', 'Bersama'];

export const DEFAULT_OWNER_PHONES = {
  Taka: '0895378113246',
  Salsa: '082138624952'
};

export function getPhoneSearchVariants(phone = '') {
  const digits = String(phone || '').replace(/\D/g, '');
  if (digits.length < 8) return [];
  const local = digits.startsWith('62') ? digits.slice(2) : digits.startsWith('0') ? digits.slice(1) : digits;
  return [`0${local}`, local, `62${local}`];
}

export function detectOwnerByPhoneInText(text = '', settings = {}) {
  const cleanDigitsText = String(text || '').replace(/[\s\-+]/g, '');
  const phones = {
    ...DEFAULT_OWNER_PHONES,
    ...(settings?.owner_phones || {})
  };
  for (const [ownerName, phone] of Object.entries(phones)) {
    const variants = getPhoneSearchVariants(phone);
    if (variants.some((v) => cleanDigitsText.includes(v))) {
      return ownerName;
    }
  }
  return null;
}

export function getWalletOwners(settings = {}, accounts = []) {
  const configured = Array.isArray(settings?.wallet_owners) && settings.wallet_owners.length > 0
    ? settings.wallet_owners
    : DEFAULT_WALLET_OWNERS;
  const merged = [];
  for (const item of configured) {
    const clean = String(item || '').trim();
    if (clean && !merged.some((o) => o.toLowerCase() === clean.toLowerCase())) {
      merged.push(clean);
    }
  }
  for (const acc of accounts) {
    const owner = String(acc?.owner || '').trim();
    if (owner && !merged.some((o) => o.toLowerCase() === owner.toLowerCase())) {
      merged.push(owner);
    }
  }
  return merged.length > 0 ? merged : [...DEFAULT_WALLET_OWNERS];
}

export function getAccountOwner(acc, defaultOwner = 'Taka') {
  const explicit = String(acc?.owner || '').trim();
  if (explicit) return explicit;
  return defaultOwner;
}

export function formatAccountOptionLabel(acc, { includeBalance = true, masked = false, defaultOwner = 'Taka' } = {}) {
  if (!acc) return '';
  const owner = getAccountOwner(acc, defaultOwner);
  const baseName = acc.name || acc.provider || 'Dompet';
  const hasOwnerInName = baseName.toLowerCase().includes(owner.toLowerCase());
  const title = hasOwnerInName ? baseName : `[${owner}] ${baseName}`;
  if (!includeBalance) return title;
  return `${title} (${formatRp(acc.balance, { masked })})`;
}

export function groupAccountsByOwner(accounts = [], settings = {}) {
  const owners = getWalletOwners(settings, accounts);
  const fallbackOwner = owners[0] || 'Taka';
  const groups = new Map();
  for (const o of owners) {
    groups.set(o, []);
  }
  for (const acc of accounts) {
    const owner = getAccountOwner(acc, fallbackOwner);
    const matchedKey = Array.from(groups.keys()).find((k) => k.toLowerCase() === owner.toLowerCase()) || owner;
    if (!groups.has(matchedKey)) groups.set(matchedKey, []);
    groups.get(matchedKey).push(acc);
  }
  return Array.from(groups.entries())
    .filter(([, list]) => list.length > 0)
    .map(([owner, list]) => {
      let assets = 0;
      let liabilities = 0;
      let cashBalance = 0;
      for (const a of list) {
        const b = Number(a.balance || 0);
        if (b >= 0) assets += b;
        else liabilities += Math.abs(b);
        if (a.type === 'cash') cashBalance += b;
      }
      return {
        owner,
        accounts: list,
        totalAssets: assets,
        totalLiabilities: liabilities,
        netWorth: assets - liabilities,
        cashBalance
      };
    });
}

export const ACCOUNT_TYPES = [
  { value: 'bank', label: 'Rekening Bank' },
  { value: 'ewallet', label: 'Dompet Digital (E-Wallet)' },
  { value: 'savings', label: 'Tabungan / Deposito' },
  { value: 'cash', label: 'Uang Tunai' },
  { value: 'credit', label: 'Kartu Kredit' }
];

export const CARD_THEMES = {
  jago: { label: 'Kuning Cerah (Bank Jago)', bg: 'linear-gradient(135deg, #F59E0B 0%, #FBBF24 55%, #FCD34D 100%)', chip: '#1F2937', darkInk: true },
  bca_prioritas: { label: 'Hitam Platinum (BCA Prioritas)', bg: 'linear-gradient(145deg, #0E1015 0%, #1B1F27 52%, #0B0D11 100%)', chip: '#D4AF37' },
  bca: { label: 'Biru Bank (BCA)', bg: 'linear-gradient(135deg, #103263 0%, #1C4B8C 100%)', chip: '#9BC1F7' },
  mandiri: { label: 'Batik Emas (Mandiri)', bg: 'linear-gradient(135deg, #0D2647 0%, #2C3A52 55%, #193F6D 100%)', chip: '#E6BC53' },
  gopay: { label: 'Teal Dompet (GoPay)', bg: 'linear-gradient(135deg, #0A5B6E 0%, #0E788F 100%)', chip: '#7BE0F2' },
  ovo: { label: 'Ungu Dompet (OVO)', bg: 'linear-gradient(135deg, #3A2270 0%, #4F328F 100%)', chip: '#C3AEFA' },
  seabank: { label: 'Terakota (SeaBank)', bg: 'linear-gradient(135deg, #913316 0%, #B34520 100%)', chip: '#FFC2A8' },
  dana: { label: 'Biru Laut (DANA)', bg: 'linear-gradient(135deg, #0C4B8A 0%, #1665B5 100%)', chip: '#9ED0FF' },
  shopeepay: { label: 'Oranye (ShopeePay)', bg: 'linear-gradient(135deg, #A33215 0%, #D94823 100%)', chip: '#FFD1C2' },
  sage: { label: 'Hijau Saku (Tunai)', bg: 'linear-gradient(135deg, #274432 0%, #3A5F47 100%)', chip: '#A8D5B8' },
  credit: { label: 'Grafit Gelap (Kredit)', bg: 'linear-gradient(135deg, #1E2421 0%, #323C37 100%)', chip: '#CBD5CE' }
};

/**
 * Determine the visual artwork preset for a wallet account.
 */
export function resolveCardPreset(account = {}) {
  const rawTheme = String(account?.color_theme || '').trim().toLowerCase();
  const text = `${account?.name || ''} ${account?.provider || ''}`.toLowerCase();

  // Explicit user-selected custom visual preset takes priority unless overridden by keyword on default themes
  if (rawTheme === 'jago' || rawTheme === 'bca_prioritas') return rawTheme;
  if (text.includes('jago')) return 'jago';
  if (text.includes('prioritas') || text.includes('platinum')) return 'bca_prioritas';
  if (rawTheme && CARD_THEMES[rawTheme]) return rawTheme;
  if (text.includes('mandiri')) return 'mandiri';
  if (text.includes('bca')) return 'bca';
  if (text.includes('seabank')) return 'seabank';
  if (text.includes('gopay')) return 'gopay';
  if (text.includes('dana')) return 'dana';
  if (text.includes('ovo')) return 'ovo';
  if (text.includes('shopee')) return 'shopeepay';
  if (account?.type === 'credit') return 'credit';
  if (account?.type === 'cash') return 'sage';
  return 'bca';
}

/**
 * Compute Apple-Wallet-style monthly summary metrics:
 * remaining, startOfMonth, moneyIn, used, usedPercent.
 */
export function computeMonthlyWalletStats(accounts = [], transactions = [], targetMonth = getCurrentMonth(), { perSingleAccountId = null } = {}) {
  const cleanMonth = normalizeJakartaMonth(targetMonth, getCurrentMonth());
  const accList = Array.isArray(accounts) ? accounts : [];
  const accIds = new Set(accList.map((a) => a.id));

  const remaining = accList.reduce((sum, a) => sum + (Number(a?.balance) || 0), 0);

  let moneyIn = 0;
  let used = 0;
  for (const tx of transactions || []) {
    const txMonth = normalizeJakartaMonth(tx?.occurred_date, '');
    if (txMonth !== cleanMonth) continue;
    const amt = Math.max(0, Number(tx?.amount) || 0);
    if (!amt) continue;

    if (perSingleAccountId) {
      if (tx.type === 'income' && tx.account_id === perSingleAccountId) {
        moneyIn += amt;
      } else if (tx.type === 'transfer') {
        if (tx.to_account_id === perSingleAccountId) moneyIn += amt;
        if (tx.account_id === perSingleAccountId) used += amt;
      } else if (tx.account_id === perSingleAccountId) {
        used += amt;
      }
      continue;
    }

    const srcInScope = accIds.has(tx.account_id);
    const dstInScope = accIds.has(tx.to_account_id);

    if (tx.type === 'income' && srcInScope) {
      moneyIn += amt;
    } else if (tx.type === 'transfer') {
      // Only count cross-scope transfers as money in/out for filtered scope
      if (dstInScope && !srcInScope) moneyIn += amt;
      if (srcInScope && !dstInScope) used += amt;
    } else if (srcInScope) {
      used += amt;
    }
  }

  const startOfMonth = remaining - moneyIn + used;
  const denom = Math.max(0, startOfMonth) + moneyIn;
  const usedPercent = denom > 0 ? Math.min(999, Math.round((used / denom) * 100)) : (used > 0 ? 100 : 0);

  return {
    month: cleanMonth,
    remaining,
    startOfMonth,
    moneyIn,
    used,
    usedPercent
  };
}

export const GOAL_ICONS = [
  { value: 'shield', label: 'Dana Darurat' },
  { value: 'plane', label: 'Liburan & Perjalanan' },
  { value: 'laptop', label: 'Perangkat & Kerja' },
  { value: 'home', label: 'Hunian & Rumah' },
  { value: 'education', label: 'Pendidikan' },
  { value: 'savings', label: 'Tabungan Umum' }
];

export function exportTransactionsToCsv(transactions = [], filename = 'rumy-wallet-transaksi.csv') {
  const header = ['Tanggal', 'Waktu', 'Tipe', 'Kategori', 'Nominal (Rp)', 'Dompet', 'Dompet Tujuan', 'Target Tabungan', 'Catatan', 'Status Sync'];
  const escapeCell = (v) => {
    let s = String(v ?? '');
    if (/^[=+\-@\t\r]/.test(s)) {
      s = `'${s}`;
    }
    return /[",\r\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
  };
  const lines = [header.map(escapeCell).join(',')];
  for (const tx of transactions) {
    lines.push([
      tx.occurred_date,
      tx.occurred_at,
      tx.type,
      tx.category,
      Number(tx.amount),
      tx.account_name || '',
      tx.to_account_name || '',
      tx.goal_name || '',
      tx.note || '',
      tx.sync_status
    ].map(escapeCell).join(','));
  }
  const blob = new Blob(['\uFEFF' + lines.join('\r\n')], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}
