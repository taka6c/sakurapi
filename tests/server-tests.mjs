import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

const tmpDir = fs.mkdtempSync(path.join(os.tmpdir(), 'sakurapi-srv-test-'));
const dbPath = path.join(tmpDir, 'test.db');
const testPort = 4789;
const apiToken = 'ci-test-bearer-token-2026';

const child = spawn(process.execPath, ['server/src/index.js'], {
  cwd: process.cwd(),
  env: {
    ...process.env,
    PORT: String(testPort),
    NODE_ENV: 'test',
    DB_PATH: dbPath,
    SHEETS_MODE: 'none',
    API_ACCESS_TOKEN: apiToken,
    ALLOWED_ORIGINS: 'http://localhost:5173'
  },
  stdio: ['ignore', 'pipe', 'pipe']
});

let serverLogs = '';
child.stdout.on('data', (d) => { serverLogs += d.toString(); });
child.stderr.on('data', (d) => { serverLogs += d.toString(); });

async function waitForHealth() {
  const deadline = Date.now() + 8000;
  while (Date.now() < deadline) {
    try {
      const res = await fetch(`http://127.0.0.1:${testPort}/api/health`);
      if (res.ok) return res.json();
    } catch {
      // retry until server listens
    }
    await new Promise((r) => setTimeout(r, 120));
  }
  throw new Error(`Server health timeout. Logs:\n${serverLogs}`);
}

try {
  // 1. Health endpoint
  const health = await waitForHealth();
  assert.equal(health.status, 'ok');
  assert.equal(health.db, 'sqlite');
  assert.equal(typeof health.uptimeSec, 'number');

  // 2. Auth enforcement (401 without token, 200 with Bearer token)
  const unauthRes = await fetch(`http://127.0.0.1:${testPort}/api/accounts`);
  assert.equal(unauthRes.status, 401);

  const authHeaders = {
    'Content-Type': 'application/json',
    Authorization: `Bearer ${apiToken}`
  };

  // 3. Account CRUD + Transaction balance math + rollback on delete
  const accCreateRes = await fetch(`http://127.0.0.1:${testPort}/api/accounts`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ name: 'BCA CI', owner: 'Taka', provider: 'BCA', type: 'bank', balance: 1000000 })
  });
  assert.equal(accCreateRes.status, 201);
  const accData = await accCreateRes.json();
  const accId = accData.account.id;

  const txCreateRes = await fetch(`http://127.0.0.1:${testPort}/api/transactions`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      type: 'expense',
      amount: 125000,
      category: 'Makan & Minum',
      account_id: accId,
      occurred_date: '2026-12-09',
      note: 'Bakmi CI'
    })
  });
  assert.equal(txCreateRes.status, 201);
  const txData = await txCreateRes.json();
  assert.equal(txData.transaction.occurred_date, '2026-12-09');
  assert.ok(txData.transaction.occurred_at.endsWith('+07:00'));

  const accList1 = await (await fetch(`http://127.0.0.1:${testPort}/api/accounts`, { headers: authHeaders })).json();
  assert.equal(accList1.accounts[0].balance, 875000);

  const txDelRes = await fetch(`http://127.0.0.1:${testPort}/api/transactions/${txData.transaction.id}`, {
    method: 'DELETE',
    headers: authHeaders
  });
  assert.equal(txDelRes.status, 200);

  const accList2 = await (await fetch(`http://127.0.0.1:${testPort}/api/accounts`, { headers: authHeaders })).json();
  assert.equal(accList2.accounts[0].balance, 1000000);

  // 4. Bills API parity (create + pay + delete)
  const billCreateRes = await fetch(`http://127.0.0.1:${testPort}/api/bills`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({
      name: 'Listrik CI',
      amount: 150000,
      due_date: '2026-12-15',
      category: 'Tagihan & Listrik',
      account_id: accId,
      recurring: 'once'
    })
  });
  assert.equal(billCreateRes.status, 201);
  const billCreated = await billCreateRes.json();

  const payRes = await fetch(`http://127.0.0.1:${testPort}/api/bills/${billCreated.bill.id}/pay`, {
    method: 'POST',
    headers: authHeaders,
    body: JSON.stringify({ account_id: accId })
  });
  assert.equal(payRes.status, 200);
  const paidData = await payRes.json();
  assert.equal(paidData.bill.status, 'paid');
  assert.ok(paidData.transaction.occurred_at.endsWith('+07:00'));

  // 5. Public settings must never expose raw sheets_api_token
  await fetch(`http://127.0.0.1:${testPort}/api/settings`, {
    method: 'PUT',
    headers: authHeaders,
    body: JSON.stringify({ sheets_api_token: 'super-secret-gs-token' })
  });
  const setGetRes = await (await fetch(`http://127.0.0.1:${testPort}/api/settings`, { headers: authHeaders })).json();
  assert.equal(setGetRes.settings.sheets_api_token_configured, true);
  assert.equal('sheets_api_token' in setGetRes.settings, false);

  console.log('ALL_SERVER_TESTS_PASSED');
} finally {
  child.kill('SIGTERM');
  await new Promise((r) => setTimeout(r, 150));
  fs.rmSync(tmpDir, { recursive: true, force: true });
}
