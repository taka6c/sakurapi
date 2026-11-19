import {
  db,
  newId,
  nowIso,
  getTodayDateString,
  getCurrentMonthString,
  setSetting,
  withTransaction
} from './db.js';

function shiftDays(dateStr, deltaDays) {
  const d = new Date(`${dateStr}T12:00:00Z`);
  d.setUTCDate(d.getUTCDate() + deltaDays);
  return d.toISOString().slice(0, 10);
}

function shiftMonths(monthStr, deltaMonths) {
  const [y, m] = monthStr.split('-').map(Number);
  const d = new Date(Date.UTC(y, m - 1 + deltaMonths, 1));
  return `${d.getUTCFullYear()}-${String(d.getUTCMonth() + 1).padStart(2, '0')}`;
}

export function loadDemoDataset() {
  const now = nowIso();
  const today = getTodayDateString();
  const currentMonth = getCurrentMonthString();

  withTransaction(() => {
    // Clear previous demo rows first so loading twice never duplicates
    clearDemoDatasetInternal();

    const accBca = newId();
    const accMandiri = newId();
    const accGopay = newId();
    const accSeabank = newId();
    const accCash = newId();
    const accCc = newId();

    const insertAcc = db.prepare(`
      INSERT INTO accounts (id, name, provider, type, balance, credit_limit, color_theme, note, sort_order, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    insertAcc.run(accBca, 'BCA Tahapan', 'BCA', 'bank', 18450000, 0, 'bca', 'Rekening gaji utama', 1, now, now);
    insertAcc.run(accSeabank, 'SeaBank Tabungan', 'SeaBank', 'savings', 24600000, 0, 'seabank', 'Dana cadangan harian', 2, now, now);
    insertAcc.run(accMandiri, 'Livin Mandiri', 'Mandiri', 'bank', 7250000, 0, 'mandiri', 'Operasional bulanan', 3, now, now);
    insertAcc.run(accGopay, 'GoPay Dompet', 'GoPay', 'ewallet', 1480000, 0, 'gopay', 'Transport dan jajan harian', 4, now, now);
    insertAcc.run(accCash, 'Dompet Tunai', 'Tunai', 'cash', 650000, 0, 'sage', 'Uang tunai harian', 5, now, now);
    insertAcc.run(accCc, 'Kartu Kredit BCA', 'BCA Card', 'credit', -1350000, 15000000, 'credit', 'Tagihan belanja bulanan', 6, now, now);

    const goalEmergency = newId();
    const goalTravel = newId();
    const goalDevice = newId();

    const insertGoal = db.prepare(`
      INSERT INTO goals (id, name, icon, color, target_amount, saved_amount, deadline, priority, status, note, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 1, ?, ?)
    `);

    insertGoal.run(goalEmergency, 'Dana Darurat 6 Bulan', 'shield', 'danger', 45000000, 24600000, shiftDays(today, 240), 'tinggi', 'active', 'Target 6x pengeluaran pokok', now, now);
    insertGoal.run(goalTravel, 'Liburan Keluarga Jogja', 'plane', 'sky', 8500000, 3900000, shiftDays(today, 110), 'sedang', 'active', 'Tiket kereta, hotel, kuliner', now, now);
    insertGoal.run(goalDevice, 'Upgrade Laptop Kerja', 'laptop', 'sage', 16000000, 6400000, shiftDays(today, 175), 'sedang', 'active', 'Untuk produktivitas desain & coding', now, now);

    const insertBudget = db.prepare(`
      INSERT INTO budgets (id, month, category, amount_limit, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, 1, ?, ?)
      ON CONFLICT(month, category) DO UPDATE SET amount_limit = excluded.amount_limit, is_demo = 1, updated_at = excluded.updated_at
    `);

    const budgetPairs = [
      ['Makan & Minum', 2400000],
      ['Transportasi', 900000],
      ['Tagihan & Listrik', 1800000],
      ['Belanja Harian', 1500000],
      ['Kesehatan', 600000],
      ['Hiburan', 750000]
    ];
    for (const [cat, limit] of budgetPairs) {
      insertBudget.run(newId(), currentMonth, cat, limit, now, now);
    }

    const insertTx = db.prepare(`
      INSERT INTO transactions (id, type, amount, category, account_id, to_account_id, goal_id, note, occurred_at, occurred_date, sync_status, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 1, ?, ?)
    `);

    const sampleTxs = [
      ['income', 14500000, 'Gaji & Bonus', accBca, null, null, 'Gaji bulanan bersih', shiftDays(today, -14), '09:00:00'],
      ['expense', 950000, 'Tagihan & Listrik', accMandiri, null, null, 'Token listrik & internet rumah', shiftDays(today, -12), '11:20:00'],
      ['savings', 2000000, 'Tabungan Target', accBca, null, goalEmergency, 'Setoran rutin dana darurat', shiftDays(today, -11), '10:05:00'],
      ['expense', 145000, 'Makan & Minum', accGopay, null, null, 'Makan siang tim kantor', shiftDays(today, -9), '13:15:00'],
      ['expense', 220000, 'Belanja Harian', accCc, null, null, 'Kebutuhan dapur mingguan', shiftDays(today, -7), '18:40:00'],
      ['expense', 85000, 'Transportasi', accGopay, null, null, 'Isi saldo e-toll & parkir', shiftDays(today, -5), '08:30:00'],
      ['expense', 180000, 'Hiburan', accMandiri, null, null, 'Nonton bioskop akhir pekan', shiftDays(today, -3), '19:30:00'],
      ['transfer', 500000, 'Transfer Saldo', accBca, accGopay, null, 'Top up saldo GoPay mingguan', shiftDays(today, -2), '09:10:00'],
      ['expense', 110000, 'Makan & Minum', accGopay, null, null, 'Belanja kopi & sarapan', shiftDays(today, -1), '08:45:00'],
      ['expense', 48000, 'Makan & Minum', accGopay, null, null, 'Warteg & es teh siang', today, '12:15:00'],
      ['expense', 37000, 'Transportasi', accCash, null, null, 'Ojek & parkir stasiun', today, '08:15:00']
    ];

    // Add older months so the 6-month cashflow chart shows meaningful history
    for (let i = 1; i <= 4; i++) {
      const m = shiftMonths(currentMonth, -i);
      const d1 = `${m}-05`;
      const d2 = `${m}-14`;
      const d3 = `${m}-22`;
      sampleTxs.push(
        ['income', 13800000 + i * 200000, 'Gaji & Bonus', accBca, null, null, `Gaji bulan ${m}`, d1, '09:00:00'],
        ['expense', 4200000 + i * 180000, 'Belanja Harian', accMandiri, null, null, `Belanja rumah ${m}`, d2, '15:00:00'],
        ['expense', 1850000, 'Tagihan & Listrik', accMandiri, null, null, `Tagihan rutin ${m}`, d3, '11:00:00']
      );
    }

    for (const [type, amount, category, accountId, toAccountId, goalId, note, d, time] of sampleTxs) {
      insertTx.run(newId(), type, amount, category, accountId, toAccountId, goalId, note, `${d}T${time}+07:00`, d, now, now);
    }

    setSetting('daily_budget_limit', '150000');
    setSetting('demo_mode', 'true');
  });
}

function clearDemoDatasetInternal() {
  db.prepare('DELETE FROM transactions WHERE is_demo = 1').run();
  db.prepare('DELETE FROM budgets WHERE is_demo = 1').run();
  db.prepare('DELETE FROM goals WHERE is_demo = 1').run();
  db.prepare('DELETE FROM accounts WHERE is_demo = 1').run();
  setSetting('demo_mode', 'false');
}

export function clearDemoDataset() {
  withTransaction(() => {
    clearDemoDatasetInternal();
  });
}
