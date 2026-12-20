'use client';
import { deleteTipAction } from '@/app/tips/actions';

// 삭제 단추 (한 번 더 묻고 지웁니다)
export default function DeleteTip({ id }) {
  return (
    <form action={deleteTipAction} onSubmit={(e) => { if (!confirm('이 팁을 지울까요? 지운 팁은 되살릴 수 없어요.')) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="c-tbtn">삭제</button>
    </form>
  );
}
