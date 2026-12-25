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
