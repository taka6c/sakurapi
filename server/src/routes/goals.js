import { Router } from 'express';
import {
  db,
  newId,
  nowIso,
  getTodayDateString,
  applyTransactionBalance,
  withTransaction
} from '../db.js';
import { goalSchema, goalUpdateSchema, goalContributeSchema } from '../validators.js';
import { triggerAutoSync } from '../sheetsSync.js';

const router = Router();

function computeGoalsSummary(goals) {
  const activeGoals = goals.filter((g) => g.status !== 'archived');
  let totalSaved = 0;
  let totalTarget = 0;

  for (const g of activeGoals) {
    totalSaved += Number(g.saved_amount || 0);
    totalTarget += Number(g.target_amount || 0);
  }

  return {
    totalSaved,
    totalTarget,
    remaining: Math.max(0, totalTarget - totalSaved),
    overallPercent: totalTarget > 0 ? Math.min(100, Math.round((totalSaved / totalTarget) * 100)) : 0,
    counts: {
      active: goals.filter((g) => g.status === 'active').length,
      completed: goals.filter((g) => g.status === 'completed').length,
      archived: goals.filter((g) => g.status === 'archived').length
    }
  };
}

router.get('/', (req, res) => {
  const allGoals = db.prepare(`
    SELECT * FROM goals
    ORDER BY
      CASE priority WHEN 'tinggi' THEN 1 WHEN 'sedang' THEN 2 ELSE 3 END ASC,
      created_at DESC
  `).all();

  const today = getTodayDateString();
  const enriched = allGoals.map((g) => {
    const target = Number(g.target_amount || 0);
    const saved = Number(g.saved_amount || 0);
    const percent = target > 0 ? Math.min(100, Math.round((saved / target) * 100)) : 0;
    let daysLeft = null;
    if (g.deadline && /^\d{4}-\d{2}-\d{2}$/.test(g.deadline)) {
      const diffMs = new Date(`${g.deadline}T00:00:00Z`) - new Date(`${today}T00:00:00Z`);
      daysLeft = Math.ceil(diffMs / 86400000);
    }
    return {
      ...g,
      percent,
      remaining: Math.max(0, target - saved),
      days_left: daysLeft
    };
  });

  const statusFilter = req.query.status;
  const filtered = statusFilter && ['active', 'completed', 'archived'].includes(String(statusFilter))
    ? enriched.filter((g) => g.status === String(statusFilter))
    : enriched;

  res.json({
    goals: filtered,
    summary: computeGoalsSummary(enriched)
  });
});

router.post('/', (req, res, next) => {
  try {
    const parsed = goalSchema.parse(req.body);
    const now = nowIso();
    const id = newId();
    const status = parsed.status === 'archived'
      ? 'archived'
      : parsed.saved_amount >= parsed.target_amount
        ? 'completed'
        : 'active';

    db.prepare(`
      INSERT INTO goals (id, name, icon, color, target_amount, saved_amount, deadline, priority, status, note, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      parsed.name,
      parsed.icon,
      parsed.color,
      parsed.target_amount,
      parsed.saved_amount,
      parsed.deadline,
      parsed.priority,
      status,
      parsed.note,
      now,
      now
    );

    const goal = db.prepare('SELECT * FROM goals WHERE id = ?').get(id);
    triggerAutoSync();
    res.status(201).json({ goal });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', (req, res, next) => {
  try {
    const existing = db.prepare('SELECT * FROM goals WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Target tabungan tidak ditemukan.' });
    }
    const parsed = goalUpdateSchema.parse(req.body);
    const now = nowIso();

    const nextTarget = parsed.target_amount ?? existing.target_amount;
    const nextSaved = parsed.saved_amount ?? existing.saved_amount;
    let nextStatus = parsed.status ?? existing.status;
    if (nextStatus !== 'archived') {
      nextStatus = nextSaved >= nextTarget ? 'completed' : 'active';
    }

    db.prepare(`
      UPDATE goals SET
        name = ?, icon = ?, color = ?, target_amount = ?, saved_amount = ?,
        deadline = ?, priority = ?, status = ?, note = ?, updated_at = ?
      WHERE id = ?
    `).run(
      parsed.name ?? existing.name,
      parsed.icon ?? existing.icon,
      parsed.color ?? existing.color,
      nextTarget,
      nextSaved,
      parsed.deadline ?? existing.deadline,
      parsed.priority ?? existing.priority,
      nextStatus,
      parsed.note ?? existing.note,
      now,
      existing.id
    );

    const goal = db.prepare('SELECT * FROM goals WHERE id = ?').get(existing.id);
    triggerAutoSync();
    res.json({ goal });
  } catch (err) {
    next(err);
  }
});

router.post('/:id/contribute', (req, res, next) => {
  try {
    const goal = db.prepare('SELECT * FROM goals WHERE id = ?').get(req.params.id);
    if (!goal) {
      return res.status(404).json({ error: 'Target tabungan tidak ditemukan.' });
    }
    const parsed = goalContributeSchema.parse(req.body);
    const account = db.prepare('SELECT id FROM accounts WHERE id = ?').get(parsed.account_id);
    if (!account) {
      return res.status(400).json({ error: 'Dompet sumber dana tidak ditemukan.' });
    }

    const now = nowIso();
    const occurredDate = parsed.occurred_date || getTodayDateString();
    const tx = {
      id: newId(),
      type: 'savings',
      amount: parsed.amount,
      category: 'Tabungan Target',
      account_id: parsed.account_id,
      to_account_id: null,
      goal_id: goal.id,
      note: parsed.note || `Setoran ke ${goal.name}`,
      occurred_at: `${occurredDate}T${now.slice(11)}`,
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

    const updatedGoal = db.prepare('SELECT * FROM goals WHERE id = ?').get(goal.id);
    triggerAutoSync();
    res.status(201).json({ goal: updatedGoal, transaction: tx });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM goals WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Target tabungan tidak ditemukan.' });
  }

  withTransaction(() => {
    db.prepare('UPDATE transactions SET goal_id = NULL WHERE goal_id = ?').run(existing.id);
    db.prepare('DELETE FROM goals WHERE id = ?').run(existing.id);
  });

  triggerAutoSync();
  res.json({ deletedId: existing.id });
});

export default router;
