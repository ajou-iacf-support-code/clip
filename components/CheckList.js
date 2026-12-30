'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { checkOne } from '@/app/admin/check/actions';

const TAG = { ok: ['맞음', 'g'], said: ['답함', 'g'], diff: ['기준과 다름', 'y'], base: ['근거가 다름', 'y'], show: ['포켓북 원문과 다름', 'y'], none: ['답 못 함', 'w'], skip: ['담당자 안내', 'g'] };
const KEEP = 'clip-answer-check-3';
const SAME = { same: '포켓북 원문과 같음', diff: '포켓북 원문과 다름', none: '포켓북에는 원문이 없어 클립의 글로 보여 줌' };

const when = (t) => (t ? new Date(t).toLocaleString('ko-KR', { timeZone: 'Asia/Seoul', month: 'numeric', day: 'numeric', hour: '2-digit', minute: '2-digit', hour12: false }) : '');

export default function CheckList({ list, ver, quota }) {
  const groups = [...new Set(list.map((x) => x.g))];
  const [g, setG] = useState(groups[0]);
  const [res, setRes] = useState({}), [now, setNow] = useState(''), [msg, setMsg] = useState(null), [rest, setRest] = useState(quota);
  const halt = useRef(false), fresh = useRef(new Set());
  // 앞서 점검한 결과는 이 브라우저에만 남겨 둠
  useEffect(() => { try { setRes(JSON.parse(localStorage.getItem(KEEP)) || {}); } catch { /* 저장된 것이 없음 */ } return () => { halt.current = true; }; }, []);
  const key = (x) => `${x.ty}|${x.q}`;
  // 답하는 방식(ver)이나 기준이 바뀌기 전에 점검한 결과는 쓰지 않음. '맞음'은 이번에 물었거나 서버에 저장된 답이 지금 기준에도 맞을 때만
  const sig = (x) => `${ver}|${x.want}|${x.base || ''}`;
  const of = (x) => { const r = res[key(x)]; return r && r.v === sig(x) && (r.s !== 'ok' || x.saved || fresh.current.has(key(x))) ? r : x.saved; };
  const mine = list.filter((x) => x.g === g), good = (r) => ['ok', 'said', 'skip'].includes(r?.s);
  // 아직 묻지 않은 것부터, 그다음 안 된 것
  const todo = [...list.filter((x) => !of(x)), ...list.filter((x) => of(x) && !good(of(x)))];

  const run = async (xs) => {
    halt.current = false; setMsg(null);
    for (const [i, x] of xs.entries()) {
      if (halt.current) break;
      setNow(`${i + 1} / ${xs.length} 묻는 중: ${x.q}`);
      const r = await checkOne(x.id).catch(() => ({ stop: '연결이 끊겨 멈췄어요. 잠시 뒤 이어서 점검해 주세요.' }));
      if (Number.isFinite(r.left)) setRest(r.left);
      if (r.stop) { setMsg({ err: r.stop }); break; }
      fresh.current.add(key(x));
      setRes((o) => { const n = { ...o, [key(x)]: { ...r, v: sig(x), at: Date.now() } }; try { localStorage.setItem(KEEP, JSON.stringify(n)); } catch { /* 저장하지 못해도 화면에는 보임 */ } return n; });
    }
    setNow('');
  };
  // 클로드에게 붙여 넣어 고칠 수 있게 결과를 글로 복사
  const copy = async () => {
    const done = list.filter(of), one = (s) => String(s || '').replace(/\s+/g, ' ');
    const t = ['결과\t점검한 때\t묶음\t범위\t질문\t기준\t답\t근거 조문\t까닭\tA.I.가 처음 쓴 답', ...done.map((x) => { const r = of(x); return [TAG[r.s]?.[0], when(r.at), x.g, x.ty === 'ajou' ? '교내 규정' : '전체', x.q, x.want, r.a, (r.base || []).map((b) => `${b.name} ${b.no}${b.p ? ` [${SAME[b.p]}]` : ''}`).join(' / '), r.why, r.raw].map(one).join('\t'); })].join('\n');
    try { await navigator.clipboard.writeText(t); setMsg({ t: `결과 ${done.length}개를 복사했어요.${done.length < list.length ? ` 아직 점검하지 않은 ${list.length - done.length}개는 빠졌어요.` : ''} 클로드 대화창에 붙여 넣으면 됩니다.` }); } catch { setMsg({ err: '복사하지 못했어요. 브라우저의 복사 권한을 확인해 주세요.' }); }
  };

  return (
    <>
      <div className="c-abar" role="group" aria-label="질문 묶음">
        {groups.map((k) => { const xs = list.filter((x) => x.g === k); return <button key={k} className={g === k ? 'on' : ''} aria-pressed={g === k} disabled={!!now} onClick={() => setG(k)}>{k} {xs.filter((x) => good(of(x))).length}/{xs.length}</button>; })}
        <button className="cp" disabled={!list.some(of)} onClick={copy}>결과 복사</button>
      </div>
      <div className="c-ckrun">
        {now ? <><span role="status">{now}</span><button className="c-udel" onClick={() => { halt.current = true; }}>이 질문까지만 하고 멈추기</button></> : <>
          {todo.length > 0 ? <button className="c-wsave" onClick={() => run(todo)}>새로 물어야 할 질문만 점검 ({todo.length}개)</button> : <span role="status">새로 물어야 할 질문이 없어요.</span>}
          <button className="c-udel e" onClick={() => run(mine)}>{g} {mine.length}개 모두 다시 묻기</button>
          {Number.isFinite(rest) && <span>오늘 남은 점검 {rest}번</span>}
        </>}
      </div>
      {msg && <div className={`c-wmsg${msg.err ? ' err' : ''}`} role="status">{msg.err || msg.t}</div>}
      <div className="c-ulist">
        {mine.map((x) => { const r = of(x); return (
          <div key={x.id} className="c-arow">
            <div className="tx">
              <div className="q"><em className={r ? TAG[r.s]?.[1] : 'n'}>{r ? TAG[r.s]?.[0] : '점검 전'}</em>{x.q}</div>
              <p>{x.ty === 'ajou' ? '교내 규정에서 찾기' : '전체에서 찾기'}{x.want && ` · 기준: ${x.want.replaceAll('|', ' 또는 ')}`}{r?.at && ` · ${when(r.at)} 점검`}</p>
              {r?.a && <p className="t">{r.a}</p>}
              {r?.base?.map((b, i) => (
                <p key={i}>근거: {b.href ? <Link href={b.href} target="_blank">{b.name} {b.no}</Link> : `${b.name} ${b.no}`}{b.sub && ` (${b.sub})`}{x.want && b.ok && ' · 맞는 조문'}{b.p && ` · ${SAME[b.p]}`}{b.t && <><br />{b.t}</>}</p>))}
              {r?.why && <p>까닭: {r.why}</p>}
              {r?.raw && <p>A.I.가 처음 쓴 답: {r.raw}</p>}
            </div>
            <div className="bt"><button className="c-udel e" disabled={!!now} onClick={() => run([x])}>{r ? '다시 묻기' : '묻기'}</button></div>
          </div>); })}
      </div>
    </>
  );
}
