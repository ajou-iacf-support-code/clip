'use client';
import { clearTurnsAction } from '@/app/ai/history/actions';

export default function ClearAsked() {
  return (
    <form action={clearTurnsAction} className="ask-clear" onSubmit={(e) => { if (!confirm('지난 질문을 모두 지울까요? 되돌릴 수 없어요.')) e.preventDefault(); }}>
      <button type="submit">전체 지우기</button>
    </form>
  );
}
