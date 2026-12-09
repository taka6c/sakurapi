import { cloudApi } from './cloudStore.js';

// Automatically detects whether local Node/Express backend (/api) is running, or falls back to Cloud Direct Sync (GitHub Pages + Google Spreadsheet)
let backendMode = null; // 'server' | 'cloud'

async function resolveMode() {
  if (backendMode) return backendMode;
  if (typeof window !== 'undefined' && window.location.hostname.endsWith('github.io')) {
    backendMode = 'cloud';
    return backendMode;
  }
  try {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 1800);
    const res = await fetch('/api/health', { signal: controller.signal });
    clearTimeout(timer);
    const ct = res.headers.get('content-type') || '';
    if (res.ok && ct.includes('application/json')) {
      backendMode = 'server';
      return backendMode;
    }
  } catch {
    // fallback to cloud mode
  }
  backendMode = 'cloud';
  return backendMode;
}

async function request(path, options = {}) {
  const res = await fetch(path, {
    headers: {
      'Content-Type': 'application/json',
      ...(options.headers || {})
    },
    ...options
  });

  const contentType = res.headers.get('content-type') || '';
  const data = contentType.includes('application/json') ? await res.json() : await res.text();

  if (!res.ok) {
    const message = typeof data === 'object' && data !== null && data.error
      ? data.error
      : `Permintaan gagal (HTTP ${res.status})`;
    throw new Error(message);
  }
  return data;
}

async function call(serverFn, cloudFn) {
  const mode = await resolveMode();
  if (mode === 'cloud') {
    return cloudFn();
  }
  return serverFn();
}

