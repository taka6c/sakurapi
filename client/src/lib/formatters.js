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

export function getTodayDate() {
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

export function getCurrentMonth() {
  return getTodayDate().slice(0, 7);
}

export function shiftMonth(monthStr, delta) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + delta, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function formatMonthLabel(monthStr) {
  if (!monthStr || !/^\d{4}-\d{2}$/.test(monthStr)) return monthStr || '';
  const [y, m] = monthStr.split('-').map(Number);
  return `${MONTHS_ID[m - 1] || m} ${y}`;
}

export function formatDateIndo(dateStr) {
  if (!dateStr) return '';
  const today = getTodayDate();
  if (dateStr === today) return 'Hari Ini';
  const d = new Date(`${dateStr}T12:00:00Z`);
  if (Number.isNaN(d.getTime())) return dateStr;
  return `${d.getUTCDate()} ${MONTHS_ID[d.getUTCMonth()].slice(0, 3)} ${d.getUTCFullYear()}`;
}

export function formatTimeShort(isoStr) {
  if (!isoStr || isoStr.length < 16) return '';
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
  bca: { label: 'Biru Bank (BCA)', bg: 'linear-gradient(135deg, #103263 0%, #1C4B8C 100%)', chip: '#9BC1F7' },
  mandiri: { label: 'Navy Emas (Mandiri)', bg: 'linear-gradient(135deg, #0D2647 0%, #193F6D 100%)', chip: '#E6BC53' },
  gopay: { label: 'Teal Dompet (GoPay)', bg: 'linear-gradient(135deg, #0A5B6E 0%, #0E788F 100%)', chip: '#7BE0F2' },
  ovo: { label: 'Ungu Dompet (OVO)', bg: 'linear-gradient(135deg, #3A2270 0%, #4F328F 100%)', chip: '#C3AEFA' },
  seabank: { label: 'Terakota (SeaBank)', bg: 'linear-gradient(135deg, #913316 0%, #B34520 100%)', chip: '#FFC2A8' },
  dana: { label: 'Biru Laut (DANA)', bg: 'linear-gradient(135deg, #0C4B8A 0%, #1665B5 100%)', chip: '#9ED0FF' },
  shopeepay: { label: 'Oranye (ShopeePay)', bg: 'linear-gradient(135deg, #A33215 0%, #D94823 100%)', chip: '#FFD1C2' },
  sage: { label: 'Hijau Saku (Tunai)', bg: 'linear-gradient(135deg, #274432 0%, #3A5F47 100%)', chip: '#A8D5B8' },
  credit: { label: 'Grafit Gelap (Kredit)', bg: 'linear-gradient(135deg, #1E2421 0%, #323C37 100%)', chip: '#CBD5CE' }
};

export const GOAL_ICONS = [
  { value: 'shield', label: 'Dana Darurat' },
  { value: 'plane', label: 'Liburan & Perjalanan' },
  { value: 'laptop', label: 'Perangkat & Kerja' },
  { value: 'home', label: 'Hunian & Rumah' },
  { value: 'education', label: 'Pendidikan' },
  { value: 'savings', label: 'Tabungan Umum' }
];
