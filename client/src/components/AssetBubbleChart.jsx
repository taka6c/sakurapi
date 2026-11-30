import { useState, useMemo } from 'react';
import { motion } from 'framer-motion';
import { formatCompactRp, formatRp } from '../lib/formatters.js';

const BUBBLE_TONES = [
  { lightBg: '#DFF0E4', lightInk: '#163822', darkBg: '#23422E', darkInk: '#DCF2E3' },
  { lightBg: '#E1EEF8', lightInk: '#13314A', darkBg: '#1D374B', darkInk: '#D9ECFB' },
  { lightBg: '#FCE8E4', lightInk: '#591A13', darkBg: '#46211D', darkInk: '#FCDCD7' },
  { lightBg: '#F6EED9', lightInk: '#4D3507', darkBg: '#3D3014', darkInk: '#F7E9C4' },
  { lightBg: '#E8E4F8', lightInk: '#2E2059', darkBg: '#2E254D', darkInk: '#E6E0FC' },
  { lightBg: '#E0F2F1', lightInk: '#103D3B', darkBg: '#1B3D3B', darkInk: '#D4F2F0' }
];

function computeBubbleLayout(items) {
  const top = items.slice(0, 6);
  if (top.length === 0) return [];
  const maxPct = Math.max(...top.map((i) => i.percent), 1);

  const circles = top.map((item, idx) => {
    const ratio = Math.sqrt(Math.max(item.percent, 4) / maxPct);
    const r = Math.round(30 + ratio * 24); // 30..54 radius in 420x300 viewBox
    return { ...item, r, toneIndex: idx % BUBBLE_TONES.length, x: 210, y: 150 };
  });

  // Deterministic spiral placement guaranteeing zero overlap inside 420x300
  const placed = [];
  for (let i = 0; i < circles.length; i++) {
    const c = circles[i];
    if (i === 0) {
      c.x = 210;
      c.y = 150;
      placed.push(c);
      continue;
    }
    let found = false;
    for (let dist = 10; dist <= 260 && !found; dist += 4) {
      for (let angleStep = 0; angleStep < 48; angleStep++) {
        const angle = (angleStep * Math.PI * 2) / 48 + i * 0.75;
        const cx = 210 + Math.cos(angle) * dist;
        const cy = 150 + Math.sin(angle) * dist * 0.72;
        if (cx - c.r < 8 || cx + c.r > 412 || cy - c.r < 8 || cy + c.r > 292) continue;
        const collides = placed.some((p) => {
          const dx = p.x - cx;
          const dy = p.y - cy;
          return Math.hypot(dx, dy) < p.r + c.r + 8;
        });
        if (!collides) {
          c.x = cx;
          c.y = cy;
          placed.push(c);
          found = true;
          break;
        }
      }
    }
    if (!found) {
      // Fallback: shrink radius slightly and place on outer non-overlapping slot
      c.r = Math.min(c.r, 32);
      for (let dist = 80; dist <= 280 && !found; dist += 4) {
        for (let angleStep = 0; angleStep < 48; angleStep++) {
          const angle = (angleStep * Math.PI * 2) / 48;
          const cx = 210 + Math.cos(angle) * dist;
          const cy = 150 + Math.sin(angle) * dist * 0.72;
          if (cx - c.r < 8 || cx + c.r > 412 || cy - c.r < 8 || cy + c.r > 292) continue;
          const collides = placed.some((p) => Math.hypot(p.x - cx, p.y - cy) < p.r + c.r + 6);
          if (!collides) {
            c.x = cx;
            c.y = cy;
            placed.push(c);
            found = true;
            break;
          }
        }
      }
    }
  }
  return placed;
}

