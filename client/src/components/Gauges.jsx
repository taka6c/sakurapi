import { motion } from 'framer-motion';
import { formatRp } from '../lib/formatters.js';

export function SemiCircleGauge({ percent = 0, spent = 0, total = 0, hideBalances = false }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const strokeColor = percent >= 100
    ? 'var(--danger)'
    : percent >= 80
      ? 'var(--warning)'
      : 'var(--sage-600)';

  const r = 90;
  const cx = 120;
  const cy = 115;
  const circumference = Math.PI * r;
  const targetOffset = circumference * (1 - clamped / 100);

  return (
    <div className="flex flex-col items-center">
      <div className="relative w-full max-w-[260px]">
        <svg viewBox="0 0 240 135" className="w-full h-auto overflow-visible" aria-hidden="true">
          <path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke="var(--gauge-track)"
            strokeWidth="18"
            strokeLinecap="round"
          />
          <motion.path
            d={`M ${cx - r} ${cy} A ${r} ${r} 0 0 1 ${cx + r} ${cy}`}
            fill="none"
            stroke={strokeColor}
            strokeWidth="18"
            strokeLinecap="round"
            strokeDasharray={circumference}
            initial={{ strokeDashoffset: circumference }}
            animate={{ strokeDashoffset: targetOffset }}
            transition={{ type: 'spring', stiffness: 120, damping: 20 }}
          />
        </svg>

        <div className="absolute inset-x-0 bottom-1 text-center">
          <p className="font-display font-bold text-3xl sm:text-4xl tabular-nums" style={{ color: 'var(--text-primary)' }}>
            {percent}%
          </p>
          <p className="text-xs font-semibold uppercase tracking-wide mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            Anggaran Terpakai
          </p>
          <p className="text-xs tabular-nums mt-0.5" style={{ color: 'var(--text-secondary)' }}>
            {formatRp(spent, { masked: hideBalances })} / {formatRp(total, { masked: hideBalances })}
          </p>
        </div>
      </div>
    </div>
  );
}

export function ProgressRing({ percent = 0, size = 36, strokeWidth = 4, status = 'safe' }) {
  const clamped = Math.max(0, Math.min(100, Number(percent) || 0));
  const r = (size - strokeWidth) / 2;
  const circumference = 2 * Math.PI * r;
  const offset = circumference * (1 - clamped / 100);
  const strokeColor = status === 'exceeded'
    ? 'var(--danger)'
    : status === 'warning'
      ? 'var(--warning)'
      : 'var(--sage-600)';

  return (
    <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90 shrink-0" aria-hidden="true">
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke="var(--gauge-track)"
        strokeWidth={strokeWidth}
      />
      <circle
        cx={size / 2}
        cy={size / 2}
        r={r}
        fill="none"
        stroke={strokeColor}
        strokeWidth={strokeWidth}
        strokeDasharray={circumference}
        strokeDashoffset={offset}
        strokeLinecap="round"
      />
    </svg>
  );
}
