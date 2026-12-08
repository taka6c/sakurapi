export function RumyWalletLogo({ size = 32, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 40 40" fill="none" className={className} aria-hidden="true">
      <rect x="2" y="2" width="36" height="36" rx="11" fill="#0F172A" stroke="#F59E0B" strokeWidth="1.5" />
      {/* Left Blackjack Card: Ace of Spades */}
      <g transform="rotate(-12 16 16)">
        <rect x="9" y="6" width="12" height="16" rx="2" fill="#F8FAFC" stroke="#CBD5E1" strokeWidth="0.9" />
        <text x="11" y="12.2" fill="#0F172A" fontSize="5.2" fontWeight="800" fontFamily="sans-serif">A</text>
        <path d="M15 11.5C15 11.5 12.6 13.7 12.6 15.1C12.6 16 13.3 16.6 14.1 16.6C14.5 16.6 14.8 16.4 15 16.1C15.2 16.4 15.5 16.6 15.9 16.6C16.7 16.6 17.4 16 17.4 15.1C17.4 13.7 15 11.5 15 11.5Z" fill="#0F172A" />
        <path d="M14.3 16.2L13.7 17.7H16.3L15.7 16.2H14.3Z" fill="#0F172A" />
      </g>
      {/* Right Blackjack Card: Jack / 21 */}
      <g transform="rotate(10 24 16)">
        <rect x="19" y="6" width="12" height="16" rx="2" fill="#FFFBEB" stroke="#F59E0B" strokeWidth="1" />
        <text x="20.8" y="12.2" fill="#B91C1C" fontSize="5.2" fontWeight="800" fontFamily="sans-serif">J</text>
        <path d="M25 12.5L26.8 14.8L25 17.1L23.2 14.8L25 12.5Z" fill="#B91C1C" />
      </g>
      {/* Wallet Body */}
      <rect x="6" y="17" width="28" height="16.5" rx="4.2" fill="#1E293B" stroke="#10B981" strokeWidth="1.4" />
      <path d="M7.5 19.5H32.5" stroke="#334155" strokeWidth="1" strokeDasharray="2 1.8" />
      {/* Wallet Clasp */}
      <rect x="24" y="22.5" width="10.5" height="5.5" rx="2.75" fill="#10B981" stroke="#064E3B" strokeWidth="1" />
      <circle cx="27" cy="25.25" r="1.35" fill="#FFFBEB" />
    </svg>
  );
}

export const SakuRapiLogo = RumyWalletLogo;

export function WalletIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 7.5C4 5.84 5.34 4.5 7 4.5H17C18.66 4.5 20 5.84 20 7.5V9.5H5.5C4.67 9.5 4 8.83 4 8V7.5Z" stroke="currentColor" strokeWidth="1.9" />
      <rect x="3" y="8.5" width="18" height="11.5" rx="3.2" stroke="currentColor" strokeWidth="1.9" />
      <rect x="14.5" y="12.5" width="6.5" height="3.8" rx="1.9" fill="currentColor" opacity="0.2" stroke="currentColor" strokeWidth="1.6" />
    </svg>
  );
}

export function BudgetIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 3.5A8.5 8.5 0 1 0 20.5 12H12V3.5Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M14.8 3.8A8.5 8.5 0 0 1 20.2 9.2H14.8V3.8Z" fill="currentColor" opacity="0.25" stroke="currentColor" strokeWidth="1.8" strokeLinejoin="round" />
    </svg>
  );
}

export function GoalIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.9" />
      <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="1.8" />
      <circle cx="12" cy="12" r="1.6" fill="currentColor" />
    </svg>
  );
}

export function InsightsIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4" y="13" width="3.5" height="7" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
      <rect x="10.2" y="8.5" width="3.5" height="11.5" rx="1.2" fill="currentColor" opacity="0.22" stroke="currentColor" strokeWidth="1.8" />
      <rect x="16.5" y="4.5" width="3.5" height="15.5" rx="1.2" stroke="currentColor" strokeWidth="1.8" />
    </svg>
  );
}

