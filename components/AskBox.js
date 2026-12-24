'use client';
import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { voteAction } from '@/app/search/actions';

const WHY = [['wrong', '엉뚱한 조문이 나왔어요'], ['short', '맞는 조문인데 내용이 부족해요'], ['unsure', '잘 모르겠어요']];

// 요약 아래의 '찾던 답인가요?' (로그인한 사람만). shown: 지금 보이는 조문들
export default function AskBox({ q, linkKey = '', loggedIn, shown }) {
  const router = useRouter();
  const [v, setV] = useState('');        // '', 'yes', 'no'
  const [why, setWhy] = useState('');
  const [msg, setMsg] = useState('');
  const [busy, setBusy] = useState(false);
  const send = async (yes, w = '') => {
    if (busy) return;
    setBusy(true); setV(yes ? 'yes' : 'no'); setWhy(w); setMsg(w === 'wrong' || w === 'unsure' ? 'A.I.가 규정의 말로 바꿔 다시 찾고 있어요…' : '');
    const r = await voteAction({ q, key: linkKey, yes, why: w, shown }).catch(() => ({ error: '저장하지 못했어요. 잠시 뒤 다시 해 주세요.' }));
    setBusy(false);
    if (r.error) { setMsg(r.error); if (!w) setV(''); return; }
    if (yes) setMsg('고마워요. 검색을 더 정확하게 고치는 데 쓸게요.');
    else if (r.state === 'found') { setMsg('다시 찾은 답으로 바꿨어요.'); router.refresh(); }
    else if (r.state === 'need') setMsg('올라온 규정에서는 답을 찾지 못했어요. 관리자에게 전해 규정이나 업무팁을 보충할게요.');
    else if (w) setMsg('알려 줘서 고마워요. 관리자가 확인할게요.');
  };
  if (!loggedIn) return <p className="c-ask out"><Link href={`/login?next=${encodeURIComponent(`/search?q=${q}`)}`}>로그인</Link>하면 찾던 답인지 알려 줄 수 있어요.</p>;
  return (
    <div className="c-ask">
      <div className="r"><b>찾던 답인가요?</b>
        <button type="button" className={v === 'yes' ? 'on' : ''} aria-pressed={v === 'yes'} disabled={busy} onClick={() => send(true)}>예</button>
        <button type="button" className={v === 'no' ? 'on' : ''} aria-pressed={v === 'no'} disabled={busy} onClick={() => send(false)}>아니오</button>
      </div>
      {v === 'no' && !(why && msg) && (
        <div className="why">{WHY.map(([k, t]) => <button key={k} type="button" className={why === k ? 'on' : ''} disabled={busy} onClick={() => send(false, k)}>{t}</button>)}
          <p>고르면 비슷한 질문에 더 맞는 답을 보여 주는 데 씁니다. 질문에 이름·연락처·과제명은 적지 마세요.</p></div>
      )}
      {msg && <p role="status">{msg}</p>}
    </div>
  );
}
