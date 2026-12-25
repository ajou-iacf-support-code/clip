'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { whoAmI, logoutAction } from '@/app/tips/actions';

// 위쪽 오른쪽 끝: 로그인 단추 또는 이름표(누르면 로그아웃)
export default function UserChip() {
  const [me, setMe] = useState(undefined);
  const [open, setOpen] = useState(false);
  const box = useRef(null);

  useEffect(() => {
    whoAmI().then(setMe).catch(() => setMe(null));
  }, []);
  useEffect(() => {
    if (!open) return;
    const close = (e) => { if (!box.current?.contains(e.target)) setOpen(false); };
    document.addEventListener('click', close);
    return () => document.removeEventListener('click', close);
  }, [open]);

  if (me === undefined) return <span className="c-uchip ghost" aria-hidden="true" />;
  if (!me) return <><Link href="/join" className="c-joinlk">등록 신청</Link><Link href="/login" className="c-login">로그인</Link></>;

  return (
    <span className="c-mewrap" ref={box}>
      <button className="c-uchip" onClick={() => setOpen(!open)} aria-expanded={open} title={me.name}>
        <i>{me.name.slice(0, 1)}{(me.joins > 0 || me.rules > 0) && <b className="c-dot" aria-label={[me.joins > 0 && `등록 신청 ${me.joins}건`, me.rules > 0 && `바뀐 규정 ${me.rules}건`].filter(Boolean).join(', ')} />}</i><span><em>{me.name}</em><svg viewBox="0 0 10 10" aria-hidden="true"><path d="M1.5 3.5L5 7l3.5-3.5" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinecap="round" strokeLinejoin="round" /></svg></span>
      </button>
      {open && (
        <span className="c-memenu">
          <b>{me.name}</b>
          <small>{me.email}</small>
          <Link href="/tips">내 팁 보기</Link>
          {me.perms?.includes('users') && <Link href="/admin">사용자 관리{me.joins > 0 && <b className="c-cnt">신청 {me.joins}</b>}</Link>}
          {me.perms?.includes('laws') && <Link href="/admin/laws">규정 올리기</Link>}
          {me.perms?.includes('rules') && <Link href="/admin/rules">규정 최신화{me.rules > 0 && <b className="c-cnt">바뀜 {me.rules}</b>}</Link>}
          {me.perms?.includes('words') && <Link href="/admin/words">일머리 사전</Link>}
          {me.perms?.includes('asks') && <Link href="/admin/asks">못 찾은 질문</Link>}
          <form action={logoutAction}><button>로그아웃</button></form>
        </span>
      )}
    </span>
  );
}
