import { useState } from 'react';
import { formatCompactRp, formatRp } from '../lib/formatters.js';

const DONUT_COLORS = ['#7C5CFC', '#48C9B0', '#D982E6', '#3B82F6', '#F5B041', '#FF6B8B'];

function buildSmoothPath(points) {
  if (points.length === 0) return '';
  if (points.length === 1) return `M ${points[0].x} ${points[0].y}`;
  let d = `M ${points[0].x} ${points[0].y}`;
  for (let i = 0; i < points.length - 1; i++) {
    const p0 = points[i];
    const p1 = points[i + 1];
    const cx = (p0.x + p1.x) / 2;
    d += ` C ${cx} ${p0.y}, ${cx} ${p1.y}, ${p1.x} ${p1.y}`;
  }
  return d;
}

export function TransactionsAreaChart({ data = [], hideBalances = false }) {
  const [hoveredIdx, setHoveredIdx] = useState(null);

  if (!data || data.length === 0) {
    return (
      <div className="h-48 flex items-center justify-center text-xs" style={{ color: 'var(--text-secondary)' }}>
        Belum ada data transaksi untuk ditampilkan.
      </div>
    );
  }

  const width = 560;
  const height = 190;
  const padLeft = 44;
  const padRight = 14;
  const padTop = 18;
  const padBottom = 28;
  const plotW = width - padLeft - padRight;
  const plotH = height - padTop - padBottom;

  const maxVal = Math.max(
    1,
    ...data.map((d) => Math.max(Number(d.income || 0), Number(d.expense || 0)))
  );

  const stepX = data.length > 1 ? plotW / (data.length - 1) : plotW;
  const incPoints = data.map((d, i) => ({
    x: padLeft + i * stepX,
    y: padTop + plotH - (Number(d.income || 0) / maxVal) * plotH,
    val: Number(d.income || 0),
    label: d.label
  }));
  const expPoints = data.map((d, i) => ({
    x: padLeft + i * stepX,
    y: padTop + plotH - (Number(d.expense || 0) / maxVal) * plotH,
    val: Number(d.expense || 0),
    label: d.label
  }));

  const incPath = buildSmoothPath(incPoints);
  const expPath = buildSmoothPath(expPoints);
  const incArea = `${incPath} L ${incPoints[incPoints.length - 1].x} ${padTop + plotH} L ${incPoints[0].x} ${padTop + plotH} Z`;
  const expArea = `${expPath} L ${expPoints[expPoints.length - 1].x} ${padTop + plotH} L ${expPoints[0].x} ${padTop + plotH} Z`;

  const activeIdx = hoveredIdx !== null ? hoveredIdx : Math.max(0, data.length - 1);
  const activeInc = incPoints[activeIdx];
  const activeExp = expPoints[activeIdx];

  return (
    <div className="relative">
      <svg
        viewBox={`0 0 ${width} ${height}`}
        className="w-full h-auto overflow-visible"
        role="img"
        aria-label="Grafik tren pemasukan dan pengeluaran"
      >
        <defs>
          <linearGradient id="finityIncGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#7C5CFC" stopOpacity="0.45" />
            <stop offset="100%" stopColor="#7C5CFC" stopOpacity="0.0" />
          </linearGradient>
          <linearGradient id="finityExpGrad" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="#48C9B0" stopOpacity="0.28" />
            <stop offset="100%" stopColor="#48C9B0" stopOpacity="0.0" />
          </linearGradient>
        </defs>

        {/* Horizontal dashed grid lines */}
        {[0, 0.33, 0.66, 1].map((ratio, idx) => {
          const y = padTop + plotH * (1 - ratio);
          const tickVal = Math.round(maxVal * ratio);
          return (
            <g key={idx}>
              <line
                x1={padLeft}
                y1={y}
                x2={width - padRight}
                y2={y}
                stroke="var(--border-subtle)"
                strokeDasharray="3 4"
                strokeWidth="1"
              />
              <text
                x={padLeft - 8}
                y={y + 3}
                textAnchor="end"
                fontSize="10"
                fill="var(--text-secondary)"
              >
                {hideBalances ? '•••' : formatCompactRp(tickVal).replace('Rp ', '')}
              </text>
            </g>
          );
        })}

        {/* Area fills */}
        <path d={incArea} fill="url(#finityIncGrad)" />
        <path d={expArea} fill="url(#finityExpGrad)" />

        {/* Lines */}
        <path d={incPath} fill="none" stroke="#7C5CFC" strokeWidth="2.5" strokeLinecap="round" />
        <path d={expPath} fill="none" stroke="#48C9B0" strokeWidth="2.2" strokeLinecap="round" />

        {/* Active vertical guide & dots */}
        {activeInc && (
          <g>
            <line
              x1={activeInc.x}
              y1={padTop}
              x2={activeInc.x}
              y2={padTop + plotH}
              stroke="var(--border-subtle)"
              strokeDasharray="3 3"
              strokeWidth="1"
            />
            <circle cx={activeInc.x} cy={activeInc.y} r="5" fill="#7C5CFC" stroke="#FFFFFF" strokeWidth="2" />
            {activeExp && (
              <circle cx={activeExp.x} cy={activeExp.y} r="4.5" fill="#48C9B0" stroke="#FFFFFF" strokeWidth="2" />
            )}
          </g>
        )}

        {/* X-axis labels & invisible hover targets */}
        {data.map((d, i) => {
          const x = padLeft + i * stepX;
          return (
            <g key={d.month || i}>
              <text
                x={x}
                y={height - 6}
                textAnchor="middle"
                fontSize="10"
                fontWeight={activeIdx === i ? '700' : '500'}
                fill={activeIdx === i ? 'var(--text-primary)' : 'var(--text-secondary)'}
              >
                {d.label}
              </text>
              <rect
                x={x - stepX / 2}
                y={padTop}
                width={Math.max(20, stepX)}
                height={plotH + 20}
                fill="transparent"
                onMouseEnter={() => setHoveredIdx(i)}
                onClick={() => setHoveredIdx(i)}
                style={{ cursor: 'pointer' }}
              />
            </g>
          );
        })}
      </svg>

      {/* Active Tooltip Pill */}
      {activeInc && (
        <div
          className="mt-2 flex flex-wrap items-center justify-between gap-2 rounded-xl px-3 py-1.5 text-[11px] font-semibold tabular-nums border"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <span style={{ color: 'var(--text-secondary)' }}>{activeInc.label}</span>
          <div className="flex items-center gap-3">
            <span style={{ color: '#8B6EFF' }}>
              Masuk: {formatRp(activeInc.val, { masked: hideBalances })}
            </span>
            <span style={{ color: '#48C9B0' }}>
              Keluar: {formatRp(activeExp?.val || 0, { masked: hideBalances })}
            </span>
          </div>
        </div>
      )}
    </div>
  );
}

