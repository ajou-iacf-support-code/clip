'use client';
import { useEffect } from 'react';
import { saveHistory } from '@/lib/clipstore';

// 통합 검색 결과를 '찾아본 업무'에 남깁니다 (화면에는 아무것도 그리지 않음)
export default function SaveHistory({ entry }) {
  useEffect(() => {
    if (entry?.q) saveHistory(entry);
  }, [entry?.q]);
  return null;
}
