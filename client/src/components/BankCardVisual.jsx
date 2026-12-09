import {
  CARD_THEMES,
  formatPlainAmount,
  getAccountOwner,
  resolveCardPreset
} from '../lib/formatters.js';

function EmvChip({ dark = false }) {
  const fill = dark ? '#C9B37E' : '#D6D9DF';
  const stroke = dark ? '#7C6530' : '#7B828E';
  return (
    <svg width="36" height="27" viewBox="0 0 36 27" fill="none" aria-hidden="true" className="shrink-0">
      <rect x="0.75" y="0.75" width="34.5" height="25.5" rx="5" fill={fill} stroke={stroke} strokeWidth="1.2" />
      <path d="M12 1V26M24 1V26M1 9.5H12M24 9.5H35M1 17.5H12M24 17.5H35" stroke={stroke} strokeWidth="1.1" />
      <rect x="12" y="8" width="12" height="11" rx="2" stroke={stroke} strokeWidth="1.1" />
    </svg>
  );
}

function ContactlessWaves({ color = 'rgba(255,255,255,0.75)' }) {
  return (
    <svg width="18" height="20" viewBox="0 0 20 22" fill="none" aria-hidden="true" className="shrink-0">
      <path d="M4.5 7.8C6 9.6 6 12.4 4.5 14.2" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M8.5 5.5C11 8.6 11 13.4 8.5 16.5" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
      <path d="M12.5 3.3C16 7.7 16 14.3 12.5 18.7" stroke={color} strokeWidth="1.8" strokeLinecap="round" />
    </svg>
  );
}

function MandiriBatikBorder() {
  return (
    <svg
      viewBox="0 0 360 44"
      preserveAspectRatio="none"
      className="absolute inset-x-0 top-0 w-full h-11 opacity-90 pointer-events-none"
      aria-hidden="true"
    >
      <defs>
        <pattern id="mandiri-batik" x="0" y="0" width="45" height="44" patternUnits="userSpaceOnUse">
          <rect width="45" height="44" fill="#1A1510" />
          <path d="M22.5 4C29 10 34 15 39 22C34 29 29 34 22.5 40C16 34 11 29 6 22C11 15 16 10 22.5 4Z" fill="#7C5318" stroke="#EAB308" strokeWidth="1.2" />
          <circle cx="22.5" cy="22" r="5" fill="#D97706" stroke="#FDE68A" strokeWidth="1" />
          <circle cx="0" cy="0" r="7" fill="#0F766E" opacity="0.7" />
          <circle cx="45" cy="0" r="7" fill="#0F766E" opacity="0.7" />
          <circle cx="0" cy="44" r="7" fill="#991B1B" opacity="0.6" />
          <circle cx="45" cy="44" r="7" fill="#991B1B" opacity="0.6" />
        </pattern>
      </defs>
      <rect width="360" height="44" fill="url(#mandiri-batik)" />
    </svg>
  );
}

function BankBrandHeader({ preset, accountName, darkInk }) {
  if (preset === 'jago') {
    return (
      <div className="flex items-center gap-2">
        <span
          className="font-display font-extrabold tracking-tight text-xl sm:text-2xl leading-none"
          style={{ color: '#111827' }}
        >
          jago
        </span>
      </div>
    );
  }
  if (preset === 'mandiri') {
    return (
      <div className="flex items-center gap-1.5 drop-shadow">
        <span className="font-display font-bold tracking-tight text-sm sm:text-base text-white">
          mandiri
        </span>
        <span className="inline-block w-4 h-1.5 rounded-full bg-amber-400" />
      </div>
    );
  }
  if (preset === 'bca_prioritas') {
    return (
      <div className="flex items-center gap-2">
        <span className="text-[11px] sm:text-xs font-medium tracking-wide text-slate-300">
          platinum <span className="text-slate-400">debit</span>
        </span>
        <span className="px-2 py-0.5 rounded-full text-[9px] font-extrabold tracking-wider bg-amber-400/90 text-slate-950">
          PRIORITAS
        </span>
      </div>
    );
  }
  return (
    <span
      className="font-display font-bold text-sm sm:text-base tracking-tight truncate"
      style={{ color: darkInk ? '#111827' : '#FFFFFF' }}
    >
      {accountName}
    </span>
  );
}

