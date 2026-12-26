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
export default function NaviOptions({ q, paths: paths0, n: n0, saved, loggedIn, enabled, admin }) {
  const [found, setFound] = useState({ paths: paths0, n: n0 });   // 지금 쓰는 법령·규정 경로들
  const { paths, n } = found;
  const has = paths.length > 0;
  const [mode, setMode] = useState(has ? 'law' : 'ai');
  const [view, setView] = useState('ask');          // ask 묻기 · no 다른 경로 고르기 · go 안내 중
  const [first, setFirst] = useState('');           // 안내를 시작한 경로
  const [hint, setHint] = useState('');
  const [ai, setAi] = useState({ ai: saved?.ai ? { s: 'ok', ...saved.ai } : null, ai2: saved?.ai2 ? { s: 'ok', ...saved.ai2 } : null });

  const [out, setOut] = useState([]);               // 버린(제외한) 경로들
  const [round, setRound] = useState(0);            // 다시 추천을 받은 횟수 (안내 화면을 새로 시작)
  const [err, setErr] = useState('');
  const ban = useRef({ skip: [], avoid: [] });      // 다음 추천에서 뺄 조문과 경로
  const origin = useRef(null);                      // 처음 버리기 전의 경로들 ('처음으로'에서 되돌림)
  const keepOut = (list) => { setOut(list); ban.current = { skip: [...new Set(list.flatMap((o) => o.refs))], avoid: list.map((o) => o.title) }; };

  // 경로 하나의 내용. 법령·규정 경로는 이미 있고, A.I. 경로는 받아 온 상태(s)를 함께 줌
  const getPath = (id) => (isAi(id) ? { id, ...AI[id], ...(ai[id] || { s: 'idle' }) } : { s: 'ok', ...paths.find((p) => p.id === id) });

  const load = async (id) => {
    const { skip, avoid } = ban.current;
    // '다른 추천'은 지금 A.I. 경로와도 달라야 함
    const more = avoid.length && id === 'ai2' && ai.ai?.route ? [ai.ai.route.checks.map((c) => c.t).join(' → ')] : [];
    const set = (v) => setAi((o) => ({ ...o, [id]: v }));
    if (!enabled) return set({ s: 'err', msg: 'A.I. 추천은 준비 중이에요.' });
    if (!loggedIn) return set({ s: 'login' });
    set({ s: 'wait' });
    try {
      const r = await fetch('/api/route-ai', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, alt: id === 'ai2', skip, avoid: [...avoid, ...more] }) });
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
  // 현재 경로 취소하고 다시 추천 받기: 규정·공개 팁에서 먼저, 더 없으면 A.I.에게
  const cancel = async (p) => {
    origin.current ??= { found, ai };
    keepOut([...out, { ...p, snap: { found, ai } }]);
    setErr(''); setRound((x) => x + 1); setAi({ ai: null, ai2: null });
    if (isAi(p.id)) { setMode('ai'); setFirst('ai'); setView('go'); load('ai'); return show(); }
    setView('load'); show();
    try {
      const r = await fetch('/api/route-next', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ q, skip: ban.current.skip }) });
      const j = await r.json().catch(() => ({}));
      if (!r.ok) throw new Error(j.error || '경로를 다시 찾지 못했어요.');
      setFound({ paths: j.paths, n: j.n });
      if (j.paths.length) { setMode('law'); setFirst('law'); setView('go'); } else { setMode('ai'); setView('ask'); }
    } catch (e) { setErr(e.message || '연결이 끊겼어요.'); setView('err'); }
  };
  // 제외한 경로 되살리기: 버리기 전 상태로 돌아가 그 경로를 1단계부터
  const revive = (o) => {
    keepOut(out.filter((x) => x !== o));
    setFound(o.snap.found); setAi(o.snap.ai); setErr('');
    setMode(isAi(o.id) ? 'ai' : 'law'); setFirst(o.id); setRound((x) => x + 1); setView('go'); show();
  };
  const pick = (m) => {
    if (m === 'law' && !has) return setHint('이 상황에 맞는 규정이나 공개 팁을 찾지 못했어요. A.I. 추천을 받아 보세요.');
    setHint(''); setMode(m); setView('ask');
  };

  // 찾기가 끝나면 추천 선택 상자로 바로 이동
  const box = useRef(null);
  const show = () => requestAnimationFrame(() => { box.current?.focus({ preventScroll: true }); box.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }); });
  // 처음으로: 버린 경로도 모두 되돌려 새로 시작
  const reset = () => {
    const base = origin.current;
    origin.current = null;
    if (base) { setFound(base.found); setAi(base.ai); }
    keepOut([]); setErr('');
    setMode((base?.found || found).paths.length ? 'law' : 'ai'); setView('ask'); setHint(''); show();
  };
  const latest = useRef(reset);
  useEffect(() => { latest.current = reset; });
  useEffect(() => {
    show();
    const again = () => latest.current();
    window.addEventListener('clip:navi-ask', again);
    return () => window.removeEventListener('clip:navi-ask', again);
  }, []);

  const cnt = [n.law && `조문 ${n.law}`, n.book && `사례집 ${n.book}`, n.trust && `신뢰 자료 ${n.trust}`, n.tip && `공개 팁 ${n.tip}`, n.file && `첨부 파일 ${n.file}`].filter(Boolean).join(' · ');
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
      {out.length > 0 && (
        <div className="c-outs"><span>제외한 경로</span>
          {out.map((o, i) => <span key={i} className="o" title={o.title}>{o.name}<button type="button" onClick={() => revive(o)}>되살리기</button></span>)}
        </div>
      )}
      {view === 'load' && <div className="c-ask" aria-live="polite"><p className="c-unk-wait"><span className="ai-dot" />버린 경로를 빼고 다시 찾는 중…</p><div className="c-tskel" /></div>}
      {view === 'err' && <div className="c-ask"><b>{err}</b><div className="c-btns"><button type="button" className="bk" onClick={reset}>처음으로 되돌아가기</button></div></div>}

      {view === 'ask' && (
        <div className="c-ask">
          <b>{mode === 'ai' && out.length > 0 && !has ? '규정과 공개 팁에서는 더 추천할 경로가 없어요. ' : ''}{mode === 'law' ? '법령·규정 경로로 추천을 받으시겠습니까?' : 'A.I. 경로로 추천을 받으시겠습니까?'}</b>
          <p>{mode === 'law'
            ? `규정의 항·호와 공개 팁${loggedIn ? ', 첨부 파일' : ''}에서 찾은 근거로 안내합니다.${loggedIn ? '' : ' 로그인하면 공개 팁의 첨부 파일에서도 찾아요.'}`
            : `${out.length ? '제외한 경로는 빼고 새로 짭니다. ' : has ? '' : '맞는 규정이나 공개 팁이 없어 A.I. 추천을 골랐어요. '}${ai.ai?.s === 'ok' ? '이미 짜 둔 경로가 있어 AI 횟수를 쓰지 않습니다.' : loggedIn ? '오늘 AI 횟수에서 1회를 씁니다.' : 'A.I. 추천은 로그인한 뒤 쓸 수 있어요.'}`}</p>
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
          <div className="c-btns"><button type="button" className="bk" onClick={() => setView('ask')}>이전 단계로</button></div>
        </div>
      )}
      {view === 'go' && <NaviView q={q} first={first} getPath={getPath} key={round} others={others} need={need} load={load}
        onPath={(id) => setMode(isAi(id) ? 'ai' : 'law')} onReset={reset} onBack={() => { setView('ask'); show(); }} onCancel={cancel} excluded={out.length > 0} redo={admin ? redo : null} />}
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