export default function AssetBubbleChart({ allocation = [], hideBalances = false, theme = 'light' }) {
  const [viewMode, setViewMode] = useState('bubbles');
  const [selectedId, setSelectedId] = useState(null);

  const circles = useMemo(() => computeBubbleLayout(allocation), [allocation]);
  const selected = allocation.find((a) => a.id === selectedId) || allocation[0] || null;

  if (allocation.length === 0) {
    return (
      <div className="rounded-2xl p-6 text-center border" style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}>
        <p className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          Belum ada dompet dengan saldo positif untuk ditampilkan.
        </p>
      </div>
    );
  }

  return (
    <div>
      <div className="flex items-center justify-between gap-3 mb-3">
        <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
          Ketuk gelembung atau baris dompet untuk melihat rincian porsi aset.
        </p>
        <div
          className="inline-flex rounded-full p-1 border shrink-0"
          style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
          role="group"
          aria-label="Mode tampilan alokasi aset"
        >
          <button
            type="button"
            onClick={() => setViewMode('bubbles')}
            className="min-h-9 px-3 rounded-full text-xs font-semibold transition-colors"
            style={{
              backgroundColor: viewMode === 'bubbles' ? 'var(--sage-btn)' : 'transparent',
              color: viewMode === 'bubbles' ? '#FFFFFF' : 'var(--text-secondary)'
            }}
          >
            Gelembung
          </button>
          <button
            type="button"
            onClick={() => setViewMode('list')}
            className="min-h-9 px-3 rounded-full text-xs font-semibold transition-colors"
            style={{
              backgroundColor: viewMode === 'list' ? 'var(--sage-btn)' : 'transparent',
              color: viewMode === 'list' ? '#FFFFFF' : 'var(--text-secondary)'
            }}
          >
            Daftar
          </button>
        </div>
      </div>

      {viewMode === 'bubbles' ? (
        <div>
          <svg viewBox="0 0 420 300" className="w-full h-auto max-h-72 mx-auto" role="img" aria-label="Grafik gelembung alokasi aset">
            {circles.map((c, idx) => {
              const tone = BUBBLE_TONES[c.toneIndex];
              const fill = theme === 'dark' ? tone.darkBg : tone.lightBg;
              const ink = theme === 'dark' ? tone.darkInk : tone.lightInk;
              const isSelected = selected?.id === c.id;
              return (
                <motion.g
                  key={c.id}
                  initial={{ scale: 0.7, opacity: 0 }}
                  animate={{ scale: isSelected ? 1.05 : 1, opacity: 1 }}
                  whileHover={{ scale: 1.07 }}
                  whileTap={{ scale: 0.94 }}
                  transition={{ delay: idx * 0.04, type: 'spring', stiffness: 280, damping: 20 }}
                  style={{ transformOrigin: `${c.x}px ${c.y}px`, cursor: 'pointer' }}
                  onClick={() => setSelectedId(c.id)}
                  tabIndex={0}
                  role="button"
                  aria-label={`${c.name}: ${c.percent}% (${formatRp(c.amount, { masked: hideBalances })})`}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter' || e.key === ' ') {
                      e.preventDefault();
                      setSelectedId(c.id);
                    }
                  }}
                >
                  <circle
                    cx={c.x}
                    cy={c.y}
                    r={c.r}
                    fill={fill}
                    stroke={isSelected ? 'var(--sage-600)' : 'transparent'}
                    strokeWidth={isSelected ? 2.5 : 0}
                  />
                  <text
                    x={c.x}
                    y={c.y - c.r * 0.22}
                    textAnchor="middle"
                    fill={ink}
                    fontSize={c.r > 48 ? 10 : 8.5}
                    fontWeight="600"
                  >
                    {formatCompactRp(c.amount, { masked: hideBalances })}
                  </text>
                  <text
                    x={c.x}
                    y={c.y + 1}
                    textAnchor="middle"
                    fill={ink}
                    fontSize={c.r > 48 ? 10 : 8.5}
                    fontWeight="500"
                  >
                    {c.name.length > 12 ? `${c.name.slice(0, 11)}..` : c.name}
                  </text>
                  <text
                    x={c.x}
                    y={c.y + c.r * 0.36}
                    textAnchor="middle"
                    fill={ink}
                    fontSize={c.r > 52 ? 17 : 13}
                    fontWeight="700"
                    fontFamily="Outfit, sans-serif"
                  >
                    {Math.round(c.percent)}%
                  </text>
                </motion.g>
              );
            })}
          </svg>

          {selected && (
            <div
              className="mt-3 rounded-2xl px-4 py-3 flex items-center justify-between gap-3 border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <div>
                <p className="text-sm font-bold font-display" style={{ color: 'var(--text-primary)' }}>
                  {selected.name}
                </p>
                <p className="text-xs" style={{ color: 'var(--text-secondary)' }}>
                  Porsi {selected.percent}% dari total aset positif
                </p>
              </div>
              <p className="font-display font-bold text-base tabular-nums" style={{ color: 'var(--text-primary)' }}>
                {formatRp(selected.amount, { masked: hideBalances })}
              </p>
            </div>
          )}
        </div>
      ) : (
        <div className="space-y-2.5">
          {allocation.map((item) => (
            <div
              key={item.id}
              className="rounded-2xl p-3 border"
              style={{ backgroundColor: 'var(--bg-subtle)', borderColor: 'var(--border-subtle)' }}
            >
              <div className="flex items-center justify-between gap-3 text-sm font-semibold">
                <span>{item.name}</span>
                <span className="tabular-nums">
                  {formatRp(item.amount, { masked: hideBalances })} ({item.percent}%)
                </span>
              </div>
              <div className="h-2 rounded-full mt-2 overflow-hidden" style={{ backgroundColor: 'var(--gauge-track)' }}>
                <div
                  className="h-full rounded-full"
                  style={{ width: `${Math.min(100, item.percent)}%`, backgroundColor: 'var(--sage-600)' }}
                />
              </div>
            </div>
          ))}
        </div>
      )}
    </div>
  );
}
