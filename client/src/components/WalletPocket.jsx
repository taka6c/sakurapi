import { useState } from 'react';
import { motion, AnimatePresence } from 'framer-motion';
import { CARD_THEMES, formatRp } from '../lib/formatters.js';
import { EyeIcon, EyeOffIcon, PlusIcon, EditIcon, ChevronRightIcon } from './Icons.jsx';

export default function WalletPocket({
  accounts = [],
  summary = { netWorth: 0, totalAssets: 0, totalLiabilities: 0 },
  settings = {},
  hideBalances = false,
  onToggleHide,
  onAddAccount,
  onEditAccount
}) {
  const [expanded, setExpanded] = useState(false);

  const visibleAccounts = expanded ? accounts : accounts.slice(0, 5);
  const initials = (settings.profile_initials || 'SR').slice(0, 2).toUpperCase();
  const avatarSrc = settings.profile_avatar || '';

  return (
    <section aria-label="Ringkasan Dompet dan Kekayaan Bersih" className="relative">
      {accounts.length > 0 && (
        <div className="flex items-center justify-between mb-2 px-1">
          <span className="text-xs font-semibold" style={{ color: 'var(--text-secondary)' }}>
            {accounts.length} Dompet Terhubung
          </span>
          <button
            type="button"
            onClick={() => setExpanded((prev) => !prev)}
            aria-expanded={expanded}
            className="min-h-11 px-3 py-1.5 rounded-xl text-xs font-semibold flex items-center gap-1 transition-colors"
            style={{ color: 'var(--sage-600)' }}
          >
            <span>{expanded ? 'Tutup Kartu' : 'Lihat Semua'}</span>
            <ChevronRightIcon
              size={14}
              className={`transition-transform duration-200 ${expanded ? 'rotate-90' : ''}`}
            />
          </button>
        </div>
      )}

      {/* Stacked / Expanded Bank & E-Wallet Card Deck peeking from the pocket rim */}
      {accounts.length > 0 && (
        <div className="px-3 relative z-10">
          <motion.div layout className="flex flex-col">
            <AnimatePresence initial={false}>
              {visibleAccounts.map((acc, index) => {
                const theme = CARD_THEMES[acc.color_theme] || CARD_THEMES.sage;
                const isFirst = index === 0;
                const overlapClass = expanded
                  ? (isFirst ? '' : 'mt-2.5')
                  : (isFirst ? '' : '-mt-7 sm:-mt-8');
                const availableCredit = acc.type === 'credit' && acc.credit_limit > 0
                  ? Math.max(0, Number(acc.credit_limit) + Number(acc.balance))
                  : null;

                return (
                  <motion.div
                    key={acc.id}
                    layout
                    initial={{ opacity: 0, y: 12 }}
                    animate={{ opacity: 1, y: 0 }}
                    exit={{ opacity: 0, y: -8 }}
                    transition={{ type: 'spring', stiffness: 360, damping: 28 }}
                    style={{
                      background: theme.bg,
                      boxShadow: 'var(--shadow-card-stack)',
                      zIndex: index + 1
                    }}
                    className={`rounded-t-2xl ${expanded ? 'rounded-b-2xl' : 'rounded-b-lg'} px-4 py-3 text-white border border-white/15 ${overlapClass}`}
                  >
                    <div className="flex items-center justify-between gap-3">
                      <button
                        type="button"
                        onClick={() => (expanded ? onEditAccount(acc) : setExpanded(true))}
                        className="flex-1 min-w-0 text-left flex items-center justify-between gap-3 min-h-11"
                        aria-label={expanded ? `Ubah dompet ${acc.name}` : `Buka kartu ${acc.name}`}
                      >
                        <div className="min-w-0">
                          <div className="flex items-center gap-2">
                            <span
                              className="inline-block w-2.5 h-2.5 rounded-full shrink-0"
                              style={{ backgroundColor: theme.chip }}
                              aria-hidden="true"
                            />
                            <span className="font-display font-bold text-sm sm:text-base truncate">
                              {acc.name}
                            </span>
                          </div>
                          {(expanded || acc.provider) && (
                            <p className="text-xs text-white/80 truncate mt-0.5 pl-4">
                              {acc.provider || acc.type}
                              {availableCredit !== null && !hideBalances
                                ? ` - Limit sisa ${formatRp(availableCredit)}`
                                : ''}
                            </p>
                          )}
                        </div>
                        <div className="text-right shrink-0">
                          <p className="font-display font-bold text-sm sm:text-base tabular-nums">
                            {formatRp(acc.balance, { masked: hideBalances })}
                          </p>
                        </div>
                      </button>

                      {expanded && (
                        <button
                          type="button"
                          onClick={() => onEditAccount(acc)}
                          aria-label={`Edit ${acc.name}`}
                          className="min-w-11 min-h-11 flex items-center justify-center rounded-xl bg-white/15 hover:bg-white/25 text-white shrink-0 transition-colors"
                        >
                          <EditIcon size={16} />
                        </button>
                      )}
                    </div>
                  </motion.div>
                );
              })}
            </AnimatePresence>
          </motion.div>
        </div>
      )}

      {/* Tactile Sage Leather Wallet Pocket */}
      <div
        className={`pocket-surface rounded-3xl p-5 sm:p-6 border border-white/15 relative z-20 ${accounts.length > 0 && !expanded ? '-mt-4' : 'mt-2'}`}
        style={{ boxShadow: 'var(--shadow-lift)' }}
      >
        {/* Subtle pocket lip curve */}
        <div
          className="absolute top-0 left-1/2 -translate-x-1/2 w-28 h-2.5 rounded-b-full bg-black/15"
          aria-hidden="true"
        />

        <div className="relative z-10 flex items-start justify-between gap-4">
          <div className="inline-flex items-center px-3 py-1 rounded-xl bg-white/15 border border-white/15">
            <span className="text-xs font-medium tracking-tight" style={{ color: 'var(--pocket-ink-soft)' }}>
              keuangan terkendali
            </span>
          </div>

          {avatarSrc ? (
            <img
              src={avatarSrc}
              alt={settings.profile_name || 'Foto profil'}
              width={48}
              height={48}
              className="w-12 h-12 rounded-2xl object-cover border-2 border-white/25 shrink-0"
            />
          ) : (
            <div
              className="w-12 h-12 rounded-2xl flex items-center justify-center font-display font-bold text-base border border-white/25 bg-white/15 shrink-0"
              style={{ color: 'var(--pocket-ink)' }}
              aria-label={`Inisial profil ${initials}`}
            >
              {initials}
            </div>
          )}
        </div>

        <div className="relative z-10 mt-6 flex items-end justify-between gap-4">
          <div className="min-w-0">
            <div className="flex items-center gap-1.5">
              <span className="text-xs sm:text-sm font-medium" style={{ color: 'var(--pocket-ink-soft)' }}>
                Total Kekayaan Bersih
              </span>
              <button
                type="button"
                onClick={onToggleHide}
                aria-label={hideBalances ? 'Tampilkan nominal saldo' : 'Sembunyikan nominal saldo'}
                className="min-w-11 min-h-11 -my-2 flex items-center justify-center rounded-xl hover:bg-white/15 transition-colors"
                style={{ color: 'var(--pocket-ink)' }}
              >
                {hideBalances ? <EyeOffIcon size={17} /> : <EyeIcon size={17} />}
              </button>
            </div>
            <p
              className="font-display font-bold text-2xl sm:text-4xl tracking-tight tabular-nums mt-0.5 truncate"
              style={{ color: 'var(--pocket-ink)' }}
            >
              {formatRp(summary.netWorth, { masked: hideBalances })}
            </p>
            {accounts.length > 0 && (
              <p className="text-xs mt-1.5 tabular-nums" style={{ color: 'var(--pocket-ink-soft)' }}>
                Aset {formatRp(summary.totalAssets, { masked: hideBalances })}
                {summary.totalLiabilities > 0
                  ? ` | Tagihan ${formatRp(summary.totalLiabilities, { masked: hideBalances })}`
                  : ''}
              </p>
            )}
          </div>

          <button
            type="button"
            onClick={onAddAccount}
            aria-label="Tambah dompet atau rekening baru"
            className="min-w-12 min-h-12 w-12 h-12 rounded-full bg-white/20 hover:bg-white/30 border border-white/25 flex items-center justify-center text-white shrink-0 transition-transform active:scale-95"
          >
            <PlusIcon size={22} />
          </button>
        </div>
      </div>
    </section>
  );
}
