'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BACK_KEY } from '@/components/BackMark';

// 요약에서 근거를 눌러 넘어온 화면 위쪽: "← '숙박비' 요약으로 돌아가기"
export default function BackBar() {
  const path = usePathname();
  const [back, setBack] = useState(null);
  useEffect(() => {
    try {
      if (path.startsWith('/search')) { sessionStorage.removeItem(BACK_KEY); setBack(null); return; }
      setBack(JSON.parse(sessionStorage.getItem(BACK_KEY) || 'null'));
    } catch { setBack(null); }
  }, [path]);
  if (!back) return null;
  const close = () => { try { sessionStorage.removeItem(BACK_KEY); } catch {} setBack(null); };
  return (
    <div className="c-backbar">
      <Link href={back.href}>← &ldquo;{back.q}&rdquo; 요약으로 돌아가기</Link>
      <button type="button" onClick={close} aria-label="돌아가기 막대 닫기">×</button>
    </div>
  );
}
