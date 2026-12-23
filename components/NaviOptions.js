'use client';
import { useEffect, useRef, useState } from 'react';
import NaviView from '@/components/NaviView';
import { LawIcon, AiIcon } from '@/components/Icons';

const isAi = (id) => id === 'ai' || id === 'ai2';
const AI = {
  ai: { name: 'A.I. 추천 경로', desc: '내 상황에 맞춰 새로 짜기' },
  ai2: { name: 'A.I. 다른 추천', desc: '다른 관점으로 다시 짜기' }
};

// 길찾기: 추천을 받을지 묻고 → 한 단계씩 보여 주며 → 단계마다 계속 갈지, 다른 경로로 바꿀지 고릅니다
// paths: 법령·규정·공개 팁으로 만든 경로들 [{ id, name, desc, route, items }] (AI를 쓰지 않음)
export default function NaviOptions({ q, paths, n, saved, loggedIn, enabled, admin }) {
  const has = paths.length > 0;
  const [mode, setMode] = useState(has ? 'law' : 'ai');
  const [view, setView] = useState('ask');          // ask 묻기 · no 다른 경로 고르기 · go 안내 중
  const [first, setFirst] = useState('');           // 안내를 시작한 경로
  const [hint, setHint] = useState('');
  const [ai, setAi] = useState({ ai: saved?.ai ? { s: 'ok', ...saved.ai } : null, ai2: saved?.ai2 ? { s: 'ok', ...saved.ai2 } : null });

  // 경로 하나의 내용. 법령·규정 경로는 이미 있고, A.I. 경로는 받아 온 상태(s)를 함께 줌
  const getPath = (id) => (isAi(id) ? { id, ...AI[id], ...(ai[id] || { s: 'idle' }) } : { s: 'ok', ...paths.find((p) => p.id === id) });

  const load = async (id) => {
    const set = (v) => setAi((o) => ({ ...o, [id]: v }));
    if (!enabled) return set({ s: 'err', msg: 'A.I. 추천은 준비 중이에요.' });
    if (!loggedIn) return set({ s: 'login' });
    set({ s: 'wait' });
    try {
      const r = await fetch('/api/route-ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, alt: id === 'ai2' }) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return set({ s: 'login' });
      if (!r.ok) return set({ s: 'err', msg: j.error || 'A.I. 추천을 받지 못했어요.' });
      set(j.none ? { s: 'none' } : { s: 'ok', route: j.route, items: j.items });
    } catch { set({ s: 'err', msg: '연결이 끊겼어요.' }); }
  };
  // 경로를 고르면 부름: A.I. 경로가 아직 없으면 받아 옴
  const need = (id) => { if (isAi(id) && !['ok', 'wait'].includes(ai[id]?.s)) load(id); };
  const redo = async (id) => {
    await fetch('/api/route-ai', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, alt: id === 'ai2' }) }).catch(() => {});
    setFirst(id); setView('ask'); setAi((o) => ({ ...o, [id]: null }));
  };

  // 지금 경로 말고 고를 수 있는 경로 (A.I. 다른 추천은 A.I. 추천을 받은 뒤에)
  const others = (cur) => [...paths.map((p) => p.id), 'ai', ...(cur === 'ai' || ai.ai?.s === 'ok' || ai.ai2 ? ['ai2'] : [])].filter((id) => id !== cur);
  const start = (id) => { setMode(isAi(id) ? 'ai' : 'law'); setFirst(id); setView('go'); need(id); };
  const pick = (m) => {
    if (m === 'law' && !has) return setHint('이 상황에 맞는 규정이나 공개 팁을 찾지 못했어요. A.I. 추천을 받아 보세요.');
    setHint(''); setMode(m); setView('ask');
  };

  // 찾기가 끝나면 추천 선택 상자로 바로 이동
  const box = useRef(null);
  const show = () => requestAnimationFrame(() => { box.current?.focus({ preventScroll: true }); box.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
  const reset = () => { setMode(has ? 'law' : 'ai'); setView('ask'); setHint(''); show(); };
  useEffect(() => {
    show();
    window.addEventListener('clip:navi-ask', reset);
    return () => window.removeEventListener('clip:navi-ask', reset);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps

  const cnt = [n.law && `조문 ${n.law}`, n.tip && `공개 팁 ${n.tip}`, n.file && `첨부 파일 ${n.file}`].filter(Boolean).join(' · ');
  return (
    <>
      <div className="c-ropt" role="group" aria-label="경로 옵션" ref={box} tabIndex={-1}>
        <button type="button" className={`c-ro${mode === 'law' ? ' on' : ''}${has ? '' : ' off'}`} aria-pressed={mode === 'law'} onClick={() => pick('law')}>
          <b><LawIcon />법령·규정 추천</b><small>{has ? `맞는 근거: ${cnt}` : '맞는 규정이나 공개 팁이 없어요'}</small>
        </button>
        <button type="button" className={`c-ro ai${mode === 'ai' ? ' on' : ''}`} aria-pressed={mode === 'ai'} onClick={() => pick('ai')}>
          <b><AiIcon />A.I. 추천</b><small>올라온 규정을 읽고 내 상황에 맞춰 짜요</small>
        </button>
      </div>
      <p className="c-rmsg" aria-live="polite">{hint}</p>

      {view === 'ask' && (
        <div className="c-ask">
          <b>{mode === 'law' ? '법령·규정 경로로 추천을 받으시겠습니까?' : 'A.I. 경로로 추천을 받으시겠습니까?'}</b>
          <p>{mode === 'law'
            ? `규정의 항·호와 공개 팁${loggedIn ? ', 첨부 파일' : ''}에서 찾은 근거로 안내합니다.${loggedIn ? '' : ' 로그인하면 공개 팁의 첨부 파일에서도 찾아요.'}`
            : `${has ? '' : '맞는 규정이나 공개 팁이 없어 A.I. 추천을 골랐어요. '}${ai.ai?.s === 'ok' ? '이미 짜 둔 경로가 있어 AI 횟수를 쓰지 않습니다.' : loggedIn ? '오늘 AI 횟수에서 1회를 씁니다.' : 'A.I. 추천은 로그인한 뒤 쓸 수 있어요.'}`}</p>
          <div className="c-btns">
            <button type="button" className="pri" onClick={() => start(mode)}>예</button>
            <button type="button" onClick={() => setView('no')}>아니오, 다른 경로 보기</button>
          </div>
        </div>
      )}
      {view === 'no' && (
        <div className="c-ask">
          <b>다른 경로를 골라 주세요</b>
          <Alts ids={others(mode)} getPath={getPath} onPick={start} />
          <div className="c-btns"><button type="button" className="bk" onClick={() => setView('ask')}>← 이전 단계로</button></div>
        </div>
      )}
      {view === 'go' && <NaviView q={q} first={first} getPath={getPath} others={others} need={need} load={load}
        onPath={(id) => setMode(isAi(id) ? 'ai' : 'law')} onReset={reset} onBack={() => { setView('ask'); show(); }} redo={admin ? redo : null} />}
    </>
  );
}

// 고를 수 있는 다른 경로 목록
export function Alts({ ids, getPath, onPick }) {
  return (
    <div className="c-alts">
      {ids.map((id) => {
        const p = getPath(id);
        return <button key={id} type="button" className={`c-ro${isAi(id) ? ' ai' : ''}`} onClick={() => onPick(id)}><b>{isAi(id) ? <AiIcon /> : <LawIcon />}{p.name}</b><small>{p.desc}</small></button>;
      })}
    </div>
  );
}
