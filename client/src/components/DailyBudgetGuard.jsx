import { useState } from 'react';
import { motion } from 'framer-motion';
import { formatRp } from '../lib/formatters.js';
import { BellAlarmIcon, BellOffIcon } from './Icons.jsx';
import AnimatedNumber from './AnimatedNumber.jsx';

export default function DailyBudgetGuard({
  dailyBudget,
  hideBalances = false,
  onTestAlarm,
  onMuteToday,
  onUnmute,
  onConfigureLimit
}) {
  const [ringKey, setRingKey] = useState(0);

  if (!dailyBudget) return null;

  const {
    limit = 0,
    spent = 0,
    remaining = 0,
    percent = 0,
    status = 'safe',
    alarmEnabled = true,
    isMutedToday = false
  } = dailyBudget;

  const isExceeded = status === 'exceeded';
  const isWarning = status === 'warning';

  const cardStyle = isExceeded
    ? {
        backgroundColor: 'var(--danger-bg)',
        borderColor: 'var(--danger)',
        color: 'var(--danger-ink)'
      }
    : isWarning
      ? {
          backgroundColor: 'var(--warning-bg)',
          borderColor: 'var(--warning)',
          color: 'var(--warning-ink)'
        }
      : {
          backgroundColor: 'var(--bg-surface)',
          borderColor: 'var(--border-subtle)',
          color: 'var(--text-primary)'
        };

  const barColor = isExceeded
    ? 'var(--danger)'
    : isWarning
      ? 'var(--warning)'
      : 'var(--sage-600)';

  const statusText = isExceeded
    ? 'Batas Maksimal Tercapai'
    : isWarning
      ? 'Mendekati Batas Harian'
      : limit > 0
        ? 'Pengeluaran Aman'
        : 'Batas Belum Diatur';

  function handleTestClick() {
    setRingKey((k) => k + 1);
    if (onTestAlarm) onTestAlarm();
  }

  return (
    <motion.section
      layout
      aria-label="Penjaga Budget Harian"
      className="rounded-3xl p-5 border transition-colors"
      style={cardStyle}
    >
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="flex items-start gap-3">
          <motion.div
            key={`${ringKey}-${status}`}
            animate={
              ringKey > 0 || isExceeded
                ? { rotate: [0, -16, 16, -12, 12, -6, 6, 0], scale: [1, 1.08, 1] }
                : { rotate: 0, scale: 1 }
            }
            transition={{ duration: 0.6 }}
            className="w-11 h-11 rounded-2xl flex items-center justify-center shrink-0"
            style={{
              backgroundColor: isExceeded ? 'var(--danger)' : isWarning ? 'var(--warning)' : 'var(--sage-soft)',
              color: isExceeded || isWarning ? '#FFFFFF' : 'var(--sage-600)'
            }}
          >
            {isMutedToday || !alarmEnabled ? <BellOffIcon size={20} /> : <BellAlarmIcon size={20} />}
          </motion.div>
          <div>
            <div className="flex flex-wrap items-center gap-2">
              <h2 className="font-display font-bold text-base">
                Batas Belanja Harian
              </h2>
              <span
                className="inline-flex items-center px-2.5 py-0.5 rounded-lg text-xs font-semibold"
                style={{
                  backgroundColor: isExceeded ? 'var(--danger)' : isWarning ? 'var(--warning)' : 'var(--bg-subtle)',
                  color: isExceeded || isWarning ? '#FFFFFF' : 'var(--text-secondary)'
                }}
              >
                {statusText}
              </span>
            </div>
            <p className="text-xs mt-1 opacity-90">
              {limit > 0
                ? (isExceeded
                    ? `Melebihi batas harian sebesar ${formatRp(Math.abs(remaining), { masked: hideBalances })}.`
                    : `Sisa jatah belanja hari ini: ${formatRp(remaining, { masked: hideBalances })}.`)
                : 'Tetapkan batas belanja harian agar alarm otomatis berbunyi saat melebihi target.'}
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.95 }}
            onClick={handleTestClick}
            className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-semibold border transition-colors"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)'
            }}
          >
            Uji Suara Alarm
          </motion.button>
          {isMutedToday ? (
            <motion.button
              type="button"
              whileTap={{ scale: 0.95 }}
              onClick={onUnmute}
              className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-semibold text-white"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              Aktifkan Alarm Lagi
            </motion.button>
          ) : (
            isExceeded && (
              <motion.button
                type="button"
                whileTap={{ scale: 0.95 }}
                onClick={onMuteToday}
                className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-semibold text-white"
                style={{ backgroundColor: 'var(--danger)' }}
              >
                Mute Hari Ini
              </motion.button>
            )
          )}
          <motion.button
            type="button"
            whileHover={{ y: -1 }}
            whileTap={{ scale: 0.95 }}
            onClick={onConfigureLimit}
            className="min-h-11 px-3.5 py-2 rounded-xl text-xs font-semibold border"
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)'
            }}
          >
            Atur Batas
          </motion.button>
        </div>
      </div>

      {limit > 0 && (
        <div className="mt-4">
          <div className="flex items-baseline justify-between gap-2 text-xs sm:text-sm font-semibold tabular-nums mb-2">
            <span>
              Terpakai hari ini: <AnimatedNumber value={spent} masked={hideBalances} />
            </span>
            <span>
              Maksimal {formatRp(limit, { masked: hideBalances })} ({percent}%)
            </span>
          </div>
          <div
            className="h-3 rounded-full overflow-hidden"
            style={{ backgroundColor: isExceeded ? 'rgba(184, 50, 39, 0.2)' : 'var(--bg-subtle)' }}
            role="progressbar"
            aria-valuenow={Math.min(100, percent)}
            aria-valuemin={0}
            aria-valuemax={100}
            aria-label="Persentase penggunaan batas belanja harian"
          >
            <motion.div
              initial={{ width: 0 }}
              animate={{ width: `${Math.min(100, percent)}%` }}
              transition={{ type: 'spring', stiffness: 160, damping: 24 }}
              className="h-full rounded-full"
              style={{ backgroundColor: barColor }}
            />
          </div>
        </div>
      )}
    </motion.section>
  );
}
