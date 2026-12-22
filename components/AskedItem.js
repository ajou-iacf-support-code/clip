'use client';
import { useState } from 'react';
import Link from 'next/link';
import { Rich, splitFollow, citedOf } from '@/components/AiAnswer';
import { deleteTurnAction } from '@/app/ai/history/actions';

const hm = (ms) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', hour: '2-digit', minute: '2-digit', hour12: false }).format(new Date(ms));

// 지난 질문 하나: 접으면 답 앞부분, 펼치면 답 전체와 근거 조문
export default function AskedItem({ t }) {
  const [open, setOpen] = useState(false);
  const { text } = splitFollow(t.a);
  const cited = citedOf(text, t.sources);
  const plain = text.replace(/\[\d+(?:\s*,\s*\d+)*\]/g, '').replace(/\*\*/g, '').replace(/\s+/g, ' ').trim();
  return (
    <div className="ask-item">
      <div className="ask-q"><span>{t.q}</span><small>{hm(t.at)}</small></div>
      {open
        ? <div className="ai-ans"><Rich text={text} sources={t.sources} /></div>
        : <p className="ask-a">{plain.length > 130 ? plain.slice(0, 130) + '…' : plain}</p>}
      <div className="ask-row">
        {cited.slice(0, open ? 12 : 3).map((s) => <Link key={s.n} href={`/laws/${s.law}/${s.slug}`} className="ai-cite">{s.short} {s.no}</Link>)}
        <button type="button" onClick={() => setOpen(!open)}>{open ? '접기' : '펼쳐 보기'}</button>
        <Link href={`/ai?from=${t.id}`} className="ask-go">이어서 묻기</Link>
        <form action={deleteTurnAction} onSubmit={(e) => { if (!confirm('이 질문을 지울까요?')) e.preventDefault(); }}>
          <input type="hidden" name="id" value={t.id} />
          <button type="submit" className="ask-del">지우기</button>
        </form>
      </div>
    </div>
  );
}
