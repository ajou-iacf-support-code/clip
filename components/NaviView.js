'use client';
import { useState } from 'react';
import IndexTabs, { toGroups } from '@/components/IndexTabs';

// job NAVI.: 출발 → 점검 → 도착, 오른쪽 가장자리에 색인 탭
export default function NaviView({ route, items }) {
  const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
  const [done, setDone] = useState({});
  const [active, setActive] = useState(null);
  const chip = (k) => {
    const it = byKey[k];
    if (!it) return null;
    return <button key={k} type="button" className={`c-chip ${it.group}`} onClick={() => setActive({ group: it.group, key: k })}>{it.label}</button>;
  };
  const toggle = (id) => setDone((d) => ({ ...d, [id]: !d[id] }));

  return (
    <div className="c-navi">
      <div className="c-route">
        <div className="c-node start"><span className="c-pin">출발</span>
          <div className="c-box"><div className="t">현재 상황</div><b>{route.title}</b></div></div>
        {route.checks.map((c, i) => (
          <div className="c-node" key={i}><span className="c-pin">{i + 1}</span>
            <div className="c-box"><div className="t">점검 {i + 1}</div><b>{c.t}</b>
              {c.items.map((x, j) => {
                const id = `${i}-${j}`;
                return <label key={id} className={`c-chk${done[id] ? ' ok' : ''}`}><input type="checkbox" checked={!!done[id]} onChange={() => toggle(id)} />{x}</label>;
              })}
              <div className="c-chips">{c.refs.map((k) => chip(k))}</div>
            </div></div>
        ))}
        <div className="c-node end"><span className="c-pin">도착</span>
          <div className="c-box"><div className="t">해결방안</div><b>{route.arrive.t}</b>
            <div className="c-chips">{route.arrive.refs.map((k) => chip(k))}</div></div></div>
      </div>
      <p className="c-note">※ 경로와 업무팁은 예시입니다. 정확한 기준은 원문을 확인하세요. 번호를 누르면 오른쪽 색인이 열립니다.</p>
      <IndexTabs groups={toGroups(items)} active={active} onPick={setActive} />
    </div>
  );
}
