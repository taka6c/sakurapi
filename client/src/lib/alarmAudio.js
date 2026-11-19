let audioCtx = null;
let stopTimer = null;
let activeNodes = [];

function getAudioContext() {
  if (typeof window === 'undefined') return null;
  const Ctx = window.AudioContext || window.webkitAudioContext;
  if (!Ctx) return null;
  if (!audioCtx) {
    audioCtx = new Ctx();
  }
  if (audioCtx.state === 'suspended') {
    audioCtx.resume().catch(() => {});
  }
  return audioCtx;
}

// Call synchronously inside user tap/submit handlers so iOS Safari and Android Chrome unlock audio playback
export function unlockAudio() {
  try {
    const ctx = getAudioContext();
    if (!ctx) return;
    if (ctx.state === 'suspended') {
      ctx.resume().catch(() => {});
    }
    const osc = ctx.createOscillator();
    const gain = ctx.createGain();
    gain.gain.setValueAtTime(0.0001, ctx.currentTime);
    osc.connect(gain);
    gain.connect(ctx.destination);
    osc.start();
    osc.stop(ctx.currentTime + 0.02);
  } catch {
    // ignore environments blocking Web Audio
  }
}

export function stopAlarmSound() {
  if (stopTimer) {
    clearTimeout(stopTimer);
    stopTimer = null;
  }
  for (const node of activeNodes) {
    try {
      node.stop();
      node.disconnect();
    } catch {
      // already stopped
    }
  }
  activeNodes = [];
}

function scheduleTone(ctx, startTime, freq, duration, type, peakGain) {
  const osc = ctx.createOscillator();
  const gain = ctx.createGain();
  osc.type = type;
  osc.frequency.setValueAtTime(freq, startTime);

  gain.gain.setValueAtTime(0.0001, startTime);
  gain.gain.exponentialRampToValueAtTime(Math.max(0.01, peakGain), startTime + 0.02);
  gain.gain.exponentialRampToValueAtTime(0.0001, startTime + duration);

  osc.connect(gain);
  gain.connect(ctx.destination);
  osc.start(startTime);
  osc.stop(startTime + duration + 0.03);
  activeNodes.push(osc);
}

// Capped at <= 4.4 seconds total so non-looping alarm remains safe and dismissible (R-39)
export function playAlarmSound(style = 'chime', volume = 0.8) {
  stopAlarmSound();
  const ctx = getAudioContext();
  if (!ctx) return false;

  const vol = Math.min(1, Math.max(0.05, Number(volume) || 0.8)) * 0.35;
  const now = ctx.currentTime + 0.03;

  if (style === 'bell') {
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.95;
      scheduleTone(ctx, t, 1046.5, 0.38, 'triangle', vol);
      scheduleTone(ctx, t + 0.14, 1318.5, 0.48, 'sine', vol * 0.85);
    }
  } else if (style === 'alert') {
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.9;
      scheduleTone(ctx, t, 880, 0.16, 'square', vol * 0.65);
      scheduleTone(ctx, t + 0.22, 880, 0.16, 'square', vol * 0.65);
      scheduleTone(ctx, t + 0.44, 1174.6, 0.26, 'sawtooth', vol * 0.55);
    }
  } else {
    // 'chime' default
    for (let i = 0; i < 4; i++) {
      const t = now + i * 0.95;
      scheduleTone(ctx, t, 783.99, 0.22, 'sine', vol);
      scheduleTone(ctx, t + 0.18, 987.77, 0.24, 'sine', vol);
      scheduleTone(ctx, t + 0.36, 1174.66, 0.38, 'triangle', vol * 0.9);
    }
  }

  if (typeof navigator !== 'undefined' && typeof navigator.vibrate === 'function') {
    try {
      navigator.vibrate([220, 110, 220, 110, 340]);
    } catch {
      // ignore vibration restriction
    }
  }

  stopTimer = setTimeout(() => {
    activeNodes = [];
    stopTimer = null;
  }, 4300);

  return true;
}

export function playWarningPing(volume = 0.6) {
  const ctx = getAudioContext();
  if (!ctx) return;
  const vol = Math.min(1, Math.max(0.05, Number(volume) || 0.6)) * 0.22;
  const now = ctx.currentTime + 0.02;
  scheduleTone(ctx, now, 659.25, 0.2, 'sine', vol);
  scheduleTone(ctx, now + 0.16, 880, 0.28, 'sine', vol);
}

export function notifyBrowserAlarm(spentLabel, limitLabel) {
  if (typeof window === 'undefined' || !('Notification' in window)) return;
  if (Notification.permission === 'granted') {
    try {
      new Notification('Alarm Budget Harian SakuRapi', {
        body: `Belanja hari ini (${spentLabel}) telah mencapai batas maksimal ${limitLabel}.`,
        icon: '/icon-192.svg',
        tag: 'sakurapi-daily-limit'
      });
    } catch {
      // ignore notification errors on unsupported mobile contexts
    }
  }
}
