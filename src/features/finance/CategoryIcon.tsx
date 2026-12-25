export interface CategoryIconOption {
  id: string;
  label: string;
}

export const CATEGORY_ICON_OPTIONS: CategoryIconOption[] = [
  { id: 'utensils', label: 'Food' },
  { id: 'coffee', label: 'Coffee' },
  { id: 'car', label: 'Transport' },
  { id: 'receipt', label: 'Bills' },
  { id: 'shopping', label: 'Shopping' },
  { id: 'home', label: 'Home' },
  { id: 'heart', label: 'Health' },
  { id: 'book', label: 'Study' },
  { id: 'briefcase', label: 'Income' },
  { id: 'tag', label: 'Other' },
];

export const CATEGORY_COLOR_OPTIONS = [
  '#2f5d50',
  '#e07a5f',
  '#eab308',
  '#10b981',
  '#3b82f6',
  '#64748b',
];

interface CategoryIconProps {
  icon: string;
  color?: string;
  className?: string;
}

/**
 * Hand-crafted 2D duotone category SVG icons (100% offline, 0 KB external assets).
 */
export function CategoryIcon({
  icon,
  color = '#2f5d50',
  className = 'h-4 w-4',
}: CategoryIconProps) {
  const fill = `${color}28`;

  switch (icon) {
    case 'utensils':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <circle cx="12" cy="12" r="9" fill={fill} stroke={color} strokeWidth="1.6" />
          <path d="M9 7v5M7.5 7v3.2a1.5 1.5 0 0 0 3 0V7M9 12v5M15.5 7v10M15.5 7c1.6 1 2 3.2 0 4.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round" />
        </svg>
      );
    case 'coffee':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="5" y="8" width="11" height="9" rx="2.5" fill={fill} stroke={color} strokeWidth="1.6" />
          <path d="M16 10h1.5a2 2 0 0 1 0 4H16M4 19.5h13" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
          <path d="M8.5 4.8v1.4M12 4.3v1.9" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'car':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M4.5 13l2-5h11l2 5v4.5a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1v-1h-9v1a1 1 0 0 1-1 1h-1a1 1 0 0 1-1-1V13z" fill={fill} stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="8" cy="14" r="1.2" fill={color} />
          <circle cx="16" cy="14" r="1.2" fill={color} />
        </svg>
      );
    case 'receipt':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M6 4h12v16l-2.5-1.6L12 20l-3.5-1.6L6 20V4z" fill={fill} stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9 8.5h6M9 12h6M9 15.5h3.5" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'shopping':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M5.5 8.5h13l-1 11a1.5 1.5 0 0 1-1.5 1.5H8a1.5 1.5 0 0 1-1.5-1.5l-1-11z" fill={fill} stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
          <path d="M9 8.5V7a3 3 0 0 1 6 0v1.5" stroke={color} strokeWidth="1.6" strokeLinecap="round" />
        </svg>
      );
    case 'home':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M4.5 11.2L12 4.5l7.5 6.7V18a2 2 0 0 1-2 2h-11a2 2 0 0 1-2-2v-6.8z" fill={fill} stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
          <rect x="9.5" y="13" width="5" height="7" rx="1" fill={color} />
        </svg>
      );
    case 'heart':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M12 19.5s-7-4.4-7-9.2A4.3 4.3 0 0 1 12 7a4.3 4.3 0 0 1 7 3.3c0 4.8-7 9.2-7 9.2z" fill={fill} stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
        </svg>
      );
    case 'book':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="5" y="4.5" width="14" height="15" rx="2.4" fill={fill} stroke={color} strokeWidth="1.6" />
          <path d="M8.5 4.5v15M11.5 9.5h4.5M11.5 13h3" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'briefcase':
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <rect x="4" y="8" width="16" height="11" rx="2.5" fill={fill} stroke={color} strokeWidth="1.6" />
          <path d="M9 8V6.2A1.2 1.2 0 0 1 10.2 5h3.6A1.2 1.2 0 0 1 15 6.2V8M4 12.5h16" stroke={color} strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    default:
      return (
        <svg viewBox="0 0 24 24" className={className} fill="none" aria-hidden="true">
          <path d="M4.5 12.5V5.5a1 1 0 0 1 1-1h7l7 7-7.5 7.5-7.5-6.5z" fill={fill} stroke={color} strokeWidth="1.6" strokeLinejoin="round" />
          <circle cx="8.5" cy="8.5" r="1.3" fill={color} />
        </svg>
      );
  }
}
