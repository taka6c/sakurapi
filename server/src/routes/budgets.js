import { Router } from 'express';
import {
  db,
  newId,
  nowIso,
  getCurrentMonthString,
  getDailyBudgetStatus
} from '../db.js';
import { budgetSchema } from '../validators.js';
import { triggerAutoSync } from '../sheetsSync.js';

const router = Router();

router.get('/', (req, res) => {
  const month = req.query.month && /^\d{4}-\d{2}$/.test(String(req.query.month))
    ? String(req.query.month)
    : getCurrentMonthString();

  const budgets = db.prepare('SELECT * FROM budgets WHERE month = ? ORDER BY amount_limit DESC').all(month);
  const spendRows = db.prepare(`
    SELECT category, COALESCE(SUM(amount), 0) AS spent
    FROM transactions
    WHERE type = 'expense' AND substr(occurred_date, 1, 7) = ?
    GROUP BY category
  `).all(month);

  const spendMap = new Map(spendRows.map((r) => [r.category, Number(r.spent || 0)]));
  let totalSpentAllCategories = 0;
  for (const r of spendRows) {
    totalSpentAllCategories += Number(r.spent || 0);
  }

  let totalBudget = 0;
  let totalSpentBudgeted = 0;

  const categories = budgets.map((b) => {
    const spent = spendMap.get(b.category) || 0;
    const limit = Number(b.amount_limit);
    totalBudget += limit;
    totalSpentBudgeted += spent;
    const remaining = limit - spent;
    const percent = limit > 0 ? Math.round((spent / limit) * 100) : 0;
    return {
      ...b,
      spent,
      remaining,
      percent,
      status: percent >= 100 ? 'exceeded' : percent >= 80 ? 'warning' : 'safe'
    };
  });

  const unbudgetedCategories = spendRows
    .filter((r) => !budgets.some((b) => b.category === r.category))
    .map((r) => ({
      category: r.category,
      spent: Number(r.spent || 0)
    }));

  const overallPercent = totalBudget > 0 ? Math.round((totalSpentBudgeted / totalBudget) * 100) : 0;

  res.json({
    month,
    overview: {
      totalBudget,
      totalSpent: totalSpentBudgeted,
      totalSpentAllCategories,
      remaining: totalBudget - totalSpentBudgeted,
      percent: overallPercent
    },
    categories,
    unbudgetedCategories,
    dailyBudget: getDailyBudgetStatus()
  });
});

router.post('/', (req, res, next) => {
  try {
    const parsed = budgetSchema.parse(req.body);
    const now = nowIso();
    const id = newId();

    db.prepare(`
      INSERT INTO budgets (id, month, category, amount_limit, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, 0, ?, ?)
      ON CONFLICT(month, category) DO UPDATE SET
        amount_limit = excluded.amount_limit,
        is_demo = 0,
        updated_at = excluded.updated_at
    `).run(id, parsed.month, parsed.category, parsed.amount_limit, now, now);

    const saved = db.prepare('SELECT * FROM budgets WHERE month = ? AND category = ?').get(parsed.month, parsed.category);
    triggerAutoSync();
    res.status(201).json({ budget: saved });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', (req, res, next) => {
  try {
    const existing = db.prepare('SELECT * FROM budgets WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Kategori anggaran tidak ditemukan.' });
    }
    const parsed = budgetSchema.partial().parse(req.body);
    const now = nowIso();

    db.prepare(`
      UPDATE budgets SET month = ?, category = ?, amount_limit = ?, updated_at = ?
      WHERE id = ?
    `).run(
      parsed.month ?? existing.month,
      parsed.category ?? existing.category,
      parsed.amount_limit ?? existing.amount_limit,
      now,
      existing.id
    );

    const saved = db.prepare('SELECT * FROM budgets WHERE id = ?').get(existing.id);
    triggerAutoSync();
    res.json({ budget: saved });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM budgets WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Kategori anggaran tidak ditemukan.' });
  }
  db.prepare('DELETE FROM budgets WHERE id = ?').run(existing.id);
  triggerAutoSync();
  res.json({ deletedId: existing.id });
});

export default router;
