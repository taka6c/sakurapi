const MAX_LOGS = 50;
const logs = [];
let globalHandlersInstalled = false;

function redactSensitiveText(input) {
  let s = String(input || '');
  s = s.replace(/https:\/\/script\.google\.com\/macros\/s\/[^\s"'`]+/gi, '[APPS_SCRIPT_URL_REDACTED]');
  s = s.replace(/#pair=[^\s"'`]+/gi, '#pair=[REDACTED]');
  s = s.replace(/("auth_token"\s*:\s*")[^"]+(")/gi, '$1[REDACTED]$2');
  return s.slice(0, 600);
}

function nowWibString() {
  try {
    return new Intl.DateTimeFormat('sv-SE', {
      timeZone: 'Asia/Jakarta',
      year: 'numeric',
      month: '2-digit',
      day: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
      second: '2-digit',
      hourCycle: 'h23'
    }).format(new Date()) + ' WIB';
  } catch {
    return new Date().toISOString();
  }
}

export function recordErrorLog(source, errorOrMessage, { level = 'error', extra = '' } = {}) {
  const rawMessage =
    typeof errorOrMessage === 'string'
      ? errorOrMessage
      : (errorOrMessage?.message || String(errorOrMessage || 'Kesalahan tidak diketahui'));
  const stack = typeof errorOrMessage === 'object' && errorOrMessage?.stack ? String(errorOrMessage.stack) : '';
  const entry = {
    id: `${Date.now().toString(36)}-${Math.random().toString(36).slice(2, 6)}`,
    timeIso: new Date().toISOString(),
    timeWib: nowWibString(),
    level: level === 'warn' ? 'warn' : 'error',
    source: String(source || 'app'),
    message: redactSensitiveText(rawMessage),
    detail: redactSensitiveText(extra || stack.split('\n').slice(0, 4).join(' | '))
  };
  logs.unshift(entry);
  if (logs.length > MAX_LOGS) {
    logs.length = MAX_LOGS;
  }
  return entry;
}

export function getErrorLogs() {
  return [...logs];
}

export function clearErrorLogs() {
  logs.length = 0;
}

export function formatErrorLogsReport() {
  const header = [
    'RUMY WALLET - LOG DIAGNOSTIK',
    `Waktu: ${nowWibString()}`,
    `Online: ${typeof navigator !== 'undefined' ? String(navigator.onLine) : 'unknown'}`,
    `Total Log: ${logs.length}`,
    '----------------------------------------'
  ];
  if (logs.length === 0) {
    header.push('Tidak ada error tercatat pada sesi ini.');
    return header.join('\n');
  }
  const lines = logs.map((l) =>
    `[${l.timeWib}] [${l.level.toUpperCase()}] (${l.source}) ${l.message}${l.detail ? ` | ${l.detail}` : ''}`
  );
  return [...header, ...lines].join('\n');
}

export function installGlobalErrorHandlers() {
  if (globalHandlersInstalled || typeof window === 'undefined') return;
  globalHandlersInstalled = true;

  window.addEventListener('error', (event) => {
    recordErrorLog('window.error', event?.error || event?.message || 'Runtime error');
  });

  window.addEventListener('unhandledrejection', (event) => {
    recordErrorLog('unhandledrejection', event?.reason || 'Promise rejection');
  });
}
