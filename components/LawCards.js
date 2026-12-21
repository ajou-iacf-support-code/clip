import Link from 'next/link';
import { CATEGORIES, kindOrder } from '@/lib/lawkinds';

// 학교 / 법령으로 나누고, 그 안에서 종류 순서대로 보여 줍니다
export default function LawCards({ laws }) {
  return (
    <>
      {CATEGORIES.map((c) => {
        const list = laws
          .filter((l) => l.category === c.key)
          .sort((a, b) => kindOrder(a.kind) - kindOrder(b.kind) || a.name.localeCompare(b.name, 'ko'));
        if (!list.length) return null;
        return (
          <div key={c.key} className="lawgrp">
            <h3 className="lawgrp-h">{c.key} <small>{list.length}건</small></h3>
            <div className="laws">
              {list.map((l) => (
                <Link key={l.id} href={`/laws/${l.id}`} className="lawcard">
                  <span className="k">{l.kind}</span>
                  <span className="n">{l.name}</span>
                  <span className="m">시행 {l.enforced} · 조문 {l.articleCount}개</span>
                </Link>
              ))}
            </div>
          </div>
        );
      })}
    </>
  );
}
