import { useState } from 'react';
import { motion } from 'framer-motion';
import { formatCompactRp, formatRp } from '../lib/formatters.js';

const DONUT_COLORS = ['#22D3EE', '#EC4899', '#8B5CF6', '#3B82F6', '#10B981', '#F59E0B'];

export function TransactionReportsBarChart({ data = [], hideBalances = false }) {
  const [selectedIdx, setSelectedIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-xs" style={{ color: 'var(--text-secondary)' }}>
        Belum ada data transaksi untuk ditampilkan.
      </div>
    );
  }

  // Pick highest expense or income bar as default highlighted bar
  let defaultIdx = Math.max(0, data.length - 1);
  let bestVal = -1;
  data.forEach((d, idx) => {
    const total = Number(d.expense || 0) + Number(d.income || 0);
    if (total > bestVal) {
      bestVal = total;
      defaultIdx = idx;
    }
  });

  const activeIdx = selectedIdx !== null ? selectedIdx : defaultIdx;
  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(Number(d.expense || 0), Number(d.income || 0)))
  );

  const activeItem = data[activeIdx] || data[0];
  const activeValue = Math.max(Number(activeItem?.expense || 0), Number(activeItem?.income || 0));

  return (
    <div className="space-y-3">
      {/* Interactive Bar Area */}
      <div className="relative pt-8 pb-1">
        {/* Y-Axis Guidelines */}
        <div className="absolute inset-x-0 top-8 bottom-7 flex flex-col justify-between pointer-events-none" aria-hidden="true">
          {[1, 0.66, 0.33, 0].map((ratio, i) => (
            <div key={i} className="flex items-center gap-2 w-full">
              <span className="text-[10px] w-11 text-right tabular-nums shrink-0" style={{ color: 'var(--text-secondary)' }}>
                {hideBalances ? '•••' : formatCompactRp(Math.round(maxVal * ratio)).replace('Rp ', '')}
              </span>
              <span className="flex-1 border-b border-dashed" style={{ borderColor: 'var(--border-subtle)' }} />
            </div>
          ))}
        </div>

        {/* Bars */}
        <div className="relative z-10 pl-13 pr-1 flex items-end justify-between gap-2 sm:gap-3 h-44">
          {data.map((item, idx) => {
            const val = Math.max(Number(item.expense || 0), Number(item.income || 0));
            const heightPct = Math.max(10, Math.round((val / maxVal) * 100));
            const isActive = idx === activeIdx;

            return (
              <button
                key={item.month || idx}
                type="button"
                onMouseEnter={() => setSelectedIdx(idx)}
                onClick={() => setSelectedIdx(idx)}
                className="flex-1 h-full flex flex-col items-center justify-end group focus:outline-none"
                aria-label={`${item.label}: Pemasukan ${formatRp(item.income)}, Pengeluaran ${formatRp(item.expense)}`}
              >
                <div className="relative w-full max-w-[34px] h-full flex items-end justify-center">
                  {/* Floating Tooltip Pill above active bar */}
                  {isActive && (
                    <motion.div
                      layoutId="bar-tooltip-pill"
                      transition={{ type: 'spring', stiffness: 420, damping: 28 }}
                      className="absolute -top-8 left-1/2 -translate-x-1/2 z-20 px-2.5 py-1 rounded-lg text-[10px] font-bold whitespace-nowrap border shadow-lg tabular-nums"
                      style={{
                        backgroundColor: 'var(--bg-subtle)',
                        borderColor: '#38BDF8',
                        color: 'var(--text-primary)'
                      }}
                    >
                      {formatCompactRp(val, { masked: hideBalances })}
                    </motion.div>
                  )}

                  {/* Striped Vertical Bar */}
                  <motion.div
                    initial={{ height: 0 }}
                    animate={{ height: `${heightPct}%` }}
                    transition={{ type: 'spring', stiffness: 260, damping: 24, delay: idx * 0.04 }}
                    className="relative w-full rounded-t-xl overflow-hidden transition-colors"
                    style={{
                      background: isActive
                        ? 'repeating-linear-gradient(-45deg, #2563EB, #2563EB 5px, #38BDF8 5px, #38BDF8 9px)'
                        : 'repeating-linear-gradient(-45deg, rgba(148, 163, 184, 0.16), rgba(148, 163, 184, 0.16) 5px, rgba(148, 163, 184, 0.07) 5px, rgba(148, 163, 184, 0.07) 9px)',
                      boxShadow: isActive ? '0 8px 22px -4px rgba(37, 99, 235, 0.55)' : 'none'
                    }}
                  >
                    {isActive && (
                      <span
                        className="absolute -top-1.5 left-1/2 -translate-x-1/2 w-3 h-3 rounded-full bg-white border-2"
                        style={{ borderColor: '#2563EB' }}
                      />
                    )}
                  </motion.div>
                </div>

                <span
                  className="mt-2 text-[11px] font-semibold transition-colors"
                  style={{ color: isActive ? 'var(--text-primary)' : 'var(--text-secondary)' }}
                >
                  {item.label}
                </span>
              </button>
            );
          })}
        </div>
      </div>

      {/* Bottom Active Detail Strip */}
      {activeItem && (
        <div
          className="flex flex-wrap items-center justify-between gap-2 rounded-2xl px-3.5 py-2 text-xs font-semibold tabular-nums border"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>
            Periode <strong style={{ color: 'var(--text-primary)' }}>{activeItem.label}</strong>
          </span>
          <div className="flex items-center gap-3">
            <span style={{ color: 'var(--income)' }}>
              Masuk: {formatRp(activeItem.income || 0, { masked: hideBalances })}
            </span>
            <span style={{ color: 'var(--danger-ink)' }}>
              Keluar: {formatRp(activeItem.expense || 0, { masked: hideBalances })}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ExpensesDonutChart({ categories = [], totalExpense = 0, hideBalances = false }) {
  const top = categories.slice(0, 4);
  const size = 152;
  const strokeW = 20;
  const r = (size - strokeW) / 2;
  const c = 2 * Math.PI * r;

  let cumulative = 0;

  return (
    <div className="flex flex-col items-center gap-4">
      <div className="relative flex items-center justify-center" style={{ width: size, height: size }}>
        <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
          <circle
            cx={size / 2}
            cy={size / 2}
            r={r}
            fill="none"
            stroke="var(--gauge-track)"
            strokeWidth={strokeW}
          />
          {top.map((item, idx) => {
            const pct = totalExpense > 0 ? Number(item.spent || 0) / totalExpense : 0;
            const dash = Math.max(0, pct * c - 5);
            const offset = -cumulative * c;
            cumulative += pct;
            return (
              <motion.circle
                key={item.category}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                strokeWidth={strokeW}
                strokeDasharray={`${dash} ${c}`}
                initial={{ strokeDashoffset: c }}
                animate={{ strokeDashoffset: offset }}
                transition={{ type: 'spring', stiffness: 120, damping: 20, delay: idx * 0.08 }}
                strokeLinecap="round"
              />
            );
          })}
        </svg>

        <div className="absolute inset-0 flex flex-col items-center justify-center text-center px-3">
          <span className="text-[11px] font-medium" style={{ color: 'var(--text-secondary)' }}>
            Total
          </span>
          <span className="font-display font-bold text-sm tabular-nums truncate max-w-full" style={{ color: 'var(--text-primary)' }}>
            {formatCompactRp(totalExpense, { masked: hideBalances })}
          </span>
        </div>
      </div>

      {top.length > 0 ? (
        <div className="w-full grid grid-cols-2 gap-x-3 gap-y-2 text-xs">
          {top.map((item, idx) => (
            <div key={item.category} className="flex items-center justify-between gap-1.5 min-w-0">
              <div className="flex items-center gap-1.5 min-w-0">
                <span
                  className="w-2.5 h-2.5 rounded-full shrink-0"
                  style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
                />
                <span className="truncate font-medium" style={{ color: 'var(--text-secondary)' }}>
                  {item.category}
                </span>
              </div>
              <span className="font-bold tabular-nums shrink-0" style={{ color: 'var(--text-primary)' }}>
                {item.percent}%
              </span>
            </div>
          ))}
        </div>
      ) : (
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Belum ada pengeluaran bulan ini.
        </p>
      )}
    </div>
  );
}

export function CircularGoalRing({ percent = 0, color = '#2563EB', size = 44 }) {
  const strokeW = 4.5;
  const r = (size - strokeW) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, Number(percent) || 0));
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--gauge-track)" strokeWidth={strokeW} />
        <motion.circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeW}
          strokeDasharray={c}
          initial={{ strokeDashoffset: c }}
          animate={{ strokeDashoffset: offset }}
          transition={{ type: 'spring', stiffness: 140, damping: 22 }}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[10px] font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
        {Math.round(clamped)}%
      </span>
    </div>
  );
}
