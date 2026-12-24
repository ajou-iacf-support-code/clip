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
export const BulbIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M9 18h6" /><path d="M10 21h4" /><path d="M12 3a6 6 0 0 0-3.5 10.9c.6.5 1 1.2 1 2.1h5c0-.9.4-1.6 1-2.1A6 6 0 0 0 12 3z" />
  </svg>
);
export const LockIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <rect x="5" y="11" width="14" height="10" rx="2" /><path d="M8 11V8a4 4 0 0 1 8 0v3" />
  </svg>
);
export const PeopleIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true">
    <circle cx="9" cy="8" r="3.5" /><path d="M2.5 20a6.5 6.5 0 0 1 13 0" /><circle cx="17" cy="9" r="2.5" /><path d="M16 14.5a5 5 0 0 1 5.5 5" />
  </svg>
);
export const GoogleIcon = () => (
  <svg viewBox="0 0 48 48" width="20" height="20" aria-hidden="true">
    <path fill="#FFC107" d="M43.6 20.5H42V20H24v8h11.3C33.7 32.7 29.2 36 24 36c-6.6 0-12-5.4-12-12s5.4-12 12-12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 12.9 4 4 12.9 4 24s8.9 20 20 20 20-8.9 20-20c0-1.3-.1-2.4-.4-3.5z" />
    <path fill="#FF3D00" d="M6.3 14.7l6.6 4.8C14.7 15.1 19 12 24 12c3.1 0 5.8 1.2 7.9 3.1l5.7-5.7C34 6.1 29.3 4 24 4 16.3 4 9.7 8.3 6.3 14.7z" />
    <path fill="#4CAF50" d="M24 44c5.2 0 9.9-2 13.4-5.2l-6.2-5.2C29.2 35.1 26.7 36 24 36c-5.2 0-9.6-3.3-11.3-8l-6.5 5C9.5 39.6 16.2 44 24 44z" />
    <path fill="#1976D2" d="M43.6 20.5H42V20H24v8h11.3c-.8 2.2-2.2 4.2-4.1 5.6l6.2 5.2C37 39.2 44 34 44 24c0-1.3-.1-2.4-.4-3.5z" />
  </svg>
);
export const ChatIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">
    <path d="M4 5h16v11H9l-5 4z" /><path d="M8 9h8" /><path d="M8 12h5" />
  </svg>
);
// 길찾기 단계 선택 버튼
export const NextIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M5 12h14" /><path d="M13 6l6 6-6 6" /></svg>
);
export const PrevIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M19 12H5" /><path d="M11 6l-6 6 6 6" /></svg>
);
export const ForkIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 21v-7" /><path d="M12 14C12 9 6 10 6 4" /><path d="M12 14c0-5 6-4 6-10" /><path d="M3 7l3-3 3 3" /><path d="M15 7l3-3 3 3" /></svg>
);
export const RetryIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M20 11a8 8 0 1 0-2.3 6.3" /><path d="M20 4v7h-7" /></svg>
);
export const StartIcon = () => (
  <svg viewBox="0 0 24 24" width="1em" height="1em" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M3 11l9-8 9 8" /><path d="M5 10v10h14V10" /><path d="M10 20v-6h4v6" /></svg>
);
export const AskIcon = () => (
  <svg viewBox="0 0 32 32" aria-hidden="true">
    <circle cx="14" cy="14" r="9.5" fill="none" stroke="currentColor" strokeWidth="2.4" />
    <path d="M21 21 L28 28" fill="none" stroke="currentColor" strokeWidth="3" strokeLinecap="round" />
    <path d="M11 11.6 a3.1 3.1 0 1 1 4.4 2.8 c-.9.5-1.3 1-1.3 1.9" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
    <circle cx="14.1" cy="19" r="1.3" fill="currentColor" />
  </svg>
);