export function LedgerIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4.5" y="3.5" width="15" height="17" rx="2.8" stroke="currentColor" strokeWidth="1.9" />
      <path d="M8.5 8.5H15.5M8.5 12.2H15.5M8.5 15.9H12.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function SettingsIcon({ size = 20, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="3.2" stroke="currentColor" strokeWidth="1.9" />
      <path d="M12 3.5V5.6M12 18.4V20.5M4.6 7.8L6.4 8.8M17.6 15.2L19.4 16.2M4.6 16.2L6.4 15.2M17.6 8.8L19.4 7.8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function PlusIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 5V19M5 12H19" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" />
    </svg>
  );
}

export function ArrowDownIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 5V18M12 18L6.8 12.8M12 18L17.2 12.8" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ArrowUpIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 19V6M12 6L6.8 11.2M12 6L17.2 11.2" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TransferIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M5 8.5H18.5M18.5 8.5L15 5M18.5 8.5L15 12" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M19 15.5H5.5M5.5 15.5L9 12M5.5 15.5L9 19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function BellAlarmIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M6.5 10.5A5.5 5.5 0 0 1 17.5 10.5C17.5 14.4 19 16 19.5 16.8H4.5C5 16 6.5 14.4 6.5 10.5Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M9.8 17.2C10.2 18.6 11 19.5 12 19.5C13 19.5 13.8 18.6 14.2 17.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M12 3.5V4.8" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    </svg>
  );
}

export function BellOffIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M7.5 8.5C8.3 6.2 10 5 12 5A5.5 5.5 0 0 1 17.5 10.5C17.5 12.6 17.9 14.1 18.4 15.1M5.5 16.8H16.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <path d="M4 4L20 20" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function SyncIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M19.5 9A7.8 7.8 0 0 0 6.2 6.8L4.5 8.5M4.5 5V8.5H8" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
      <path d="M4.5 15A7.8 7.8 0 0 0 17.8 17.2L19.5 15.5M19.5 19V15.5H16" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function EyeIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M2.5 12C4.6 8 8 6 12 6C16 6 19.4 8 21.5 12C19.4 16 16 18 12 18C8 18 4.6 16 2.5 12Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <circle cx="12" cy="12" r="2.8" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

export function EyeOffIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M3 3L21 21M10.2 6.2C10.8 6.1 11.4 6 12 6C16 6 19.4 8 21.5 12C20.5 13.8 19.3 15.2 17.8 16.2M6.2 7.8C4.7 8.8 3.5 10.2 2.5 12C4.6 16 8 18 12 18C13.3 18 14.5 17.8 15.7 17.3" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function SunIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="12" cy="12" r="4" stroke="currentColor" strokeWidth="1.9" />
      <path d="M12 3V5M12 19V21M3 12H5M19 12H21M5.6 5.6L7 7M17 17L18.4 18.4M18.4 5.6L17 7M7 17L5.6 18.4" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    </svg>
  );
}

export function MoonIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M19.5 14.5A7.8 7.8 0 0 1 9.5 4.5A7.8 7.8 0 1 0 19.5 14.5Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronLeftIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M14.5 6L8.5 12L14.5 18" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function ChevronRightIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M9.5 6L15.5 12L9.5 18" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CloseIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M6.5 6.5L17.5 17.5M17.5 6.5L6.5 17.5" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
    </svg>
  );
}

export function EditIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M4 20H8.5L18.5 10L14 5.5L4 15.5V20Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
      <path d="M12.5 7L17 11.5" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

