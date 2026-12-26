'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import IndexTabs, { toGroups } from '@/components/IndexTabs';
import { Alts } from '@/components/NaviOptions';
import { NextIcon, PrevIcon, ForkIcon, RetryIcon, StartIcon } from '@/components/Icons';

const ALPHA = 'ABCDEFGHIJKLMNOPQRSTUVWXYZ';
const isAi = (id) => id === 'ai' || id === 'ai2';

// 지나온 단계에 나온 순서대로 번호를 다시 붙입니다 (경로를 바꿔도 번호가 겹치지 않게)
function relabel(items) {
  let n = 0, a = 0;
  return items.map((i) => {
    const b = i.group === 'tip' ? ALPHA[a++] ?? '+' : String(++n);
    return { ...i, badge: b, label: `${i.group === 'tip' ? (i.book ? '사례' : i.trust ? '자료' : i.file ? '첨부' : '팁') : i.group === 'rule' ? '규정' : '법령'} ${b}` };
  });
}

// job NAVI. 안내: 출발 → 점검(한 단계씩) → 도착
// 단계마다 '이 경로로 계속' 또는 '다른 경로 추천'을 고릅니다. 확인할 일을 체크하면 관련된 법령·팁이 깜빡입니다
export default function NaviView({ q, first, getPath, others, need, load, onPath, onReset, onBack, onCancel, excluded, redo }) {
  const [cur, setCur] = useState(first);           // 지금 따라가는 경로
  const [steps, setSteps] = useState([]);          // 지나온 단계 [{ id, i }] — 첫 단계는 아래에서 채움
  const [turn, setTurn] = useState(false);         // 다른 경로를 고르는 중
  const [end, setEnd] = useState(false);
  const [ask, setAsk] = useState(false);           // '다시 추천' 확인 중
  const [done, setDone] = useState({});
  const [blink, setBlink] = useState({ k: '', keys: [], n: 0 });
  const [active, setActive] = useState(null);

  const path = getPath(cur);
  const check = (s) => getPath(s.id).route?.checks[s.i];
  // 그 경로에서 다음에 볼 단계: 아직 안 봤고, 새로운 근거가 하나라도 있는 것
  const nextOf = (p, list) => {
    if (p.s !== 'ok') return -1;
    const seen = new Set(list.flatMap((s) => check(s)?.refs || []));
    return p.route.checks.findIndex((c, i) => !list.some((s) => s.id === p.id && s.i === i) && (!list.length || !c.refs.length || c.refs.some((r) => !seen.has(r))));
  };
  // 경로가 준비되면(또는 바꾼 경로를 받아 오면) 그 경로의 단계를 이어 붙임
  const [wait, setWait] = useState(true);
  if (wait && path.s === 'ok') {
    const i = nextOf(path, steps);
    setWait(false);
    if (i >= 0) setSteps([...steps, { id: cur, i }]); else setEnd(true);
  }

  const go = () => {
    const i = nextOf(path, steps);
    if (i >= 0) setSteps([...steps, { id: cur, i }]); else setEnd(true);
  };
  const change = (id) => { setCur(id); setTurn(false); setEnd(false); setWait(true); need(id); onPath(id); };

  // 이전 단계로: 첫 단계면 추천을 고르는 상자로, 그다음부터는 바로 앞 단계로
  const back = () => {
    setTurn(false); setAsk(false);
    if (end) return setEnd(false);
    if (wait) { // 바꾼 경로를 받는 중이거나 받지 못했을 때는 바꾸기 전으로
      if (!steps.length) return onBack();
      const id = steps[steps.length - 1].id;
      setWait(false); setCur(id); return onPath(id);
    }
    if (steps.length < 2) return onBack();
    const list = steps.slice(0, -1), id = list[list.length - 1].id;
    setSteps(list); setCur(id); onPath(id);
  };
  // 새 단계가 나오면 그 단계가 보이게 화면을 옮김
  const now = useRef(null);
  const count = steps.length + (end ? 1 : 0);
  useEffect(() => { if (count > 1) now.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [count, turn, ask]);

  const shown = steps.map((s) => ({ ...s, c: check(s) })).filter((s) => s.c);
  const pool = Object.fromEntries([...new Set([...steps.map((s) => s.id), cur])].flatMap((id) => (getPath(id).items || []).map((i) => [i.key, i])));
  const arrive = end && path.s === 'ok' ? path.route.arrive : null;
  const items = relabel([...new Set([...shown.flatMap((s) => s.c.refs), ...(arrive?.refs || [])])].map((k) => pool[k]).filter(Boolean));
  const byKey = Object.fromEntries(items.map((i) => [i.key, i]));

  const chip = (k, s) => {
    const it = byKey[k];
    if (!it) return null;
    const lit = s && s.c.items.some((x, j) => done[`${s.id}-${s.i}-${j}`] && x.refs.includes(k));
    const bl = s && blink.k === `${s.id}-${s.i}` && blink.keys.includes(k);
    return <button key={bl ? `${k}!${blink.n}` : k} type="button" title={`${it.title}${it.sub ? ` · ${it.sub}` : ''}`}
      className={`c-chip ${it.group}${lit ? ' lit' : ''}${bl ? ' blink' : ''}`} onClick={() => setActive({ group: it.group, key: k })}>{it.label}</button>;
  };
  const toggle = (s, j) => {
    const id = `${s.id}-${s.i}-${j}`, on = !done[id];
    setDone((d) => ({ ...d, [id]: on }));
    setBlink((b) => ({ k: `${s.id}-${s.i}`, keys: on ? s.c.items[j].refs : [], n: b.n + 1 }));
  };
  const ids = others(cur);
  // 현재 경로 버리기: 지나온 단계와 이 경로의 (아직 안 본 단계까지) 모든 근거를 뺍니다
  const cancel = () => {
    const c = path.route;
    onCancel({ id: cur, name: path.name, title: c.checks.map((x) => x.t).join(' → '),
      refs: [...new Set([...shown.flatMap((s) => s.c.refs), ...c.checks.flatMap((x) => x.refs), ...c.arrive.refs].map((k) => k.split('#')[0]))] });
  };
  const askBox = ask && (
    <div className="c-turn">
      <b>현재 경로를 취소하고 다시 추천을 받으시겠습니까?</b>
      <p>지나온 단계와 체크한 내용이 지워지고, 이 경로에 나온 조문은 빼고 새로 찾습니다.{isAi(cur) ? ' 오늘 AI 횟수에서 1회를 씁니다.' : ''}</p>
      <div className="c-btns"><button type="button" className="pri" onClick={cancel}>예, 다시 추천 받기</button><button type="button" onClick={() => setAsk(false)}>아니오</button></div>
    </div>
  );
  // 한 줄 버튼: PC는 l(긴 글자), 휴대폰은 s(짧은 글자)
  const opt = (Icon, l, s, onClick, cls = '', title = l) => (
    <button type="button" className={cls} title={title} aria-label={title} onClick={onClick}><Icon /><span className="l">{l}</span><span className="s">{s}</span></button>
  );
  const backs = (prev) => <>
    {prev && opt(PrevIcon, '이전', '이전', back, 'bk', '이전 단계로')}
    {opt(StartIcon, '처음으로', '처음으로', onReset, 'bk', '처음으로 되돌아가기')}
    {opt(RetryIcon, '다시 추천', '다시 추천', () => { setTurn(false); setAsk(true); }, 'bk no', '현재 경로 취소하고 다시 추천 받기')}
  </>;
  const more = !end && path.s === 'ok' && nextOf(path, steps) >= 0;

  // A.I. 경로를 받는 중이거나 받지 못했을 때
  const status = wait && path.s !== 'ok' && (
    <div className="c-ask" aria-live="polite">
      {(path.s === 'wait' || path.s === 'idle') && <><p className="c-unk-wait"><span className="ai-dot" />올라온 규정을 읽고 경로를 짜는 중…</p><div className="c-tskel" /><div className="c-tskel s" /><div className="c-btns">{steps.length > 0 && <button type="button" className="bk" onClick={back}>이전 단계로</button>}<button type="button" className="bk" onClick={onReset}>처음으로 되돌아가기</button></div></>}
      {path.s === 'login' && <p>로그인하면 A.I.가 올라온 규정을 근거로 경로를 추천해 드려요. <Link href={`/login?next=${encodeURIComponent(`/route?q=${encodeURIComponent(q)}`)}`}>로그인 →</Link></p>}
      {path.s === 'none' && <p>{excluded ? '버린 경로를 빼면 맞는 근거를 더 찾지 못했어요. 제외한 경로를 되살리거나, 상황을 조금 더 자세히 적어 보세요.' : '올라온 규정에서 이 상황에 맞는 근거를 찾지 못했어요. 상황을 조금 더 자세히 적거나 다른 경로를 골라 보세요.'}</p>}
      {path.s === 'err' && <p>{path.msg}</p>}
      {!['wait', 'idle'].includes(path.s) && <>
        {ids.length > 0 && <Alts ids={ids.filter((id) => id !== 'ai2')} getPath={getPath} onPick={change} />}
        <div className="c-btns">{path.s === 'err' && <button type="button" className="pri" onClick={() => load(cur)}>다시 시도</button>}{steps.length > 0 && <button type="button" className="bk" onClick={back}>이전 단계로</button>}<button type="button" className="bk" onClick={onReset}>처음으로 되돌아가기</button></div>
      </>}
    </div>
  );

  return (
    <div className="c-navi">
      <div className="c-route">
        <div className="c-node start"><span className="c-pin">출발</span>
          <div className="c-box"><div className="t">현재 상황</div><b>{(shown[0] ? getPath(shown[0].id) : path).route?.title || q}</b></div></div>
        {shown.map((s, k) => {
          const last = k === shown.length - 1 && !end && !wait;
          return (
            <div className={`c-node${last ? ' now' : ''}`} key={`${s.id}-${s.i}`} ref={last ? now : null}><span className="c-pin">{k + 1}</span>
              <div className="c-box"><div className="t">점검 {k + 1}<span className="c-pn-t">{getPath(s.id).name}</span></div><b>{s.c.t}</b>
                {s.c.items.map((x, j) => (
                  <label key={j} className={`c-chk${done[`${s.id}-${s.i}-${j}`] ? ' ok' : ''}`}><input type="checkbox" checked={!!done[`${s.id}-${s.i}-${j}`]} onChange={() => toggle(s, j)} />{x.x}</label>
                ))}
                <div className="c-chips">{s.c.refs.map((r) => chip(r, s))}</div>
                {last && askBox}
                {last && !ask && (
                  <div className="c-turn">
                    {!turn && <div className="c-opts">
                      {opt(NextIcon, more ? '이 경로로 계속' : '도착지 보기', more ? '계속' : '도착지', go, 'pri')}
                      {ids.length > 0 && opt(ForkIcon, '다른 경로 추천', '다른 경로', () => setTurn(true))}
                      <i />
                      {backs(k > 0)}
                    </div>}
                    {turn && <>
                      <p>여기까지는 그대로 두고, 다음 단계부터 따라갈 경로를 골라 주세요.</p>
                      <Alts ids={ids} getPath={getPath} onPick={change} />
                      <div className="c-btns"><button type="button" className="bk" onClick={() => setTurn(false)}>취소</button></div>
                    </>}
                  </div>
                )}
              </div></div>
          );
        })}
        {arrive && (
          <div className="c-node end" ref={now}><span className="c-pin">도착</span>
            <div className="c-box"><div className="t">해결방안</div><b>{arrive.t}</b>
              <div className="c-chips">{arrive.refs.map((r) => chip(r))}</div>
              {askBox}
              {!ask && <div className="c-turn"><div className="c-opts">{backs(true)}</div></div>}
              {!ask && redo && isAi(cur) && !excluded && <p className="c-unk-note"><button type="button" onClick={() => redo(cur)}>저장된 A.I. 경로 지우기 (관리자)</button></p>}
            </div></div>
        )}
      </div>
      {status}
      <p className="c-note">{isAi(cur) ? '※ A.I. 추천은 틀릴 수 있으니 근거 원문을 꼭 확인하세요.' : '※ 규정과 팁에서 자동으로 찾은 내용입니다. 정확한 기준은 원문을 확인하세요.'} 확인한 일을 체크하면 관련 근거가 깜빡이고, 번호를 누르면 오른쪽 색인이 열립니다.</p>
      <div className="c-dxw"><IndexTabs groups={toGroups(items)} active={active} onPick={setActive} /></div>
    </div>
  );
}
