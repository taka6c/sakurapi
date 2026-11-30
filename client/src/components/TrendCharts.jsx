import { useState } from 'react';
import { motion } from 'framer-motion';
import { formatCompactRp, formatRp } from '../lib/formatters.js';

export function DailySpendTrendChart({ data = [], hideBalances = false }) {
  const [activeIdx, setActiveIdx] = useState(data.length > 0 ? data.length - 1 : -1);

  if (data.length === 0) {
    return (
      <p className="text-sm py-6 text-center" style={{ color: 'var(--text-secondary)' }}>
        Belum ada catatan pengeluaran harian dalam 14 hari terakhir.
      </p>
    );
  }

  const limit = Number(data[0]?.limit || 0);
  const maxVal = Math.max(limit * 1.15, ...data.map((d) => Number(d.spent || 0)), 10000);
  const active = data[activeIdx] || data[data.length - 1];

  const chartH = 140;
  const barW = 14;
  const gap = 10;
  const totalW = data.length * (barW + gap) + 12;
  const limitY = limit > 0 ? chartH - (limit / maxVal) * (chartH - 16) : null;

  return (
    <div>
      {active && (
        <div
          className="mb-3 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <span className="font-semibold" style={{ color: 'var(--text-primary)' }}>
            Tanggal {active.label}: {formatRp(active.spent, { masked: hideBalances })}
          </span>
          <span
            className="font-semibold"
            style={{ color: active.exceeded ? 'var(--danger-ink)' : 'var(--text-secondary)' }}
          >
            {limit > 0
              ? (active.exceeded ? `Melebihi batas (${formatRp(limit, { masked: hideBalances })})` : `Di bawah batas (${formatRp(limit, { masked: hideBalances })})`)
              : 'Batas harian belum diatur'}
          </span>
        </div>
      )}

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${totalW} ${chartH + 28}`}
          className="w-full min-w-[320px] h-auto"
          role="img"
          aria-label="Grafik pengeluaran harian 14 hari terakhir dibandingkan batas maksimal"
        >
          {limitY !== null && (
            <g>
              <line
                x1="4"
                y1={limitY}
                x2={totalW - 4}
                y2={limitY}
                stroke="var(--danger)"
                strokeWidth="1.5"
                strokeDasharray="4 4"
              />
              <text x={totalW - 6} y={Math.max(11, limitY - 4)} textAnchor="end" fontSize="9" fill="var(--danger)" fontWeight="600">
                Batas {formatCompactRp(limit, { masked: hideBalances })}
              </text>
            </g>
          )}

          {data.map((d, idx) => {
            const h = d.spent > 0 ? Math.max(4, (d.spent / maxVal) * (chartH - 16)) : 2;
            const x = 8 + idx * (barW + gap);
            const y = chartH - h;
            const isActive = idx === activeIdx;
            const fill = d.exceeded ? 'var(--danger)' : isActive ? 'var(--sage-600)' : 'var(--sage-soft)';

            return (
              <g
                key={d.date}
                onClick={() => setActiveIdx(idx)}
                onMouseEnter={() => setActiveIdx(idx)}
                style={{ cursor: 'pointer' }}
              >
                <rect x={x - 3} y={0} width={barW + 6} height={chartH + 24} fill="transparent" />
                <motion.rect
                  x={x}
                  y={y}
                  width={barW}
                  height={h}
                  rx="4"
                  fill={fill}
                  stroke={isActive ? 'var(--text-primary)' : 'none'}
                  strokeWidth={isActive ? 1.2 : 0}
                  initial={{ scaleY: 0 }}
                  animate={{ scaleY: 1 }}
                  transition={{ delay: idx * 0.025, type: 'spring', stiffness: 260, damping: 24 }}
                  style={{ transformOrigin: `${x + barW / 2}px ${chartH}px` }}
                />
                {idx % 2 === 0 && (
                  <text
                    x={x + barW / 2}
                    y={chartH + 16}
                    textAnchor="middle"
                    fontSize="8.5"
                    fill="var(--text-secondary)"
                  >
                    {d.label}
                  </text>
                )}
              </g>
            );
          })}
        </svg>
      </div>
    </div>
  );
}

export function CashflowBarChart({ data = [], hideBalances = false }) {
  const [activeIdx, setActiveIdx] = useState(data.length > 0 ? data.length - 1 : -1);

  if (data.length === 0) {
    return (
      <p className="text-sm py-6 text-center" style={{ color: 'var(--text-secondary)' }}>
        Belum ada riwayat arus kas bulanan.
      </p>
    );
  }

  const maxVal = Math.max(...data.flatMap((d) => [Number(d.income || 0), Number(d.expense || 0)]), 10000);
  const active = data[activeIdx] || data[data.length - 1];

  const chartH = 135;
  const groupW = 48;
  const totalW = data.length * groupW + 16;

  return (
    <div>
      {active && (
        <div
          className="mb-3 rounded-2xl px-3.5 py-2.5 flex flex-wrap items-center justify-between gap-2 text-xs border"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
        >
          <span className="font-bold" style={{ color: 'var(--text-primary)' }}>
            {active.label}
          </span>
          <div className="flex flex-wrap items-center gap-3 tabular-nums font-semibold">
            <span style={{ color: 'var(--income)' }}>Masuk: {formatRp(active.income, { masked: hideBalances })}</span>
            <span style={{ color: 'var(--danger-ink)' }}>Keluar: {formatRp(active.expense, { masked: hideBalances })}</span>
          </div>
        </div>
      )}

      <div className="overflow-x-auto">
        <svg
          viewBox={`0 0 ${totalW} ${chartH + 26}`}
          className="w-full min-w-[300px] h-auto"
          role="img"
          aria-label="Grafik perbandingan pemasukan dan pengeluaran 6 bulan terakhir"
        >
          {data.map((d, idx) => {
            const xBase = 12 + idx * groupW;
            const incH = d.income > 0 ? Math.max(4, (d.income / maxVal) * (chartH - 12)) : 2;
            const expH = d.expense > 0 ? Math.max(4, (d.expense / maxVal) * (chartH - 12)) : 2;
            const isActive = idx === activeIdx;

            return (
              <g
                key={d.month}
                onClick={() => setActiveIdx(idx)}
                onMouseEnter={() => setActiveIdx(idx)}
                style={{ cursor: 'pointer' }}
              >
                <rect x={xBase - 4} y={0} width={groupW} height={chartH + 24} fill="transparent" />
                <rect
                  x={xBase}
                  y={chartH - incH}
                  width="14"
                  height={incH}
                  rx="4"
                  fill="var(--income)"
                  opacity={isActive ? 1 : 0.72}
                />
                <rect
                  x={xBase + 17}
                  y={chartH - expH}
                  width="14"
                  height={expH}
                  rx="4"
                  fill="var(--danger)"
                  opacity={isActive ? 1 : 0.72}
                />
                <text
                  x={xBase + 15}
                  y={chartH + 16}
                  textAnchor="middle"
                  fontSize="9"
                  fontWeight={isActive ? '700' : '500'}
                  fill={isActive ? 'var(--text-primary)' : 'var(--text-secondary)'}
                >
                  {d.label}
                </text>
              </g>
            );
          })}
        </svg>
      </div>

      <div className="flex items-center gap-5 mt-2 text-xs font-medium" style={{ color: 'var(--text-secondary)' }}>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--income)' }} aria-hidden="true" />
          Pemasukan
        </span>
        <span className="inline-flex items-center gap-1.5">
          <span className="w-2.5 h-2.5 rounded-sm" style={{ backgroundColor: 'var(--danger)' }} aria-hidden="true" />
          Pengeluaran
        </span>
      </div>
    </div>
  );
}
