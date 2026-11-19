import { motion } from 'framer-motion';
import { formatRp } from '../lib/formatters.js';
import { BellAlarmIcon } from './Icons.jsx';
import { Modal } from './StateViews.jsx';

export default function DailyAlarmModal({
  open,
  dailyBudget,
  onClose,
  onMuteToday,
  onOpenSettings
}) {
  if (!dailyBudget) return null;

  const excess = Math.max(0, Number(dailyBudget.spent || 0) - Number(dailyBudget.limit || 0));

  return (
    <Modal
      open={open}
      onClose={onClose}
      role="alertdialog"
      title="Alarm Batas Budget Harian"
      subtitle="Pengeluaran Anda hari ini telah mencapai batas maksimal yang ditetapkan."
      maxWidth="max-w-md"
    >
      <div
        className="rounded-2xl p-4 border mb-5"
        style={{
          backgroundColor: 'var(--danger-bg)',
          borderColor: 'var(--danger)',
          color: 'var(--danger-ink)'
        }}
      >
        <div className="flex items-center gap-3">
          <motion.div
            animate={{ rotate: [0, -12, 12, -8, 8, 0] }}
            transition={{ duration: 0.65, repeat: 2 }}
            className="w-12 h-12 rounded-2xl flex items-center justify-center text-white shrink-0"
            style={{ backgroundColor: 'var(--danger)' }}
          >
            <BellAlarmIcon size={24} />
          </motion.div>
          <div>
            <p className="text-xs font-semibold uppercase tracking-wide">
              Status: {dailyBudget.percent}% Terpakai
            </p>
            <p className="font-display font-bold text-xl tabular-nums mt-0.5">
              {formatRp(dailyBudget.spent)}
            </p>
          </div>
        </div>

        <dl className="grid grid-cols-2 gap-3 mt-4 pt-3 border-t border-current/15 text-xs">
          <div>
            <dt className="opacity-80">Batas Harian Anda</dt>
            <dd className="font-bold text-sm tabular-nums mt-0.5">{formatRp(dailyBudget.limit)}</dd>
          </div>
          <div>
            <dt className="opacity-80">{excess > 0 ? 'Melebihi Batas' : 'Sisa Harian'}</dt>
            <dd className="font-bold text-sm tabular-nums mt-0.5">
              {excess > 0 ? formatRp(excess) : 'Rp 0'}
            </dd>
          </div>
        </dl>
      </div>

      <div className="flex flex-col gap-2.5">
        <button
          type="button"
          onClick={onClose}
          className="w-full min-h-12 px-4 py-3 rounded-xl text-sm font-bold text-white transition-opacity hover:opacity-95"
          style={{ backgroundColor: 'var(--danger)' }}
        >
          Matikan Suara & Tutup
        </button>
        <div className="grid grid-cols-2 gap-2.5">
          <button
            type="button"
            onClick={onMuteToday}
            className="min-h-11 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)'
            }}
          >
            Mute Alarm Hari Ini
          </button>
          <button
            type="button"
            onClick={onOpenSettings}
            className="min-h-11 px-3 py-2.5 rounded-xl text-xs font-semibold border transition-colors"
            style={{
              backgroundColor: 'var(--bg-subtle)',
              borderColor: 'var(--border-subtle)',
              color: 'var(--text-primary)'
            }}
          >
            Ubah Batas Harian
          </button>
        </div>
      </div>
    </Modal>
  );
}
