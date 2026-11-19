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

export const api = {
  health: () => request('/api/health'),
  getAccounts: () => request('/api/accounts'),
  createAccount: (body) => request('/api/accounts', { method: 'POST', body: JSON.stringify(body) }),
  updateAccount: (id, body) => request(`/api/accounts/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteAccount: (id, force = false) => request(`/api/accounts/${id}${force ? '?force=true' : ''}`, { method: 'DELETE' }),

  getTransactions: (params = {}) => {
    const qs = new URLSearchParams();
    for (const [k, v] of Object.entries(params)) {
      if (v !== undefined && v !== null && v !== '') qs.set(k, String(v));
    }
    const query = qs.toString();
    return request(`/api/transactions${query ? `?${query}` : ''}`);
  },
  createTransaction: (body) => request('/api/transactions', { method: 'POST', body: JSON.stringify(body) }),
  updateTransaction: (id, body) => request(`/api/transactions/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  deleteTransaction: (id) => request(`/api/transactions/${id}`, { method: 'DELETE' }),

  getBudgets: (month) => request(`/api/budgets${month ? `?month=${encodeURIComponent(month)}` : ''}`),
  saveBudget: (body) => request('/api/budgets', { method: 'POST', body: JSON.stringify(body) }),
  deleteBudget: (id) => request(`/api/budgets/${id}`, { method: 'DELETE' }),

  getGoals: (status) => request(`/api/goals${status ? `?status=${encodeURIComponent(status)}` : ''}`),
  createGoal: (body) => request('/api/goals', { method: 'POST', body: JSON.stringify(body) }),
  updateGoal: (id, body) => request(`/api/goals/${id}`, { method: 'PUT', body: JSON.stringify(body) }),
  contributeGoal: (id, body) => request(`/api/goals/${id}/contribute`, { method: 'POST', body: JSON.stringify(body) }),
  deleteGoal: (id) => request(`/api/goals/${id}`, { method: 'DELETE' }),

  getInsights: (month) => request(`/api/insights${month ? `?month=${encodeURIComponent(month)}` : ''}`),

  getSettings: () => request('/api/settings'),
  updateSettings: (body) => request('/api/settings', { method: 'PUT', body: JSON.stringify(body) }),
  getAppsScript: () => request('/api/settings/apps-script'),
  testSheets: (body) => request('/api/settings/sheets/test', { method: 'POST', body: JSON.stringify(body) }),
  syncSheets: () => request('/api/settings/sheets/sync', { method: 'POST' }),
  pullSheets: () => request('/api/settings/sheets/pull', { method: 'POST' }),
  muteAlarmToday: () => request('/api/settings/alarm/mute-today', { method: 'POST' }),
  unmuteAlarm: () => request('/api/settings/alarm/unmute', { method: 'POST' }),
  loadDemo: () => request('/api/settings/demo/load', { method: 'POST' }),
  clearDemo: () => request('/api/settings/demo/clear', { method: 'POST' })
};
