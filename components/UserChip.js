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

  if (me === undefined) return <span className="c-me ghost" aria-hidden="true" />;
  if (!me) return <Link href="/login" className="c-login">로그인</Link>;

  return (
    <span className="c-mewrap" ref={box}>
      <button className="c-me" onClick={() => setOpen(!open)} aria-expanded={open}>
        <i>{me.name.slice(0, 1)}</i><span>{me.name} ▾</span>
      </button>
      {open && (
        <span className="c-memenu">
          <small>{me.email}</small>
          <Link href="/tips">내 팁 보기</Link>
          <form action={logoutAction}><button>로그아웃</button></form>
        </span>
      )}
    </span>
  );
}
