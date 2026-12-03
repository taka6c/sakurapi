import { Router } from 'express';
import {
  db,
  newId,
  nowIso,
  getTodayDateString,
  getDailyBudgetStatus,
  applyTransactionBalance,
  withTransaction
} from '../db.js';
import { transactionSchema } from '../validators.js';
import { triggerAutoSync } from '../sheetsSync.js';

const router = Router();

function enrichTransactions(rows) {
  const accounts = db.prepare('SELECT id, name, owner, color_theme, type FROM accounts').all();
  const goals = db.prepare('SELECT id, name FROM goals').all();
  const accMap = new Map(accounts.map((a) => [a.id, a]));
  const goalMap = new Map(goals.map((g) => [g.id, g.name]));

  return rows.map((tx) => ({
    ...tx,
    account_name: accMap.get(tx.account_id)?.name || 'Dompet dihapus',
    account_owner: accMap.get(tx.account_id)?.owner || '',
    account_color: accMap.get(tx.account_id)?.color_theme || 'sage',
    to_account_name: tx.to_account_id ? (accMap.get(tx.to_account_id)?.name || 'Dompet dihapus') : null,
    to_account_owner: tx.to_account_id ? (accMap.get(tx.to_account_id)?.owner || '') : '',
    goal_name: tx.goal_id ? (goalMap.get(tx.goal_id) || 'Target dihapus') : null
  }));
}

router.get('/', (req, res) => {
  const { month, type, category, account_id, search, limit } = req.query;
  const clauses = [];
  const params = [];

  if (month && /^\d{4}-\d{2}$/.test(String(month))) {
    clauses.push("substr(occurred_date, 1, 7) = ?");
    params.push(String(month));
  }
  if (type && ['expense', 'income', 'transfer', 'savings'].includes(String(type))) {
    clauses.push('type = ?');
    params.push(String(type));
  }
  if (category) {
    clauses.push('category = ?');
    params.push(String(category));
  }
  if (account_id) {
    clauses.push('(account_id = ? OR to_account_id = ?)');
    params.push(String(account_id), String(account_id));
  }
  if (search && String(search).trim()) {
    const q = `%${String(search).trim().toLowerCase()}%`;
    clauses.push('(LOWER(category) LIKE ? OR LOWER(note) LIKE ?)');
    params.push(q, q);
  }

  const where = clauses.length > 0 ? `WHERE ${clauses.join(' AND ')}` : '';
  const maxRows = Math.min(500, Math.max(1, Number(limit) || 200));
  const rows = db.prepare(`
    SELECT * FROM transactions
    ${where}
    ORDER BY occurred_date DESC, occurred_at DESC
    LIMIT ?
  `).all(...params, maxRows);

  res.json({
    transactions: enrichTransactions(rows),
    dailyBudget: getDailyBudgetStatus()
  });
});

router.post('/', (req, res, next) => {
  try {
    const parsed = transactionSchema.parse(req.body);
    const sourceAcc = db.prepare('SELECT id FROM accounts WHERE id = ?').get(parsed.account_id);
    if (!sourceAcc) {
      return res.status(400).json({ error: 'Dompet sumber tidak ditemukan.' });
    }
    if (parsed.type === 'transfer') {
      const targetAcc = db.prepare('SELECT id FROM accounts WHERE id = ?').get(parsed.to_account_id);
      if (!targetAcc) {
        return res.status(400).json({ error: 'Dompet tujuan transfer tidak ditemukan.' });
      }
    }
    if (parsed.type === 'savings') {
      const targetGoal = db.prepare('SELECT id FROM goals WHERE id = ?').get(parsed.goal_id);
      if (!targetGoal) {
        return res.status(400).json({ error: 'Target tabungan tidak ditemukan.' });
      }
    }

    const now = nowIso();
    const today = getTodayDateString();
    const occurredDate = parsed.occurred_date || (parsed.occurred_at ? parsed.occurred_at.slice(0, 10) : today);
    const timePart = new Intl.DateTimeFormat('en-GB', {
      timeZone: 'Asia/Jakarta',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }).format(new Date());
    const occurredAt = parsed.occurred_at || `${occurredDate}T${timePart}+07:00`;
    const beforeDaily = getDailyBudgetStatus(today);

    const tx = {
      id: newId(),
      type: parsed.type,
      amount: parsed.amount,
      category: parsed.category,
      account_id: parsed.account_id,
      to_account_id: parsed.type === 'transfer' ? parsed.to_account_id : null,
      goal_id: parsed.type === 'savings' ? parsed.goal_id : null,
      note: parsed.note || '',
      occurred_at: occurredAt,
      occurred_date: occurredDate,
      sync_status: 'pending',
      created_at: now,
      updated_at: now
    };

    withTransaction(() => {
      db.prepare(`
        INSERT INTO transactions (
          id, type, amount, category, account_id, to_account_id, goal_id,
          note, occurred_at, occurred_date, sync_status, is_demo, created_at, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
      `).run(
        tx.id, tx.type, tx.amount, tx.category, tx.account_id, tx.to_account_id,
        tx.goal_id, tx.note, tx.occurred_at, tx.occurred_date, tx.sync_status, tx.created_at, tx.updated_at
      );
      applyTransactionBalance(tx, 1);
    });

    const dailyBudget = getDailyBudgetStatus(today);
    let alarmTriggered = false;
    let warning80Triggered = false;

    if (tx.type === 'expense' && occurredDate === today && dailyBudget.limit > 0 && dailyBudget.alarmEnabled && !dailyBudget.isMutedToday) {
      if (dailyBudget.spent >= dailyBudget.limit) {
        alarmTriggered = true;
        db.prepare(`
          INSERT INTO alarm_logs (id, triggered_date, daily_limit, spent_amount, transaction_id, acknowledged, created_at)
          VALUES (?, ?, ?, ?, ?, 0, ?)
        `).run(newId(), today, dailyBudget.limit, dailyBudget.spent, tx.id, nowIso());
      } else if (dailyBudget.warning80Enabled && beforeDaily.percent < 80 && dailyBudget.percent >= 80) {
        warning80Triggered = true;
      }
    }

    const createdRow = db.prepare('SELECT * FROM transactions WHERE id = ?').get(tx.id);
    triggerAutoSync();

    res.status(201).json({
      transaction: enrichTransactions([createdRow])[0],
      dailyBudget: {
        ...dailyBudget,
        alarmTriggered,
        warning80Triggered
      }
    });
  } catch (err) {
    next(err);
  }
});

