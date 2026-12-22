'use client';
import { useState } from 'react';
import IndexTabs, { toGroups } from '@/components/IndexTabs';

// job NAVI.: 출발 → 점검 → 도착, 오른쪽 가장자리에 색인 탭
// 확인할 일을 체크하면 그 일과 관련된 법령·팁이 깜빡이고, 체크해 둔 동안 테두리가 남습니다
export default function NaviView({ route, items, ai = false }) {
  const byKey = Object.fromEntries(items.map((i) => [i.key, i]));
  const [done, setDone] = useState({});
  const [blink, setBlink] = useState({ i: -1, keys: [], n: 0 });
  const [active, setActive] = useState(null);

  const chip = (k, i) => {
    const it = byKey[k];
    if (!it) return null;
    const lit = route.checks[i]?.items.some((x, j) => done[`${i}-${j}`] && x.refs.includes(k));
    const bl = blink.i === i && blink.keys.includes(k);
    return <button key={bl ? `${k}#${blink.n}` : k} type="button" title={`${it.title}${it.sub ? ` · ${it.sub}` : ''}`}
      className={`c-chip ${it.group}${lit ? ' lit' : ''}${bl ? ' blink' : ''}`} onClick={() => setActive({ group: it.group, key: k })}>{it.label}</button>;
  };
  const toggle = (i, j) => {
    const id = `${i}-${j}`, on = !done[id];
    setDone((d) => ({ ...d, [id]: on }));
    setBlink((b) => ({ i: on ? i : -1, keys: on ? route.checks[i].items[j].refs : [], n: b.n + 1 }));
  };

  return (
    <div className="c-navi">
      <div className="c-route">
        <div className="c-node start"><span className="c-pin">출발</span>
          <div className="c-box"><div className="t">현재 상황</div><b>{route.title}</b></div></div>
        {route.checks.map((c, i) => (
          <div className="c-node" key={i}><span className="c-pin">{i + 1}</span>
            <div className="c-box"><div className="t">점검 {i + 1}</div><b>{c.t}</b>
              {c.items.map((x, j) => (
                <label key={j} className={`c-chk${done[`${i}-${j}`] ? ' ok' : ''}`}><input type="checkbox" checked={!!done[`${i}-${j}`]} onChange={() => toggle(i, j)} />{x.x}</label>
              ))}
              <div className="c-chips">{c.refs.map((k) => chip(k, i))}</div>
            </div></div>
        ))}
        <div className="c-node end"><span className="c-pin">도착</span>
          <div className="c-box"><div className="t">해결방안</div><b>{route.arrive.t}</b>
            <div className="c-chips">{route.arrive.refs.map((k) => chip(k, -2))}</div></div></div>
      </div>
      <p className="c-note">{ai ? '※ A.I.가 올라온 조문을 근거로 짠 경로입니다. 정확한 기준은 원문을 확인하세요.' : '※ 경로와 업무팁은 예시입니다. 정확한 기준은 원문을 확인하세요.'} 번호를 누르면 오른쪽 색인이 열립니다.</p>
      <IndexTabs groups={toGroups(items)} active={active} onPick={setActive} />
    </div>
  );
}