export const api = {
  health: () => call(() => request('/api/health'), async () => ({ status: 'ok', mode: 'cloud' })),
  getAccounts: () => call(() => request('/api/accounts'), () => cloudApi.getAccounts()),
  createAccount: (body) => call(() => request('/api/accounts', { method: 'POST', body: JSON.stringify(body) }), () => cloudApi.createAccount(body)),
  createCouplePresetAccounts: (owners) => call(
    () => request('/api/accounts/preset-couple', { method: 'POST', body: JSON.stringify({ owners }) }),
    () => cloudApi.createCouplePresetAccounts(owners)
  ),
  updateAccount: (id, body) => call(() => request(`/api/accounts/${id}`, { method: 'PUT', body: JSON.stringify(body) }), () => cloudApi.updateAccount(id, body)),
  deleteAccount: (id, force = false) => call(() => request(`/api/accounts/${id}${force ? '?force=true' : ''}`, { method: 'DELETE' }), () => cloudApi.deleteAccount(id)),

  getTransactions: (params = {}) => call(
    () => {
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(params)) {
        if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
      }
      const query = qs.toString();
      return request(`/api/transactions${query ? `?${query}` : ''}`);
    },
    () => cloudApi.getTransactions(params)
  ),
  createTransaction: (body) => call(() => request('/api/transactions', { method: 'POST', body: JSON.stringify(body) }), () => cloudApi.createTransaction(body)),
  importTransactionsBatch: (body) => call(() => request('/api/transactions/batch', { method: 'POST', body: JSON.stringify(body) }), () => cloudApi.importTransactionsBatch(body)),
  cleanupAuditIssues: (body) => call(() => request('/api/transactions/audit-cleanup', { method: 'POST', body: JSON.stringify(body) }), () => cloudApi.cleanupAuditIssues(body)),
  updateTransaction: (id, body) => call(() => request(`/api/transactions/${id}`, { method: 'PUT', body: JSON.stringify(body) }), () => cloudApi.updateTransaction(id, body)),
  deleteTransaction: (id) => call(() => request(`/api/transactions/${id}`, { method: 'DELETE' }), () => cloudApi.deleteTransaction(id)),

  getBudgets: (month) => call(() => request(`/api/budgets${month ? `?month=${encodeURIComponent(month)}` : ''}`), () => cloudApi.getBudgets(month)),
  saveBudget: (body) => call(() => request('/api/budgets', { method: 'POST', body: JSON.stringify(body) }), () => cloudApi.saveBudget(body)),
  deleteBudget: (id) => call(() => request(`/api/budgets/${id}`, { method: 'DELETE' }), () => cloudApi.deleteBudget(id)),

  getGoals: (status) => call(() => request(`/api/goals${status ? `?status=${encodeURIComponent(status)}` : ''}`), () => cloudApi.getGoals(status)),
  createGoal: (body) => call(() => request('/api/goals', { method: 'POST', body: JSON.stringify(body) }), () => cloudApi.createGoal(body)),
  updateGoal: (id, body) => call(() => request(`/api/goals/${id}`, { method: 'PUT', body: JSON.stringify(body) }), () => cloudApi.updateGoal(id, body)),
  contributeGoal: (id, body) => call(() => request(`/api/goals/${id}/contribute`, { method: 'POST', body: JSON.stringify(body) }), () => cloudApi.contributeGoal(id, body)),
  deleteGoal: (id) => call(() => request(`/api/goals/${id}`, { method: 'DELETE' }), () => cloudApi.deleteGoal(id)),

  getBills: () => call(() => request('/api/bills'), () => cloudApi.getBills()),
  createBill: (body) => call(() => request('/api/bills', { method: 'POST', body: JSON.stringify(body) }), () => cloudApi.createBill(body)),
  payBill: (id, accountId) => call(() => request(`/api/bills/${id}/pay`, { method: 'POST', body: JSON.stringify({ account_id: accountId }) }), () => cloudApi.payBill(id, accountId)),
  deleteBill: (id) => call(() => request(`/api/bills/${id}`, { method: 'DELETE' }), () => cloudApi.deleteBill(id)),

  getInsights: (paramsOrMonth) => call(
    () => {
      if (!paramsOrMonth) return request('/api/insights');
      if (typeof paramsOrMonth === 'string') {
        return request(`/api/insights?month=${encodeURIComponent(paramsOrMonth)}`);
      }
      const qs = new URLSearchParams();
      for (const [k, v] of Object.entries(paramsOrMonth)) {
        if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
      }
      const q = qs.toString();
      return request(`/api/insights${q ? `?${q}` : ''}`);
    },
    () => cloudApi.getInsights(paramsOrMonth)
  ),

  getSettings: () => call(() => request('/api/settings'), () => cloudApi.getSettings()),
  updateSettings: (body) => call(() => request('/api/settings', { method: 'PUT', body: JSON.stringify(body) }), () => cloudApi.updateSettings(body)),
  getAppsScript: () => call(() => request('/api/settings/apps-script'), () => cloudApi.getAppsScript()),
  testSheets: (body) => call(() => request('/api/settings/sheets/test', { method: 'POST', body: JSON.stringify(body) }), () => cloudApi.testSheets(body)),
  syncSheets: () => call(() => request('/api/settings/sheets/sync', { method: 'POST' }), () => cloudApi.syncSheets()),
  pullSheets: (opts) => call(() => request('/api/settings/sheets/pull', { method: 'POST' }), () => cloudApi.pullSheets(opts)),
  syncTwoWay: () => cloudApi.syncTwoWay(),
  muteAlarmToday: () => call(() => request('/api/settings/alarm/mute-today', { method: 'POST' }), () => cloudApi.muteAlarmToday()),
  unmuteAlarm: () => call(() => request('/api/settings/alarm/unmute', { method: 'POST' }), () => cloudApi.unmuteAlarm()),
  loadDemo: () => call(() => request('/api/settings/demo/load', { method: 'POST' }), () => cloudApi.loadDemo()),
  clearDemo: () => call(() => request('/api/settings/demo/clear', { method: 'POST' }), () => cloudApi.clearDemo()),
  resetAllData: () => call(() => request('/api/settings/reset-all', { method: 'POST' }), () => cloudApi.resetAllData()),
  reconcilePartnerDataAndZeroCash: () => cloudApi.reconcilePartnerDataAndZeroCash(),
  reconcileWalletActualBalance: (accountId, actualBalance) => cloudApi.reconcileWalletActualBalance(accountId, actualBalance),
  exportFullBackup: () => cloudApi.exportFullBackup(),
  restoreFullBackup: (backupObj) => cloudApi.restoreFullBackup(backupObj),
  restoreLatestCheckpoint: () => cloudApi.restoreLatestCheckpoint(),
  getSyncDiagnostics: () => cloudApi.getSyncDiagnostics()
};
