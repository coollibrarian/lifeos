import type { AppTab } from '@/types';

interface NavIconProps {
  active: boolean;
  className?: string;
}

export function HomeNavIcon({ active, className = 'h-6 w-6' }: NavIconProps) {
  const stroke = active ? '#2f5d50' : '#64748b';
  const fill = active ? '#dce7e3' : '#f1f5f9';
  const accent = active ? '#e07a5f' : '#cbd5e1';

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4.5 11.2L12 4.5l7.5 6.7V18a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-6.8z"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.65"
        strokeLinejoin="round"
      />
      <path
        d="M3 11.4L12 3.5l9 7.9"
        stroke={active ? accent : stroke}
        strokeWidth="1.9"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="9.5"
        y="13"
        width="5"
        height="7"
        rx="1.2"
        fill={active ? '#2f5d50' : '#cbd5e1'}
      />
    </svg>
  );
}

export function FinanceNavIcon({ active, className = 'h-6 w-6' }: NavIconProps) {
  const stroke = active ? '#2f5d50' : '#64748b';
  const fill = active ? '#dce7e3' : '#f1f5f9';
  const coin = active ? '#eab308' : '#cbd5e1';

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle
        cx="16.5"
        cy="6.5"
        r="3"
        fill={coin}
        stroke={active ? '#a16207' : '#64748b'}
        strokeWidth="1.25"
      />
      <rect
        x="3.5"
        y="7.5"
        width="17"
        height="12"
        rx="3"
        fill={fill}
        stroke={stroke}
        strokeWidth="1.65"
      />
      <path
        d="M15.5 12h5v3h-5a1.5 1.5 0 0 1 0-3z"
        fill={active ? '#2f5d50' : '#cbd5e1'}
        stroke={stroke}
        strokeWidth="1.3"
      />
      <circle cx="16.2" cy="13.5" r="0.8" fill={active ? '#faf8f5' : '#64748b'} />
    </svg>
  );
}

export function ItemsNavIcon({ active, className = 'h-6 w-6' }: NavIconProps) {
  const stroke = active ? '#2f5d50' : '#64748b';
  const topFill = active ? '#f5ede0' : '#f8fafc';
  const bodyFill = active ? '#dce7e3' : '#f1f5f9';
  const ribbon = active ? '#e07a5f' : '#cbd5e1';

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M4.5 9.2L12 5l7.5 4.2v6.6L12 20l-7.5-4.2V9.2z"
        fill={bodyFill}
        stroke={stroke}
        strokeWidth="1.6"
        strokeLinejoin="round"
      />
      <path
        d="M4.5 9.2L12 13.4l7.5-4.2L12 5 4.5 9.2z"
        fill={topFill}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      <path d="M12 13.4V20" stroke={stroke} strokeWidth="1.5" />
      <path
        d="M8.3 7.1l7.4 4.2"
        stroke={ribbon}
        strokeWidth="2.2"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function FocusNavIcon({ active, className = 'h-6 w-6' }: NavIconProps) {
  const stroke = active ? '#2f5d50' : '#64748b';
  const shade = active ? '#e07a5f' : '#e2e8f0';
  const bulb = active ? '#fbbf24' : '#cbd5e1';

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      {/* Desk lamp base */}
      <path
        d="M7.5 19.5h9"
        stroke={stroke}
        strokeWidth="2.1"
        strokeLinecap="round"
      />
      {/* Arm */}
      <path
        d="M14.5 19.5l1.2-7.2-3.2-3.8"
        stroke={stroke}
        strokeWidth="1.65"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      {/* Shade */}
      <path
        d="M7.8 9.2L12.6 5l2.8 3.2-4.8 4.2-2.8-3.2z"
        fill={shade}
        stroke={stroke}
        strokeWidth="1.5"
        strokeLinejoin="round"
      />
      {/* Bulb */}
      <circle cx="8.2" cy="11.6" r="1.8" fill={bulb} />
      {active ? (
        <>
          <path d="M5.2 13.6l-.8 1" stroke="#eab308" strokeWidth="1.3" strokeLinecap="round" />
          <path d="M7.4 15.2l-.3 1.2" stroke="#eab308" strokeWidth="1.3" strokeLinecap="round" />
        </>
      ) : null}
    </svg>
  );
}

export function LogbookNavIcon({ active, className = 'h-6 w-6' }: NavIconProps) {
  const stroke = active ? '#2f5d50' : '#64748b';
  const cover = active ? '#dce7e3' : '#f1f5f9';
  const ribbon = active ? '#e07a5f' : '#cbd5e1';

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect
        x="5"
        y="4"
        width="14"
        height="16"
        rx="2.6"
        fill={cover}
        stroke={stroke}
        strokeWidth="1.65"
      />
      {/* Spine line */}
      <path d="M8.5 4v16" stroke={stroke} strokeWidth="1.4" />
      {/* Bookmark ribbon */}
      <path
        d="M14.2 4v6.2l1.4-1.1 1.4 1.1V4h-2.8z"
        fill={ribbon}
      />
      {/* Subtle text lines */}
      <path
        d="M11 13.2h5.2M11 16h3.8"
        stroke={active ? '#2f5d50' : '#94a3b8'}
        strokeWidth="1.4"
        strokeLinecap="round"
      />
    </svg>
  );
}