router.post('/batch', (req, res, next) => {
  try {
    const items = Array.isArray(req.body?.items) ? req.body.items : [];
    const updateAccountBalance = Boolean(req.body?.updateAccountBalance);
    if (items.length === 0) {
      return res.status(400).json({ error: 'Tidak ada baris mutasi yang dipilih untuk diimpor.' });
    }

    const now = nowIso();
    const today = getTodayDateString();
    const insertStmt = db.prepare(`
      INSERT INTO transactions (
        id, type, amount, category, account_id, to_account_id, goal_id,
        note, occurred_at, occurred_date, sync_status, is_demo, created_at, updated_at
      ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'pending', 0, ?, ?)
    `);

    let importedCount = 0;
    withTransaction(() => {
      for (const raw of items) {
        const parsed = transactionSchema.parse(raw);
        const occurredDate = parsed.occurred_date || today;
        const tx = {
          id: newId(),
          type: parsed.type,
          amount: parsed.amount,
          category: parsed.category,
          account_id: parsed.account_id,
          to_account_id: parsed.type === 'transfer' ? parsed.to_account_id : null,
          goal_id: parsed.type === 'savings' ? parsed.goal_id : null,
          note: parsed.note || '',
          occurred_at: `${occurredDate}T12:00:00.000Z`,
          occurred_date: occurredDate,
          created_at: now,
          updated_at: now
        };
        insertStmt.run(
          tx.id, tx.type, tx.amount, tx.category, tx.account_id, tx.to_account_id,
          tx.goal_id, tx.note, tx.occurred_at, tx.occurred_date, tx.created_at, tx.updated_at
        );
        if (updateAccountBalance) {
          applyTransactionBalance(tx, 1);
        }
        importedCount += 1;
      }
    });

    triggerAutoSync();
    res.status(201).json({
      ok: true,
      importedCount,
      dailyBudget: getDailyBudgetStatus(today)
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', (req, res, next) => {
  try {
    const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
    }
    const parsed = transactionSchema.parse(req.body);
    const now = nowIso();
    const today = getTodayDateString();
    const occurredDate = parsed.occurred_date || existing.occurred_date;
    const occurredAt = parsed.occurred_at || (
      occurredDate !== existing.occurred_date
        ? `${occurredDate}T${existing.occurred_at.slice(11) || '12:00:00+07:00'}`
        : existing.occurred_at
    );

    const updatedTx = {
      ...existing,
      type: parsed.type,
      amount: parsed.amount,
      category: parsed.category,
      account_id: parsed.account_id,
      to_account_id: parsed.type === 'transfer' ? parsed.to_account_id : null,
      goal_id: parsed.type === 'savings' ? parsed.goal_id : null,
      note: parsed.note ?? existing.note,
      occurred_at: occurredAt,
      occurred_date: occurredDate,
      sync_status: 'pending',
      updated_at: now
    };

    withTransaction(() => {
      applyTransactionBalance(existing, -1);
      db.prepare(`
        UPDATE transactions SET
          type = ?, amount = ?, category = ?, account_id = ?, to_account_id = ?,
          goal_id = ?, note = ?, occurred_at = ?, occurred_date = ?, sync_status = 'pending', updated_at = ?
        WHERE id = ?
      `).run(
        updatedTx.type, updatedTx.amount, updatedTx.category, updatedTx.account_id,
        updatedTx.to_account_id, updatedTx.goal_id, updatedTx.note,
        updatedTx.occurred_at, updatedTx.occurred_date, updatedTx.updated_at, existing.id
      );
      applyTransactionBalance(updatedTx, 1);
    });

    const dailyBudget = getDailyBudgetStatus(today);
    const alarmTriggered =
      updatedTx.type === 'expense' &&
      occurredDate === today &&
      dailyBudget.limit > 0 &&
      dailyBudget.alarmEnabled &&
      !dailyBudget.isMutedToday &&
      dailyBudget.spent >= dailyBudget.limit;

    if (alarmTriggered) {
      db.prepare(`
        INSERT INTO alarm_logs (id, triggered_date, daily_limit, spent_amount, transaction_id, acknowledged, created_at)
        VALUES (?, ?, ?, ?, ?, 0, ?)
      `).run(newId(), today, dailyBudget.limit, dailyBudget.spent, updatedTx.id, nowIso());
    }

    const saved = db.prepare('SELECT * FROM transactions WHERE id = ?').get(existing.id);
    triggerAutoSync();

    res.json({
      transaction: enrichTransactions([saved])[0],
      dailyBudget: {
        ...dailyBudget,
        alarmTriggered,
        warning80Triggered: false
      }
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM transactions WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Transaksi tidak ditemukan.' });
  }

  withTransaction(() => {
    applyTransactionBalance(existing, -1);
    db.prepare('DELETE FROM transactions WHERE id = ?').run(existing.id);
  });

  triggerAutoSync();
  res.json({
    deletedId: existing.id,
    dailyBudget: getDailyBudgetStatus()
  });
});

export default router;
