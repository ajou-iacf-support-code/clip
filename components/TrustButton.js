'use client';
import { useState, useTransition } from 'react';
import { trustAction } from '@/app/tips/trust';

// 공개 팁의 첨부 자료 옆 '신뢰' 단추 (맡은 관리자에게만 보임)
export default function TrustButton({ tip, f, on }) {
  const [wait, start] = useTransition();
  const [err, setErr] = useState('');
  const click = () => {
    if (!on && !confirm('이 자료를 신뢰 자료로 표시할까요?\n\n검색 요약과 길찾기에 나오고, 관련 내용이 A.I.(Gemini)에 전송되어 답의 근거로 쓰여요. 개인정보나 비공개 내용이 있는 자료는 표시하지 마세요.')) return;
    setErr('');
    start(async () => { const r = await trustAction({ tip, f, on: !on }).catch(() => ({ error: '연결이 끊겼어요. 다시 해 주세요.' })); if (r?.error) setErr(r.error); });
  };
  return (<>
    <button type="button" className={`c-trust b${on ? ' on' : ''}`} onClick={click} disabled={wait} aria-pressed={on} title={on ? '누르면 신뢰 표시를 지워요' : '검색 결과와 A.I. 답의 근거로 쓰기'}>{wait ? (on ? '지우는 중…' : '읽는 중…') : on ? '✓ 신뢰' : '신뢰로 표시'}</button>
    {err && <span className="c-terr" role="alert">{err}</span>}
  </>);
}
