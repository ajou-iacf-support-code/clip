'use client';
import { removeUserAction } from '@/app/admin/actions';

export default function RemoveUser({ email, name }) {
  return (
    <form action={removeUserAction} onSubmit={(e) => { if (!confirm(`${name || email} 님을 목록에서 지울까요?\n지우면 바로 CLIP에 로그인할 수 없어요. (쓴 팁은 남아 있어요)`)) e.preventDefault(); }}>
      <input type="hidden" name="email" value={email} />
      <button className="c-udel">삭제</button>
    </form>
  );
}