export function ExpensesDonutChart({ categories = [], totalExpense = 0, hideBalances = false }) {
  const top = categories.slice(0, 4);
  const size = 148;
  const strokeW = 18;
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
            const dash = Math.max(0, pct * c - 4);
            const offset = -cumulative * c;
            cumulative += pct;
            return (
              <circle
                key={item.category}
                cx={size / 2}
                cy={size / 2}
                r={r}
                fill="none"
                stroke={DONUT_COLORS[idx % DONUT_COLORS.length]}
                strokeWidth={strokeW}
                strokeDasharray={`${dash} ${c}`}
                strokeDashoffset={offset}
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
            <div key={item.category} className="flex items-center gap-2 min-w-0">
              <span
                className="w-2.5 h-2.5 rounded-full shrink-0"
                style={{ backgroundColor: DONUT_COLORS[idx % DONUT_COLORS.length] }}
              />
              <span className="truncate font-medium" style={{ color: 'var(--text-secondary)' }}>
                {item.category}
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

export function CircularGoalRing({ percent = 0, color = '#7C5CFC', size = 44 }) {
  const strokeW = 4.5;
  const r = (size - strokeW) / 2;
  const c = 2 * Math.PI * r;
  const clamped = Math.min(100, Math.max(0, Number(percent) || 0));
  const offset = c - (clamped / 100) * c;

  return (
    <div className="relative flex items-center justify-center shrink-0" style={{ width: size, height: size }}>
      <svg width={size} height={size} viewBox={`0 0 ${size} ${size}`} className="-rotate-90">
        <circle cx={size / 2} cy={size / 2} r={r} fill="none" stroke="var(--gauge-track)" strokeWidth={strokeW} />
        <circle
          cx={size / 2}
          cy={size / 2}
          r={r}
          fill="none"
          stroke={color}
          strokeWidth={strokeW}
          strokeDasharray={c}
          strokeDashoffset={offset}
          strokeLinecap="round"
        />
      </svg>
      <span className="absolute text-[10px] font-bold tabular-nums" style={{ color: 'var(--text-primary)' }}>
        {Math.round(clamped)}%
      </span>
    </div>
  );
}
