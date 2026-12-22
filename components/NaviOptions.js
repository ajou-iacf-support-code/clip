'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import NaviView from '@/components/NaviView';
import { LawIcon, AiIcon } from '@/components/Icons';

// 길찾기 경로 옵션: 법령·규정 추천(정리해 둔 경로) / A.I. 추천(규정을 읽고 새로 짠 경로)
// law, ai: { route, items } 또는 null
export default function NaviOptions({ q, law, ai: saved, loggedIn, enabled, admin }) {
  const [mode, setMode] = useState(law ? 'law' : 'ai');
  const [ai, setAi] = useState(saved ? { s: 'ok', ...saved } : { s: 'idle' });
  const [hint, setHint] = useState('');
  const asked = useRef(false);

  const load = async () => {
    if (!enabled) return setAi({ s: 'err', msg: 'A.I. 추천은 준비 중이에요.' });
    if (!loggedIn) return setAi({ s: 'login' });
    setAi({ s: 'wait' });
    try {
      const r = await fetch('/api/route-ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q }) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return setAi({ s: 'login' });
      if (!r.ok) return setAi({ s: 'err', msg: j.error || 'A.I. 추천을 받지 못했어요.' });
      setAi(j.none ? { s: 'none' } : { s: 'ok', route: j.route, items: j.items });
    } catch { setAi({ s: 'err', msg: '연결이 끊겼어요.' }); }
  };
  // 정리해 둔 경로가 없으면 A.I. 추천으로 바로 넘어갑니다
  useEffect(() => {
    if (mode !== 'ai' || ai.s !== 'idle' || asked.current) return;
    asked.current = true;
    load();
  }, [mode]); // eslint-disable-line react-hooks/exhaustive-deps

  const redo = async () => {
    await fetch('/api/route-ai', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q }) }).catch(() => {});
    load();
  };
  const count = (x) => {
    const tips = x.items.filter((i) => i.group === 'tip').length;
    return `점검 ${x.route.checks.length}단계 · 근거 조문 ${x.items.length - tips}${tips ? ` · 업무팁 ${tips}` : ''}`;
  };

  return (
    <>
      <div className="c-ropt" role="group" aria-label="경로 옵션">
        <button type="button" className={`c-ro${mode === 'law' ? ' on' : ''}${law ? '' : ' off'}`} aria-pressed={mode === 'law'}
          onClick={() => (law ? (setMode('law'), setHint('')) : setHint('이 상황에는 정리해 둔 법령·규정 경로가 없어요. A.I. 추천 경로를 봐 주세요.'))}>
          <b><LawIcon />법령·규정 추천</b><small>{law ? count(law) : '정리해 둔 경로가 없어요'}</small>
        </button>
        <button type="button" className={`c-ro ai${mode === 'ai' ? ' on' : ''}`} aria-pressed={mode === 'ai'} onClick={() => { setMode('ai'); setHint(''); }}>
          <b><AiIcon />A.I. 추천</b><small>{ai.s === 'ok' ? count(ai) : '올라온 규정을 읽고 내 상황에 맞춰 짜요'}</small>
        </button>
      </div>
      <p className="c-rmsg" aria-live="polite">{hint || (mode === 'ai'
        ? `${!law && ai.s === 'ok' ? '정리해 둔 경로가 없어 A.I.가 추천했어요. ' : ''}${ai.s === 'ok' ? 'A.I. 추천은 틀릴 수 있으니 근거 조문을 꼭 확인하세요.' : ''}`
        : '확인한 일을 체크하면 관련된 법령·팁이 깜빡여요.')}</p>

      {mode === 'law' && law && <NaviView key="law" route={law.route} items={law.items} />}
      {mode === 'ai' && ai.s === 'ok' && <>
        <NaviView key="ai" route={ai.route} items={ai.items} ai />
        {admin && <p className="c-unk-note"><button type="button" onClick={redo}>경로 다시 짜기 (관리자)</button></p>}
      </>}
      {mode === 'ai' && ai.s !== 'ok' && (
        <div className="c-empty">
          {(ai.s === 'wait' || ai.s === 'idle') && <><p className="c-unk-wait"><span className="ai-dot" />올라온 규정을 읽고 경로를 짜는 중…</p><div className="c-tskel" /><div className="c-tskel s" /></>}
          {ai.s === 'login' && <p>로그인하면 A.I.가 올라온 규정을 근거로 경로를 추천해 드려요. <Link href={`/login?next=${encodeURIComponent(`/route?q=${encodeURIComponent(q)}`)}`}>로그인 →</Link></p>}
          {ai.s === 'none' && <p>올라온 규정에서 이 상황에 맞는 근거를 찾지 못했어요. 상황을 조금 더 자세히 적어 보세요.</p>}
          {ai.s === 'err' && <p className="c-unk-off">{ai.msg} <button type="button" onClick={load}>다시 시도</button></p>}
        </div>
      )}
    </>
  );
}