export function DeclutterNavIcon({ active = true, className = 'h-6 w-6' }: NavIconProps) {
  const stroke = active ? '#8c5a32' : '#64748b';
  const boxFill = active ? '#f5ede0' : '#f1f5f9';
  const flapFill = active ? '#e5cfa8' : '#e2e8f0';

  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <path
        d="M5 10.5l-1.5-3L7.5 6l2 4.5H5zM19 10.5l1.5-3L16.5 6l-2 4.5H19z"
        fill={flapFill}
        stroke={stroke}
        strokeWidth="1.4"
        strokeLinejoin="round"
      />
      <rect
        x="5"
        y="10.5"
        width="14"
        height="9"
        rx="1.8"
        fill={boxFill}
        stroke={stroke}
        strokeWidth="1.6"
      />
      <path d="M9.5 14h5" stroke={stroke} strokeWidth="1.5" strokeLinecap="round" />
    </svg>
  );
}

export function ExpenseActionIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3.5" y="5.5" width="17" height="13" rx="3" fill="#fde8e1" stroke="#c8644a" strokeWidth="1.5" />
      <path d="M3.5 9.5h17" stroke="#c8644a" strokeWidth="1.5" />
      <path d="M12 12.2v4.3M9.8 14.3l2.2 2.2 2.2-2.2" stroke="#c8644a" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function FocusActionIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <circle cx="12" cy="13" r="7.5" fill="#dce7e3" stroke="#2f5d50" strokeWidth="1.5" />
      <path d="M9.5 3.5h5M12 3.5v2" stroke="#2f5d50" strokeWidth="1.6" strokeLinecap="round" />
      <path d="M10.2 10.2l5 2.8-5 2.8v-5.6z" fill="#2f5d50" />
    </svg>
  );
}

export function WishlistActionIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="4.5" y="9" width="15" height="10.5" rx="2.2" fill="#fef3c7" stroke="#b45309" strokeWidth="1.5" />
      <rect x="3.5" y="6.2" width="17" height="3.2" rx="1.2" fill="#fde68a" stroke="#b45309" strokeWidth="1.4" />
      <path d="M12 6.2v13.3" stroke="#e07a5f" strokeWidth="2.1" />
      <circle cx="10.2" cy="4.6" r="1.6" stroke="#e07a5f" strokeWidth="1.4" />
      <circle cx="13.8" cy="4.6" r="1.6" stroke="#e07a5f" strokeWidth="1.4" />
    </svg>
  );
}

export function LogbookActionIcon({ className = 'h-6 w-6' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="4.5" y="4" width="13.5" height="16" rx="2.4" fill="#dbeafe" stroke="#2563eb" strokeWidth="1.5" />
      <path d="M8 9h6.5M8 12.5h5M8 16h3.5" stroke="#2563eb" strokeWidth="1.4" strokeLinecap="round" />
      <path d="M14.5 16.5l4.2-4.2 1.8 1.8-4.2 4.2-2.2.4.4-2.2z" fill="#e07a5f" stroke="#9a3412" strokeWidth="1" strokeLinejoin="round" />
    </svg>
  );
}

export function ExpenseHeroIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="3.2" fill="#fed7aa" fillOpacity="0.32" stroke="#fdba74" strokeWidth="1.7" />
      <path d="M12 8.5v7M8.8 12.6L12 15.8l3.2-3.2" stroke="#ffedd5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function IncomeHeroIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="3.2" fill="#a7f3d0" fillOpacity="0.32" stroke="#6ee7b7" strokeWidth="1.7" />
      <path d="M12 15.5v-7M8.8 11.4L12 8.2l3.2 3.2" stroke="#ecfdf5" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function TransferHeroIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
      <rect x="3" y="5" width="18" height="14" rx="3.2" fill="#bae6fd" fillOpacity="0.3" stroke="#7dd3fc" strokeWidth="1.7" />
      <path d="M7.5 10h9l-2.2-2.2M16.5 14h-9l2.2 2.2" stroke="#e0f2fe" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round" />
    </svg>
  );
}

export function renderTabIcon(tab: AppTab, active: boolean) {
  switch (tab) {
    case 'dashboard':
      return <HomeNavIcon active={active} />;
    case 'finance':
      return <FinanceNavIcon active={active} />;
    case 'items':
      return <ItemsNavIcon active={active} />;
    case 'focus':
      return <FocusNavIcon active={active} />;
    case 'logbook':
      return <LogbookNavIcon active={active} />;
  }
}
