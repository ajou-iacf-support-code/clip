'use client';
import { useEffect, useRef, useState } from 'react';
import { useRouter } from 'next/navigation';
import { learnAction } from '@/app/search/actions';

// 맞는 조문이 없을 때: A.I.가 규정의 말로 바꿔 다시 찾고, 찾으면 화면을 새로 그림
export default function LearnNote({ q, loggedIn, state: first }) {
  const router = useRouter();
  const [state, setState] = useState(first === 'need' ? 'need' : loggedIn ? 'run' : 'guest');
  const ran = useRef('');
  useEffect(() => {
    if (first === 'need' || !loggedIn || ran.current === q) return;
    ran.current = q;
    learnAction(q).then((r) => { if (r.state === 'found') { setState('found'); router.refresh(); } else setState(r.state === 'need' ? 'need' : 'wait'); }).catch(() => setState('wait'));
  }, [q]);
  const T = {
    run: '꼭 맞는 조문을 찾지 못했어요. A.I.가 규정의 말로 바꿔 다시 찾고 있어요…',
    found: '찾았어요. 화면을 바꾸고 있어요…',
    need: '올라온 규정에서 꼭 맞는 답을 찾지 못한 질문이에요. 아래는 비슷한 말이 든 조문이니 참고만 하세요. 질문은 관리자에게 전했어요.',
    wait: '꼭 맞는 답을 아직 찾지 못했어요. 아래는 비슷한 말이 든 조문이니 참고만 하세요.',
    guest: '꼭 맞는 조문을 찾지 못해 질문을 모아 두었어요. 로그인하면 A.I.가 바로 다시 찾아 드려요.'
  };
  return <p className={`c-mapnote${state === 'run' ? ' run' : ''}`} role="status">{T[state]}</p>;
}
