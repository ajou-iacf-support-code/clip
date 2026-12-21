'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { BACK_KEY } from '@/components/BackMark';

// 요약에서 근거를 눌러 넘어온 화면 위쪽: "← '숙박비' 요약으로 돌아가기"
// 조문 화면(/laws/법령/조문)은 앞·뒤 조문 단추 가운데에 따로 보여 주므로 위쪽 막대는 숨깁니다
const ARTICLE = /^\/laws\/[^/]+\/[^/]+/;
export default function BackBar({ inline = false }) {
  const path = usePathname();
  const [back, setBack] = useState(null);
  useEffect(() => {
    try {
      if (path.startsWith('/search')) { sessionStorage.removeItem(BACK_KEY); setBack(null); return; }
      setBack(JSON.parse(sessionStorage.getItem(BACK_KEY) || 'null'));
    } catch { setBack(null); }
  }, [path]);
  if (!back) return null;
  if (!inline && ARTICLE.test(path)) return null;
  const close = () => { try { sessionStorage.removeItem(BACK_KEY); } catch {} setBack(null); };
  return (
    <div className={`c-backbar${inline ? ' inline' : ''}`}>
      <Link href={back.href} title={`"${back.q}" 요약으로 돌아가기`}>← &ldquo;{back.q}&rdquo; 요약으로<span className="c-bk-more"> 돌아가기</span></Link>
      <button type="button" onClick={close} aria-label="돌아가기 막대 닫기">×</button>
    </div>
  );
}
