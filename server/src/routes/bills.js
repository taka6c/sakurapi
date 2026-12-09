import { Router } from 'express';
import {
  db,
  newId,
  nowIso,
  getTodayDateString,
  applyTransactionBalance,
  withTransaction
} from '../db.js';
import { triggerAutoSync } from '../sheetsSync.js';

const router = Router();

router.get('/', (_req, res) => {
  const today = getTodayDateString();
  const accounts = db.prepare('SELECT id, name, owner FROM accounts').all();
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const rows = db.prepare('SELECT * FROM bills ORDER BY CASE WHEN status = "paid" THEN 1 ELSE 0 END, due_date ASC').all();

  const bills = rows.map((b) => {
    const diffMs = b.due_date ? new Date(`${b.due_date}T00:00:00Z`) - new Date(`${today}T00:00:00Z`) : 0;
    const daysLeft = b.due_date ? Math.ceil(diffMs / 86400000) : 999;
    const acc = accMap.get(b.account_id);
    return {
      ...b,
      days_left: daysLeft,
      is_overdue: b.status !== 'paid' && daysLeft < 0,
      is_due_soon: b.status !== 'paid' && daysLeft >= 0 && daysLeft <= 5,
      account_name: acc ? acc.name : 'Pilih dompet',
      account_owner: acc?.owner || ''
    };
  });

  const unpaid = bills.filter((b) => b.status !== 'paid');
  res.json({
    bills,
    summary: {
      totalUnpaid: unpaid.reduce((s, b) => s + Number(b.amount || 0), 0),
      unpaidCount: unpaid.length,
      overdueCount: unpaid.filter((b) => b.is_overdue).length,
      dueSoonCount: unpaid.filter((b) => b.is_due_soon).length
    }
  });
});

router.post('/', (req, res) => {
  const name = String(req.body?.name || '').trim();
  const amount = Number(req.body?.amount) || 0;
  if (!name || amount <= 0) {
    return res.status(400).json({ error: 'Nama tagihan dan nominal lebih dari 0 wajib diisi.' });
  }
  const now = nowIso();
  const id = newId();
  const dueDate = req.body?.due_date || getTodayDateString();
  const category = String(req.body?.category || 'Cicilan & Leasing').trim();
  const accountId = String(req.body?.account_id || '').trim();
  const recurring = req.body?.recurring === 'once' ? 'once' : 'monthly';

  db.prepare(`
    INSERT INTO bills (id, name, amount, due_date, category, account_id, recurring, status, note, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, ?, ?, 'unpaid', ?, ?, ?)
  `).run(id, name, amount, dueDate, category, accountId, recurring, String(req.body?.note || '').trim(), now, now);

  const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(id);
  res.status(201).json({ bill });
});

router.post('/:id/pay', (req, res) => {
  const bill = db.prepare('SELECT * FROM bills WHERE id = ?').get(req.params.id);
  if (!bill) return res.status(404).json({ error: 'Tagihan tidak ditemukan.' });

  const payAccountId = String(req.body?.account_id || bill.account_id || '').trim();
  if (!payAccountId) return res.status(400).json({ error: 'Pilih dompet pembayaran terlebih dahulu.' });

  const now = nowIso();
  const today = getTodayDateString();
  const timePart = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'Asia/Jakarta',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23'
  }).format(new Date());
  const tx = {
    id: newId(),
    type: 'expense',
    amount: Number(bill.amount),
    category: bill.category || 'Cicilan & Leasing',
    account_id: payAccountId,
    to_account_id: null,
    goal_id: null,
    note: `Bayar ${bill.name}`,
    occurred_at: `${today}T${timePart}+07:00`,
    occurred_date: today
  };

  withTransaction(() => {
    db.prepare(`
      INSERT INTO transactions (id, type, amount, category, account_id, to_account_id, goal_id, note, occurred_at, occurred_date, sync_status, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, NULL, NULL, ?, ?, ?, 'pending', 0, ?, ?)
    `).run(tx.id, tx.type, tx.amount, tx.category, tx.account_id, tx.note, tx.occurred_at, tx.occurred_date, now, now);
    applyTransactionBalance(tx, 1);

    if (bill.recurring === 'monthly' && bill.due_date) {
      const d = new Date(`${bill.due_date}T12:00:00Z`);
      d.setUTCMonth(d.getUTCMonth() + 1);
      db.prepare('UPDATE bills SET due_date = ?, last_paid_date = ?, updated_at = ? WHERE id = ?')
        .run(d.toISOString().slice(0, 10), today, now, bill.id);
    } else {
      db.prepare("UPDATE bills SET status = 'paid', last_paid_date = ?, updated_at = ? WHERE id = ?")
        .run(today, now, bill.id);
    }
  });

  triggerAutoSync();
  res.json({ bill: db.prepare('SELECT * FROM bills WHERE id = ?').get(bill.id), transaction: tx });
});

router.delete('/:id', (req, res) => {
  db.prepare('DELETE FROM bills WHERE id = ?').run(req.params.id);
  res.json({ deletedId: req.params.id });
});

export default router;