export function TrashIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M5 7H19M9 7V4.8C9 4.36 9.36 4 9.8 4H14.2C14.64 4 15 4.36 15 4.8V7M7.5 7L8.3 19.2C8.35 19.65 8.72 20 9.18 20H14.82C15.28 20 15.65 19.65 15.7 19.2L16.5 7" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CheckIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M5 12.5L9.5 17L19 7.5" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function DownloadIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <path d="M12 4.5V15.5M12 15.5L7.5 11M12 15.5L16.5 11M5 19.5H19" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function CopyIcon({ size = 16, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="8.5" y="8.5" width="11" height="11" rx="2.2" stroke="currentColor" strokeWidth="1.9" />
      <path d="M15.5 8.5V6.7C15.5 5.48 14.52 4.5 13.3 4.5H6.7C5.48 4.5 4.5 5.48 4.5 6.7V13.3C4.5 14.52 5.48 15.5 6.7 15.5H8.5" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

export function SidebarToggleIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="3.5" y="4.5" width="17" height="15" rx="3" stroke="currentColor" strokeWidth="1.9" />
      <path d="M9.5 4.5V19.5" stroke="currentColor" strokeWidth="1.9" />
    </svg>
  );
}

export function GoalGlyph({ name = 'shield', size = 20, className = '' }) {
  switch (name) {
    case 'plane':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M20 4L10 14M20 4L14 20L10 14L4 10L20 4Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
        </svg>
      );
    case 'laptop':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="5.5" width="14" height="10" rx="2" stroke="currentColor" strokeWidth="1.9" />
          <path d="M3 18.5H21" stroke="currentColor" strokeWidth="2.1" strokeLinecap="round" />
        </svg>
      );
    case 'home':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M4 11L12 4.5L20 11V19.5H14.5V14H9.5V19.5H4V11Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
        </svg>
      );
    case 'education':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M3 9.5L12 5L21 9.5L12 14L3 9.5Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M6.5 11.5V16.5C6.5 17.8 9 19 12 19C15 19 17.5 17.8 17.5 16.5V11.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'savings':
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <rect x="5" y="7" width="14" height="13" rx="3.5" stroke="currentColor" strokeWidth="1.9" />
          <path d="M8.5 7V5.5C8.5 4.67 9.17 4 10 4H14C14.83 4 15.5 4.67 15.5 5.5V7M9.5 11.5H14.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
        </svg>
      );
    case 'shield':
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
          <path d="M12 3.8L18.5 6.5V12C18.5 16 15.6 19.2 12 20.5C8.4 19.2 5.5 16 5.5 12V6.5L12 3.8Z" stroke="currentColor" strokeWidth="1.9" strokeLinejoin="round" />
          <path d="M9.5 12.2L11.2 14L14.8 10.2" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
  }
}

export function CategoryBadgeGlyph({ category = '', type = 'expense' }) {
  if (type === 'income') return <ArrowDownIcon size={17} />;
  if (type === 'transfer') return <TransferIcon size={17} />;
  if (type === 'savings') return <GoalIcon size={17} />;
  const lower = category.toLowerCase();
  if (lower.includes('rumah') || lower.includes('sewa')) return <GoalGlyph name="home" size={17} />;
  if (lower.includes('didik') || lower.includes('kursus')) return <GoalGlyph name="education" size={17} />;
  if (lower.includes('sehat')) return <GoalGlyph name="shield" size={17} />;
  return <ArrowUpIcon size={17} />;
}

export function LockIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <rect x="4.5" y="10.5" width="15" height="9.5" rx="2.8" stroke="currentColor" strokeWidth="1.9" />
      <path d="M8 10.5V7.5C8 5.29 9.79 3.5 12 3.5C14.21 3.5 16 5.29 16 7.5V10.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
      <circle cx="12" cy="15.2" r="1.4" fill="currentColor" />
    </svg>
  );
}

export function KeyIcon({ size = 18, className = '' }) {
  return (
    <svg width={size} height={size} viewBox="0 0 24 24" fill="none" className={className} aria-hidden="true">
      <circle cx="8" cy="14" r="4" stroke="currentColor" strokeWidth="1.9" />
      <path d="M11 11.5L19 3.5M16 6.5L18.5 9M14 8.5L16 10.5" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}
