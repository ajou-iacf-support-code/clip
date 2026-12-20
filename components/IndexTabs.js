'use client';
import { useState } from 'react';
import Link from 'next/link';

// 다이어리 색인 탭: 마우스를 올리거나 누르면 목록이 펼쳐집니다.
// groups: [{ key, label, color, items: [{ key, label, title, sub, href }], empty }]
export default function IndexTabs({ groups, active, onPick }) {
  const [open, setOpen] = useState(null);
  const shown = groups.filter((g) => g.items.length || g.empty);
  const openKey = active?.group ?? open;
  return (
    <nav className="c-dx" aria-label="참고 자료 색인">
      {shown.map((g) => (
        <div key={g.key} className={`c-g${openKey === g.key ? ' open' : ''}`} style={{ '--c': g.color }}
             onMouseLeave={() => { if (active?.group === g.key) onPick?.(null); }}>
          <button className="c-tabk" onClick={() => { onPick?.(null); setOpen(open === g.key ? null : g.key); }} aria-expanded={openKey === g.key}>
            <span>{g.label}</span><em>{g.items.length}</em>
          </button>
          <div className="c-pn">
            <h4>{g.label}</h4>
            {!g.items.length && <p className="c-none">{g.empty}</p>}
            {g.items.map((it) => {
              const inner = (<><span className="c-n">{it.label}</span><div>{it.title}<small>{it.sub}</small></div></>);
              const cls = `c-it${active?.key === it.key ? ' hl' : ''}`;
              return it.href
                ? <Link key={it.key} href={it.href} className={cls}>{inner}</Link>
                : <div key={it.key} className={cls}>{inner}</div>;
            })}
          </div>
        </div>
      ))}
    </nav>
  );
}

// 근거 목록을 탭 묶음으로
export function toGroups(items) {
  return [
    { key: 'rule', label: '규정', color: 'var(--c-green)', items: items.filter((i) => i.group === 'rule'), empty: '' },
    { key: 'law', label: '법령', color: 'var(--c-blue)', items: items.filter((i) => i.group === 'law'), empty: '' },
    { key: 'case', label: '판례', color: 'var(--c-orange)', items: [], empty: '법제처 API 연동 후 표시됩니다' },
    { key: 'tip', label: '업무팁', color: 'var(--pink)', items: items.filter((i) => i.group === 'tip'), empty: '' }
  ];
}
