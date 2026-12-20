'use client';
import { useActionState, useEffect, useRef } from 'react';
import { addUserAction } from '@/app/admin/actions';

export default function AddUserForm() {
  const [st, act, pending] = useActionState(addUserAction, {});
  const form = useRef(null);
  useEffect(() => { if (st?.ok) form.current?.reset(); }, [st]);
  return (
    <form ref={form} action={act} className="c-uadd">
      <label><span>아주대 이메일</span><input name="email" type="email" required placeholder="hong@ajou.ac.kr" defaultValue={st?.email || ''} autoComplete="off" /></label>
      <label><span>이름·메모 <small>(선택)</small></span><input name="name" placeholder="홍길동 (연구지원팀)" defaultValue={st?.name || ''} maxLength={40} autoComplete="off" /></label>
      <button disabled={pending}>{pending ? '등록 중…' : '+ 등록'}</button>
      {st?.error && <p className="c-umsg err">{st.error}</p>}
      {st?.ok && <p className="c-umsg ok">{st.ok}</p>}
    </form>
  );
}
