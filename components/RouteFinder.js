'use client';
import { useState } from 'react';

export default function RouteFinder({ route }) {
  const [from, setFrom] = useState(route.from);
  const [to, setTo] = useState(route.to);
  const [done, setDone] = useState(false);

  const steps = [{ kind: '출발', n: '출', t: from || '지금 상황', d: '지금 상황에서 출발합니다.', ref: '', cls: 's' }]
    .concat(route.steps.map((s, i) => ({ ...s, n: i + 1, cls: '' })))
    .concat([{ kind: '도착', n: '도', t: route.arrive.t, d: route.arrive.d, ref: '', cls: 'e' }]);
  const count = {};
  route.steps.forEach((s) => { count[s.kind] = (count[s.kind] || 0) + 1; });

  return (
    <div className="panel">
      <div className="od">
        <label><span style={{ color: 'var(--ac)' }}>출발</span><input value={from} onChange={(e) => { setFrom(e.target.value); setDone(false); }} aria-label="출발: 지금 상황" /></label>
        <button className="swap" aria-label="출발과 도착 바꾸기" onClick={() => { setFrom(to); setTo(from); setDone(false); }}>⇆</button>
        <label><span style={{ color: 'var(--dest)' }}>도착</span><input value={to} onChange={(e) => { setTo(e.target.value); setDone(false); }} aria-label="도착: 알고 싶은 것" /></label>
      </div>
      <button className="go" onClick={() => setDone(true)}>경로 찾기</button>
      {done && (
        <div className="result">
          <div className="rhead"><b>도착까지 {route.steps.length}단계</b><span>{Object.keys(count).map((k) => `${k} ${count[k]}`).join(' · ')}</span></div>
          {steps.map((s, i) => (
            <div className="step" key={i}>
              <div className="rail"><span className={`dot ${s.cls}`}>{s.n}</span>{i < steps.length - 1 && <span className="bar" />}</div>
              <div className="body">
                <div className="h"><span className={`kind k-${s.kind}`}>{s.kind}</span><strong>{s.t}</strong></div>
                <p>{s.d}</p>
                {s.ref && <span className="ref">{s.ref}</span>}
              </div>
            </div>
          ))}
          <p className="note">경로 내용은 화면 예시입니다.</p>
        </div>
      )}
    </div>
  );
}
