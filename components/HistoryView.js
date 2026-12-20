'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { StarIcon } from '@/components/Icons';
import { KEYS, load, save } from '@/lib/clipstore';

const DAY = 86400000;
const startOfToday = () => new Date(new Date().toDateString()).getTime();
const pad = (n) => String(n).padStart(2, '0');

function when(at) {
  const d = new Date(at), t0 = startOfToday();
  if (at >= t0) return `오늘 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (at >= t0 - DAY) return '어제';
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}

export default function HistoryView() {
  const [list, setList] = useState(null);
  const [f, setF] = useState('all');

  useEffect(() => {
    const read = () => setList(load(KEYS.hist, []));
    read();
    window.addEventListener('storage', read);
    return () => window.removeEventListener('storage', read);
  }, []);

  if (list === null) return null;

  const toggle = (q) => {
    const next = list.map((x) => (x.q === q ? { ...x, fav: !x.fav } : x));
    setList(next);
    save(KEYS.hist, next);
  };
  const favCount = list.filter((x) => x.fav).length;
  const t0 = startOfToday();
  const shown = list.filter((x) =>
    f === 'today' ? x.at >= t0 : f === 'week' ? x.at >= t0 - 6 * DAY : f === 'fav' ? x.fav : true
  );
  const go = (q) => `/search?q=${encodeURIComponent(q)}`;

  return (
    <>
      <div className="c-fl">
        <button className={f === 'all' ? 'on' : ''} onClick={() => setF('all')}>전체</button>
        <button className={f === 'today' ? 'on' : ''} onClick={() => setF('today')}>오늘</button>
        <button className={f === 'week' ? 'on' : ''} onClick={() => setF('week')}>이번 주</button>
        <button className={`fv${f === 'fav' ? ' on' : ''}`} onClick={() => setF('fav')}>★ 즐겨찾기 {favCount}</button>
      </div>

      {shown.length === 0 && (
        <div className="c-hempty">
          {list.length === 0
            ? <>아직 찾아본 업무가 없어요. <Link href="/search">통합 검색</Link>에서 찾아보면 여기에 쌓입니다.</>
            : f === 'fav' ? '별표(☆)를 누르면 즐겨찾기에 모입니다.' : '이 기간에 찾아본 업무가 없어요.'}
        </div>
      )}

      {shown.map((h) => (
        <article key={h.q} className="c-hc" data-toc={h.q}>
          <div className="c-hh">
            <Link href={go(h.q)} className="c-htt">{h.q}</Link>
            <span className="c-htm">{when(h.at)}</span>
            <button className={`c-star${h.fav ? ' on' : ''}`} onClick={() => toggle(h.q)} aria-label={h.fav ? '즐겨찾기 빼기' : '즐겨찾기'} aria-pressed={!!h.fav}>
              <StarIcon on={h.fav} />
            </button>
          </div>
          <div className="c-hsm"><b>검색 결과 요약</b>{h.summary || '요약할 내용이 없었어요.'}</div>
          <div className="c-hrl">
            <div>
              <h4>관련 법령·규정 (조문)</h4>
              {(h.laws || []).length === 0 && <p className="c-none">없음</p>}
              {(h.laws || []).map((l) => (
                <Link key={l.href || l.title} href={l.href || go(h.q)} className="c-hch"><i>{l.badge}</i>{l.title}<small>{l.sub}</small></Link>
              ))}
            </div>
            <div>
              <h4>관련 업무팁</h4>
              {(h.tips || []).length === 0 && <p className="c-none">없음</p>}
              {(h.tips || []).map((t) => (
                <Link key={t.title} href={go(h.q)} className="c-hch t"><i>{t.badge}</i>{t.title}</Link>
              ))}
            </div>
          </div>
        </article>
      ))}
    </>
  );
}
