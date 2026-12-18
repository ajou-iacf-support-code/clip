'use client';
import { useState } from 'react';
import Link from 'next/link';

export default function Tree({ name, branches }) {
  const [open, setOpen] = useState({ 0: true });
  return (
    <div className="panel">
      <div className="root">{name}</div>
      <div className="branches">
        {branches.map((b, i) => {
          const isOpen = !!open[i];
          return (
            <div className="branch" key={i}>
              <button aria-expanded={isOpen} onClick={() => setOpen({ ...open, [i]: !isOpen })}>
                <span className="sg">{isOpen ? '▼' : '▶'}</span>{b.t}
              </button>
              {isOpen && (
                <div className="leaves">
                  {b.l.map((l, j) => l.href ? (
                    <Link key={j} href={l.href} className="leaf link"><span>{l.name}</span><span className="ref">{l.ref}</span></Link>
                  ) : (
                    <div key={j} className="leaf"><span>{l.name}</span><span className="ref">{l.ref}</span></div>
                  ))}
                </div>
              )}
            </div>
          );
        })}
      </div>
    </div>
  );
}
