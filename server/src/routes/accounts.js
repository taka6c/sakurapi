import { Router } from 'express';
import { db, newId, nowIso } from '../db.js';
import { accountSchema, accountUpdateSchema } from '../validators.js';
import { triggerAutoSync } from '../sheetsSync.js';

const router = Router();

export function computeNetWorthSummary(accounts) {
  let totalAssets = 0;
  let totalLiabilities = 0;

  for (const acc of accounts) {
    const bal = Number(acc.balance || 0);
    if (bal >= 0) {
      totalAssets += bal;
    } else {
      totalLiabilities += Math.abs(bal);
    }
  }

  return {
    totalAssets,
    totalLiabilities,
    netWorth: totalAssets - totalLiabilities
  };
}

router.get('/', (_req, res) => {
  const accounts = db.prepare('SELECT * FROM accounts ORDER BY sort_order ASC, created_at ASC').all();
  res.json({
    accounts,
    summary: computeNetWorthSummary(accounts)
  });
});

router.post('/', (req, res, next) => {
  try {
    const parsed = accountSchema.parse(req.body);
    const now = nowIso();
    const maxOrder = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM accounts').get();
    const id = newId();
    const sortOrder = parsed.sort_order || Number(maxOrder?.m || 0) + 1;

    db.prepare(`
      INSERT INTO accounts (id, name, owner, provider, type, balance, credit_limit, color_theme, note, sort_order, is_demo, created_at, updated_at)
      VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 0, ?, ?)
    `).run(
      id,
      parsed.name,
      parsed.owner || 'Taka',
      parsed.provider,
      parsed.type,
      parsed.balance,
      parsed.credit_limit,
      parsed.color_theme,
      parsed.note,
      sortOrder,
      now,
      now
    );

    const account = db.prepare('SELECT * FROM accounts WHERE id = ?').get(id);
    const accounts = db.prepare('SELECT * FROM accounts ORDER BY sort_order ASC, created_at ASC').all();
    triggerAutoSync();

    res.status(201).json({
      account,
      accounts,
      summary: computeNetWorthSummary(accounts)
    });
  } catch (err) {
    next(err);
  }
});

router.put('/:id', (req, res, next) => {
  try {
    const existing = db.prepare('SELECT * FROM accounts WHERE id = ?').get(req.params.id);
    if (!existing) {
      return res.status(404).json({ error: 'Dompet tidak ditemukan.' });
    }
    const parsed = accountUpdateSchema.parse(req.body);
    const now = nowIso();

    db.prepare(`
      UPDATE accounts SET
        name = ?, owner = ?, provider = ?, type = ?, balance = ?, credit_limit = ?,
        color_theme = ?, note = ?, sort_order = ?, updated_at = ?
      WHERE id = ?
    `).run(
      parsed.name ?? existing.name,
      parsed.owner ?? existing.owner ?? 'Taka',
      parsed.provider ?? existing.provider,
      parsed.type ?? existing.type,
      parsed.balance ?? existing.balance,
      parsed.credit_limit ?? existing.credit_limit,
      parsed.color_theme ?? existing.color_theme,
      parsed.note ?? existing.note,
      parsed.sort_order ?? existing.sort_order,
      now,
      existing.id
    );

    const account = db.prepare('SELECT * FROM accounts WHERE id = ?').get(existing.id);
    const accounts = db.prepare('SELECT * FROM accounts ORDER BY sort_order ASC, created_at ASC').all();
    triggerAutoSync();

    res.json({
      account,
      accounts,
      summary: computeNetWorthSummary(accounts)
    });
  } catch (err) {
    next(err);
  }
});

router.delete('/:id', (req, res) => {
  const existing = db.prepare('SELECT * FROM accounts WHERE id = ?').get(req.params.id);
  if (!existing) {
    return res.status(404).json({ error: 'Dompet tidak ditemukan.' });
  }
  const txCount = db.prepare('SELECT COUNT(*) AS cnt FROM transactions WHERE account_id = ? OR to_account_id = ?')
    .get(existing.id, existing.id);

  if (Number(txCount?.cnt || 0) > 0 && req.query.force !== 'true') {
    return res.status(409).json({
      error: `Dompet "${existing.name}" masih memiliki ${txCount.cnt} transaksi. Hapus transaksi terkait terlebih dahulu atau konfirmasi penghapusan paksa.`
    });
  }

  if (req.query.force === 'true') {
    db.prepare('DELETE FROM transactions WHERE account_id = ? OR to_account_id = ?').run(existing.id, existing.id);
  }

  db.prepare('DELETE FROM accounts WHERE id = ?').run(existing.id);
  const accounts = db.prepare('SELECT * FROM accounts ORDER BY sort_order ASC, created_at ASC').all();
  triggerAutoSync();

  res.json({
    deletedId: existing.id,
    accounts,
    summary: computeNetWorthSummary(accounts)
  });
});

router.post('/preset-couple', (req, res) => {
  const owners = Array.isArray(req.body?.owners) && req.body.owners.length > 0
    ? req.body.owners
    : ['Taka', 'Salsa'];
  const now = nowIso();
  const maxOrderRow = db.prepare('SELECT COALESCE(MAX(sort_order), 0) AS m FROM accounts').get();
  let sortOrder = Number(maxOrderRow?.m || 0);
  const presetsPerPerson = [
    { suffix: 'BCA', provider: 'BCA', type: 'bank', color_theme: 'bca', note: 'Rekening BCA utama' },
    { suffix: 'SeaBank', provider: 'SeaBank', type: 'savings', color_theme: 'seabank', note: 'Tabungan SeaBank' },
    { suffix: 'GoPay', provider: 'GoPay', type: 'ewallet', color_theme: 'gopay', note: 'Dompet digital GoPay' },
    { suffix: 'DANA', provider: 'DANA', type: 'ewallet', color_theme: 'dana', note: 'Dompet digital DANA' },
    { suffix: 'Cash Tunai', provider: 'Uang Tunai', type: 'cash', color_theme: 'sage', note: 'Uang tunai yang dipegang' }
  ];
  const existing = db.prepare('SELECT name, owner, provider FROM accounts').all();
  const insertStmt = db.prepare(`
    INSERT INTO accounts (id, name, owner, provider, type, balance, credit_limit, color_theme, note, sort_order, is_demo, created_at, updated_at)
    VALUES (?, ?, ?, ?, ?, 0, 0, ?, ?, ?, 0, ?, ?)
  `);
  let createdCount = 0;
  for (const rawOwner of owners) {
    const owner = String(rawOwner || '').trim();
    if (!owner) continue;
    for (const p of presetsPerPerson) {
      const fullName = `${p.suffix} ${owner}`;
      const dup = existing.some(
        (a) =>
          String(a.owner || '').toLowerCase() === owner.toLowerCase() &&
          (String(a.provider || '').toLowerCase() === p.provider.toLowerCase() ||
            String(a.name || '').toLowerCase() === fullName.toLowerCase())
      );
      if (dup) continue;
      sortOrder += 1;
      insertStmt.run(newId(), fullName, owner, p.provider, p.type, p.color_theme, `${p.note} (${owner})`, sortOrder, now, now);
      createdCount += 1;
    }
  }
  const accounts = db.prepare('SELECT * FROM accounts ORDER BY sort_order ASC, created_at ASC').all();
  triggerAutoSync();
  res.status(201).json({
    createdCount,
    accounts,
    summary: computeNetWorthSummary(accounts)
  });
});

export default router;