export default function BankCardVisual({
  account,
  variant = 'full',
  hideBalances = false,
  showBalanceBadge = true,
  fallbackOwner = 'Taka',
  className = ''
}) {
  const preset = resolveCardPreset(account);
  const theme = CARD_THEMES[preset] || CARD_THEMES.bca;
  const darkInk = Boolean(theme.darkInk);
  const owner = getAccountOwner(account, fallbackOwner);
  const displayTitle = account?.name || account?.provider || 'Dompet';
  const subLabel = account?.type === 'cash'
    ? `Tunai · ${owner}`
    : `${account?.provider || account?.type || 'Rekening'} · ${owner}`;
  const isPrioritas = preset === 'bca_prioritas';
  const isMandiri = preset === 'mandiri';
  const isJago = preset === 'jago';

  const balanceText = hideBalances
    ? 'Rp ••••••'
    : formatPlainAmount(account?.balance || 0);

  if (variant === 'strip') {
    return (
      <div
        className={`relative overflow-hidden select-none rounded-t-[22px] rounded-b-lg px-4 pt-3 pb-7 border border-white/15 ${className}`}
        style={{ background: theme.bg }}
      >
        {isMandiri && <MandiriBatikBorder />}
        <div className="relative z-10 flex items-center justify-between gap-2">
          <div className="min-w-0 flex items-center gap-2">
            <BankBrandHeader preset={preset} accountName={displayTitle} darkInk={darkInk} />
            {(isJago || isMandiri || isPrioritas) && (
              <span
                className="text-[11px] font-semibold truncate hidden sm:inline"
                style={{ color: darkInk ? 'rgba(17,24,39,0.72)' : 'rgba(255,255,255,0.78)' }}
              >
                {displayTitle}
              </span>
            )}
          </div>

          {showBalanceBadge && (
            <span
              className="px-2.5 py-0.5 rounded-full text-xs sm:text-sm font-bold tabular-nums shrink-0 shadow-sm backdrop-blur-sm"
              style={{
                backgroundColor: darkInk ? 'rgba(17, 24, 39, 0.78)' : 'rgba(0, 0, 0, 0.56)',
                color: '#FFFFFF',
                border: '1px solid rgba(255,255,255,0.16)'
              }}
            >
              {balanceText}
            </span>
          )}
        </div>
      </div>
    );
  }

  return (
    <div
      className={`relative overflow-hidden select-none rounded-[22px] p-5 border border-white/15 flex flex-col justify-between min-h-[196px] sm:min-h-[212px] ${className}`}
      style={{ background: theme.bg }}
    >
      {isMandiri && <MandiriBatikBorder />}

      {/* Subtle Prioritas cursive 'P' watermark */}
      {isPrioritas && (
        <svg
          viewBox="0 0 240 160"
          className="absolute inset-0 w-full h-full opacity-20 pointer-events-none"
          aria-hidden="true"
        >
          <path
            d="M78 152C95 95 112 36 142 18C178 -4 214 26 196 64C181 94 134 94 108 78"
            fill="none"
            stroke="#CBD5E1"
            strokeWidth="12"
            strokeLinecap="round"
          />
        </svg>
      )}

      {/* Subtle ambient highlight arc for other banks */}
      {!isPrioritas && !isMandiri && (
        <div
          className="pointer-events-none absolute -right-12 -bottom-12 w-48 h-48 rounded-full opacity-20"
          style={{
            background: darkInk
              ? 'radial-gradient(circle, rgba(255,255,255,0.7), transparent 70%)'
              : 'radial-gradient(circle, rgba(255,255,255,0.45), transparent 70%)'
          }}
          aria-hidden="true"
        />
      )}

      {/* Top Row: Title / Bank Wordmark + Optional Top-Right Balance Pill */}
      <div className="relative z-10 flex items-start justify-between gap-2">
        <div className="min-w-0">
          <BankBrandHeader preset={preset} accountName={displayTitle} darkInk={darkInk} />
          <p
            className="text-[11px] font-medium mt-0.5 truncate"
            style={{ color: darkInk ? 'rgba(17,24,39,0.72)' : 'rgba(255,255,255,0.72)' }}
          >
            {isJago || isMandiri || isPrioritas ? `${displayTitle} · ${owner}` : subLabel}
          </p>
        </div>

        {showBalanceBadge && (
          <span
            className="px-3 py-1 rounded-full text-xs sm:text-sm font-bold tabular-nums shrink-0 shadow-sm backdrop-blur-sm"
            style={{
              backgroundColor: darkInk ? 'rgba(17, 24, 39, 0.8)' : 'rgba(0, 0, 0, 0.58)',
              color: '#FFFFFF',
              border: '1px solid rgba(255,255,255,0.18)'
            }}
          >
            {balanceText}
          </span>
        )}
      </div>

      {/* Middle Row: EMV Chip + Contactless */}
      <div className="relative z-10 flex items-center justify-between my-3">
        <div className="flex items-center gap-2.5">
          <EmvChip dark={isJago || isPrioritas} />
          <ContactlessWaves color={darkInk ? 'rgba(17,24,39,0.68)' : 'rgba(255,255,255,0.72)'} />
        </div>
      </div>

      {/* Bottom Row: Account Owner / Type + Network Badge */}
      <div className="relative z-10 flex items-end justify-between gap-2">
        <span
          className="px-2.5 py-0.5 rounded-lg text-[10px] font-bold tracking-wide uppercase"
          style={{
            backgroundColor: darkInk ? 'rgba(17,24,39,0.12)' : 'rgba(255,255,255,0.14)',
            color: darkInk ? '#111827' : '#F8FAFC'
          }}
        >
          {account?.type === 'credit' ? 'Kredit' : account?.type === 'cash' ? 'Tunai' : owner}
        </span>

        {isPrioritas || account?.type === 'credit' ? (
          <div className="flex flex-col items-end">
            <div className="flex items-center -space-x-2">
              <span className="w-5 h-5 rounded-full bg-red-500/95 inline-block" />
              <span className="w-5 h-5 rounded-full bg-amber-400/90 inline-block" />
            </div>
            <span className="text-[9px] font-semibold tracking-tight text-slate-300 mt-0.5">mastercard</span>
          </div>
        ) : (
          <div className="text-right">
            <span
              className="font-display font-black italic text-sm tracking-wide"
              style={{ color: darkInk ? '#1E3A8A' : 'rgba(255,255,255,0.9)' }}
            >
              {account?.type === 'ewallet' ? 'QRIS' : account?.type === 'cash' ? 'CASH' : 'VISA'}
            </span>
          </div>
        )}
      </div>
    </div>
  );
}
