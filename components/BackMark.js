'use client';
// 요약 화면에서 근거(조문·팁)로 넘어갈 때, 돌아올 검색어를 기억해 둡니다
export const BACK_KEY = 'clip:back';
export function markBack(q) {
  try { sessionStorage.setItem(BACK_KEY, JSON.stringify({ q, href: `/search?q=${encodeURIComponent(q)}` })); } catch {}
}
export default function BackMark({ q, children }) {
  const onClick = (e) => {
    const a = e.target.closest?.('a[href^="/laws/"], a[href^="/tips"]');
    if (a) markBack(q);
  };
  return <div onClickCapture={onClick}>{children}</div>;
}
