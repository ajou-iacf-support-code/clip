'use client';
import { deleteLawAction } from '@/app/admin/laws/actions';

export default function DeleteLaw({ id, name }) {
  return (
    <form action={deleteLawAction} onSubmit={(e) => { if (!confirm(`"${name}"을(를) 지울까요?\n법령 원문과 검색에서 바로 사라지고, 올린 원본 파일도 지워집니다.`)) e.preventDefault(); }}>
      <input type="hidden" name="id" value={id} />
      <button className="c-udel">삭제</button>
    </form>
  );
}
