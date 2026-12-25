'use client';
// 통합검색 결과에서 어느 조문을 열었는지 남김 (검색어와 조문만. 누가 열었는지는 보내지 않음)
import { useEffect } from 'react';

export default function PickLog({ q }) {
  useEffect(() => {
    const on = (e) => {
      const a = e.target.closest?.('a[href^="/laws/"]');
      const m = a && /^\/laws\/([\w-]+)\/([\w-]+)/.exec(a.getAttribute('href'));
      if (!m) return;
      const art = `${m[1]}/${m[2]}`, key = `clip-pick:${q}:${art}`;
      try { if (sessionStorage.getItem(key)) return; sessionStorage.setItem(key, '1'); } catch { /* 저장이 막힌 브라우저 */ }
      navigator.sendBeacon?.('/api/signal', JSON.stringify({ t: 'open', q, art }));
    };
    document.addEventListener('click', on, true);
    return () => document.removeEventListener('click', on, true);
  }, [q]);
  return null;
}
