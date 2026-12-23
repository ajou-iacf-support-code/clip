'use client';
import { useTransition } from 'react';
import { useRouter } from 'next/navigation';
import SearchInput from '@/components/SearchInput';

// 길찾기 출발 칸: 엔터 한 번으로 바로 경로를 찾고, 추천 선택 상자로 내려갑니다
export default function NaviForm({ q }) {
  const router = useRouter();
  const [busy, go] = useTransition();
  const submit = (e) => {
    e.preventDefault();
    const v = String(new FormData(e.currentTarget).get('q') || '').trim();
    if (!v || busy) return;
    if (v === q) return window.dispatchEvent(new Event('clip:navi-ask')); // 같은 말을 다시 찾으면 처음 묻는 화면으로
    go(() => router.push(`/route?q=${encodeURIComponent(v)}`));
  };
  return (
    <form className="c-q" action="/route" onSubmit={submit} aria-busy={busy}>
      <label htmlFor="navi-q">출발</label>
      <SearchInput id="navi-q" name="q" key={q} defaultValue={q} placeholder="예: 출장 다녀와서 숙박비를 정산해야 한다" />
      <button>{busy ? '찾는 중…' : '경로 찾기'}</button>
    </form>
  );
}
