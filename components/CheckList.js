'use client';
import Link from 'next/link';
import { useEffect, useRef, useState } from 'react';
import { checkOne } from '@/app/admin/check/actions';

const TAG = { ok: ['맞음', 'g'], said: ['답함', 'g'], diff: ['기준과 다름', 'y'], base: ['근거가 다름', 'y'], show: ['포켓북 원문과 다름', 'y'], none: ['답 못 함', 'w'] };
const KEEP = 'clip-answer-check-2';
const SAME = { same: '포켓북 원문과 같음', diff: '포켓북 원문과 다름', none: '포켓북에는 원문이 없어 클립의 글로 보여 줌' };

export default function CheckList({ list }) {
  const groups = [...new Set(list.map((x) => x.g))];
  const [g, setG] = useState(groups[0]);
  const [res, setRes] = useState({}), [now, setNow] = useState(''), [msg, setMsg] = useState(null);
  const halt = useRef(false);
  // 앞서 점검한 결과는 이 브라우저에만 남겨 둠
  useEffect(() => { try { setRes(JSON.parse(localStorage.getItem(KEEP)) || {}); } catch { /* 저장된 것이 없음 */ } return () => { halt.current = true; }; }, []);
  const key = (x) => `${x.ty}|${x.q}`;
  const mine = list.filter((x) => x.g === g), of = (x) => res[key(x)];
  const good = (r) => r?.s === 'ok' || r?.s === 'said';
  const redo = mine.filter((x) => of(x) && !good(of(x))), left = mine.filter((x) => !of(x));

  const run = async (xs) => {
    halt.current = false; setMsg(null);
    for (const [i, x] of xs.entries()) {
      if (halt.current) break;
      setNow(`${i + 1} / ${xs.length} 묻는 중: ${x.q}`);
      const r = await checkOne(x.id).catch(() => ({ stop: '연결이 끊겨 멈췄어요. 잠시 뒤 이어서 점검해 주세요.' }));
      if (r.stop) { setMsg({ err: r.stop }); break; }
      setRes((o) => { const n = { ...o, [key(x)]: { ...r, at: Date.now() } }; try { localStorage.setItem(KEEP, JSON.stringify(n)); } catch { /* 저장하지 못해도 화면에는 보임 */ } return n; });
    }
    setNow('');
  };
  // 클로드에게 붙여 넣어 고칠 수 있게 결과를 글로 복사
  const copy = async () => {
    const done = list.filter(of), one = (s) => String(s || '').replace(/\s+/g, ' ');
    const t = ['결과\t묶음\t범위\t질문\t기준\t답\t근거 조문\t까닭\tA.I.가 처음 쓴 답', ...done.map((x) => { const r = of(x); return [TAG[r.s]?.[0], x.g, x.ty === 'ajou' ? '교내 규정' : '전체', x.q, x.want, r.a, (r.base || []).map((b) => `${b.name} ${b.no}${b.p ? ` [${SAME[b.p]}]` : ''}`).join(' / '), r.why, r.raw].map(one).join('\t'); })].join('\n');
    try { await navigator.clipboard.writeText(t); setMsg({ t: `결과 ${done.length}개를 복사했어요. 클로드 대화창에 붙여 넣으면 됩니다.` }); } catch { setMsg({ err: '복사하지 못했어요. 브라우저의 복사 권한을 확인해 주세요.' }); }
  };

  return (
    <>
      <div className="c-abar" role="group" aria-label="질문 묶음">
        {groups.map((k) => { const xs = list.filter((x) => x.g === k); return <button key={k} className={g === k ? 'on' : ''} aria-pressed={g === k} disabled={!!now} onClick={() => setG(k)}>{k} {xs.filter((x) => good(of(x))).length}/{xs.length}</button>; })}
        <button className="cp" disabled={!list.some(of)} onClick={copy}>결과 복사</button>
      </div>
      <div className="c-ckrun">
        {now ? <><span role="status">{now}</span><button className="c-udel" onClick={() => { halt.current = true; }}>이 질문까지만 하고 멈추기</button></> : <>
          <button className="c-wsave" onClick={() => run(left.length ? left : mine)}>{left.length && left.length < mine.length ? `남은 ${left.length}개 점검` : `이 묶음 ${mine.length}개 점검`}</button>
          {redo.length > 0 && <button className="c-udel e" onClick={() => run(redo)}>안 된 {redo.length}개만 다시</button>}
        </>}
      </div>
      {msg && <div className={`c-wmsg${msg.err ? ' err' : ''}`} role="status">{msg.err || msg.t}</div>}
      <div className="c-ulist">
        {mine.map((x) => { const r = of(x); return (
          <div key={x.id} className="c-arow">
            <div className="tx">
              <div className="q"><em className={r ? TAG[r.s]?.[1] : 'n'}>{r ? TAG[r.s]?.[0] : '점검 전'}</em>{x.q}</div>
              <p>{x.ty === 'ajou' ? '교내 규정에서 찾기' : '전체에서 찾기'}{x.want && ` · 기준: ${x.want.replaceAll('|', ' 또는 ')}`}</p>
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
