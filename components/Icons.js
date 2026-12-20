// 메뉴 아이콘 (첫 화면 상자와 같은 그림)
export const HistIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 12a9 9 0 1 0 3-6.7" /><path d="M3 4v5h5" /><path d="M12 7.5V12l3 2" />
  </svg>
);
export const StarIcon = ({ on }) => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill={on ? 'currentColor' : 'none'} stroke="currentColor" strokeWidth="2" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3l2.7 5.6 6.1.9-4.4 4.3 1 6.1L12 17l-5.4 2.9 1-6.1-4.4-4.3 6.1-.9z" />
  </svg>
);
export const HomeIcon = () => (
  <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" />
  </svg>
);
export const NaviIcon = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2.4" />
    <path d="M16 5.5 L20 16 L16 14 L12 16 Z" fill="currentColor" />
    <path d="M16 26.5 L12 16 L16 18 L20 16 Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
    <circle cx="16" cy="16" r="1.6" fill="var(--surface)" />
  </svg>
);
export const DictIcon = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <rect x="6" y="3.5" width="20" height="25" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
    <path d="M11 3.5 V28.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
    <path d="M15 10 H22 M15 14.5 H22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
    <path d="M19 28.5 V21 L21.5 23 L24 21 V28.5" fill="currentColor" />
  </svg>
);
export const AiIcon = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <path d="M16 3 V7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <circle cx="16" cy="3" r="2" fill="currentColor" />
    <rect x="4" y="7" width="24" height="18" rx="7" fill="none" stroke="currentColor" strokeWidth="2.4" />
    <circle cx="12" cy="15" r="2.4" fill="currentColor" /><circle cx="20" cy="15" r="2.4" fill="currentColor" />
    <path d="M12 20 Q16 23 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <path d="M27 1 L28.2 4 L31 5 L28.2 6 L27 9 L25.8 6 L23 5 L25.8 4 Z" fill="currentColor" />
  </svg>
);
export const LawIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M12 3v18" /><path d="M7 21h10" /><path d="M5 7h14" /><path d="M12 5l-7 2" /><path d="M12 5l7 2" />
    <path d="M5 7l-3 6a3 3 0 0 0 6 0z" /><path d="M19 7l-3 6a3 3 0 0 0 6 0z" />
  </svg>
);
