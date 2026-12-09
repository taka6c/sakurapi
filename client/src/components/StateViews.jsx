import { useEffect } from 'react';
import { AnimatePresence, motion } from 'framer-motion';
import { CloseIcon } from './Icons.jsx';

export function LoadingState({ label = 'Memuat data keuangan...' }) {
  return (
    <div
      role="status"
      aria-live="polite"
      className="rounded-3xl p-6 border"
      style={{ backgroundColor: 'var(--bg-surface)', borderColor: 'var(--border-subtle)' }}
    >
      <div className="flex items-center gap-3 mb-4">
        <span
          className="inline-block w-5 h-5 rounded-full border-2 border-t-transparent animate-spin"
          style={{ borderColor: 'var(--sage-600)', borderTopColor: 'transparent' }}
          aria-hidden="true"
        />
        <span className="text-sm font-medium" style={{ color: 'var(--text-secondary)' }}>
          {label}
        </span>
      </div>
      <div className="space-y-3" aria-hidden="true">
        <div className="h-24 rounded-2xl animate-pulse" style={{ backgroundColor: 'var(--bg-subtle)' }} />
        <div className="h-14 rounded-2xl animate-pulse" style={{ backgroundColor: 'var(--bg-subtle)' }} />
      </div>
    </div>
  );
}

export function ErrorState({ title = 'Data gagal dimuat', message, onRetry }) {
  return (
    <div
      role="alert"
      className="rounded-3xl p-6 border"
      style={{
        backgroundColor: 'var(--danger-bg)',
        borderColor: 'var(--danger)',
        color: 'var(--danger-ink)'
      }}
    >
      <h2 className="text-base font-bold font-display">{title}</h2>
      <p className="text-sm mt-1 opacity-90">
        {message || 'Periksa koneksi server lokal Anda lalu muat ulang.'}
      </p>
      {onRetry && (
        <button
          type="button"
          onClick={onRetry}
          className="mt-4 min-h-11 px-4 py-2 rounded-xl text-sm font-semibold text-white transition-opacity hover:opacity-90"
          style={{ backgroundColor: 'var(--danger)' }}
        >
          Coba Muat Ulang
        </button>
      )}
    </div>
  );
}

export function EmptyState({ title, description, actionLabel, onAction, secondaryLabel, onSecondary }) {
  return (
    <div
      className="rounded-3xl p-7 text-center border"
      style={{
        backgroundColor: 'var(--bg-surface)',
        borderColor: 'var(--border-subtle)'
      }}
    >
      <h3 className="text-lg font-bold font-display" style={{ color: 'var(--text-primary)' }}>
        {title}
      </h3>
      <p className="text-sm mt-2 max-w-md mx-auto leading-relaxed" style={{ color: 'var(--text-secondary)' }}>
        {description}
      </p>
      {(actionLabel || secondaryLabel) && (
        <div className="mt-5 flex flex-wrap items-center justify-center gap-3">
          {actionLabel && onAction && (
            <button
              type="button"
              onClick={onAction}
              className="min-h-11 px-5 py-2.5 rounded-xl text-sm font-semibold text-white transition-transform active:scale-[0.98]"
              style={{ backgroundColor: 'var(--sage-btn)' }}
            >
              {actionLabel}
            </button>
          )}
          {secondaryLabel && onSecondary && (
            <button
              type="button"
              onClick={onSecondary}
              className="min-h-11 px-5 py-2.5 rounded-xl text-sm font-semibold border transition-colors"
              style={{
                backgroundColor: 'var(--bg-subtle)',
                borderColor: 'var(--border-subtle)',
                color: 'var(--text-primary)'
              }}
            >
              {secondaryLabel}
            </button>
          )}
        </div>
      )}
    </div>
  );
}

export function Modal({ open, onClose, title, subtitle, role = 'dialog', maxWidth = 'max-w-lg', children }) {
  useEffect(() => {
    if (!open) return;
    function onKeyDown(e) {
      if (e.key === 'Escape') {
        onClose();
      }
    }
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  }, [open, onClose]);

  return (
    <AnimatePresence>
      {open && (
        <div className="fixed inset-0 z-[60] flex items-end sm:items-center justify-center p-0 sm:p-4">
          <motion.div
            initial={{ opacity: 0 }}
            animate={{ opacity: 1 }}
            exit={{ opacity: 0 }}
            transition={{ duration: 0.18 }}
            className="fixed inset-0 bg-black/50"
            onClick={onClose}
            aria-hidden="true"
          />
          <motion.div
            role={role}
            aria-modal="true"
            aria-label={title}
            initial={{ opacity: 0, y: 24, scale: 0.98 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 18, scale: 0.98 }}
            transition={{ type: 'spring', stiffness: 360, damping: 30 }}
            className={`relative z-10 w-full ${maxWidth} max-h-[90dvh] overflow-y-auto rounded-t-3xl sm:rounded-3xl border p-5 sm:p-6 safe-pb`}
            style={{
              backgroundColor: 'var(--bg-surface)',
              borderColor: 'var(--border-subtle)',
              boxShadow: 'var(--shadow-lift)'
            }}
          >
            <div className="flex items-start justify-between gap-4 mb-4">
              <div>
                <h2 className="text-xl font-bold font-display" style={{ color: 'var(--text-primary)' }}>
                  {title}
                </h2>
                {subtitle && (
                  <p className="text-sm mt-0.5" style={{ color: 'var(--text-secondary)' }}>
                    {subtitle}
                  </p>
                )}
              </div>
              <button
                type="button"
                onClick={onClose}
                aria-label={`Tutup ${title}`}
                className="min-w-11 min-h-11 flex items-center justify-center rounded-xl border transition-colors"
                style={{
                  backgroundColor: 'var(--bg-subtle)',
                  borderColor: 'var(--border-subtle)',
                  color: 'var(--text-primary)'
                }}
              >
                <CloseIcon size={18} />
              </button>
            </div>
            {children}
          </motion.div>
        </div>
      )}
    </AnimatePresence>
  );
}
