'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HomeIcon, NaviIcon, DictIcon, AiIcon } from '@/components/Icons';
import { KEYS, load, save, addCopy } from '@/lib/clipstore';

// 넓은 PC 화면에서 본문 양옆에 따라다니는 도구
// 왼쪽: 바로가기 · 목차 / 오른쪽: 최근 본 조문 · 메모장 · 보기 설정
const RAIL = 190, GAP = 20;
const SCALES = [1, 1.1, 1.2];
const COPY_KINDS = [
  ['sum', '요약 복사한 것 보기', '요약 복사한 것'],
  ['art', '조문 복사한 것 보기', '조문 복사한 것'],
  ['link', '링크 복사한 것 보기', '링크 복사한 것']
];
const pad = (n) => String(n).padStart(2, '0');
function when(at) {
  const d = new Date(at), t0 = new Date(new Date().toDateString()).getTime();
  if (at >= t0) return `오늘 ${pad(d.getHours())}:${pad(d.getMinutes())}`;
  if (at >= t0 - 86400000) return '어제';
  return `${pad(d.getMonth() + 1)}.${pad(d.getDate())}`;
}
// 지금 보는 화면 이름 (어디서 복사했는지 표시용)
function here() {
  const q = new URLSearchParams(location.search).get('q');
  return q || document.title.replace(/\s*·\s*CLIP.*$/, '');
}
// 링크에 붙일 화면 이름: '통합 검색 · 숙박비', '여비규정 제16조(…)'
function pageName() {
  const base = document.title.replace(/\s*·\s*CLIP.*$/, '');
  const q = new URLSearchParams(location.search).get('q');
  return q && !base.includes(q) ? `${base} · ${q}` : base;
}
const SumIcon = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" aria-hidden="true"><path d="M4 6h16M4 11h16M4 16h10" /></svg>);
const ArtIcon = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M7 3h8l4 4v14H7z" /><path d="M15 3v4h4" /><path d="M10 12h6M10 16h6" /></svg>);
const LinkIcon = () => (<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M10 14a4 4 0 0 0 5.7 0l3-3a4 4 0 0 0-5.7-5.7l-1 1" /><path d="M14 10a4 4 0 0 0-5.7 0l-3 3a4 4 0 0 0 5.7 5.7l1-1" /></svg>);
const COPY_ICON = { sum: SumIcon, art: ArtIcon, link: LinkIcon };

function useTheme() {
  const [dark, setDark] = useState(false);
  useEffect(() => {
    const read = () => {
      const t = document.documentElement.dataset.theme;
      setDark(t ? t === 'dark' : window.matchMedia('(prefers-color-scheme: dark)').matches);
    };
    read();
    const mq = window.matchMedia('(prefers-color-scheme: dark)');
    mq.addEventListener('change', read);
    return () => mq.removeEventListener('change', read);
  }, []);
  const toggle = () => {
    const next = dark ? 'light' : 'dark';
    document.documentElement.dataset.theme = next;
    save(KEYS.theme, next);
    setDark(!dark);
  };
  return [dark, toggle];
}

export default function SideRails({ w = 1000 }) {
  const [show, setShow] = useState(false);
  const [toc, setToc] = useState([]);
  const [cur, setCur] = useState(-1);
  const [arts, setArts] = useState([]);
  const [memo, setMemo] = useState('');
  const [copies, setCopies] = useState({ sum: [], art: [], link: [] });
  const [pop, setPop] = useState('');
  const [again, setAgain] = useState(-1);
  const [linked, setLinked] = useState(false);
  const copyPageLink = () => {
    const url = location.href;
    addCopy(url, 'link', pageName());
    navigator.clipboard?.writeText(url).catch(() => {});
    setLinked(true);
    setTimeout(() => setLinked(false), 1200);
  };
  const [scale, setScale] = useState(1);
  const [dark, toggleDark] = useTheme();

  // 화면 폭이 충분할 때만 보이기
  useEffect(() => {
    const s = load(KEYS.fs, 1);
    setScale(s);
    const check = () => setShow(window.innerWidth / (Number(document.documentElement.style.zoom) || 1) >= w + 2 * (RAIL + GAP) + 20);
    check();
    window.addEventListener('resize', check);
    return () => window.removeEventListener('resize', check);
  }, [w, scale]);

  // 최근 본 조문 · 메모
  useEffect(() => {
    const read = () => {
      setArts(load(KEYS.arts, []));
      setCopies(load(KEYS.copies, { sum: [], art: [], link: [] }));
    };
    read();
    setMemo(load(KEYS.memo, ''));
    window.addEventListener('clip:store', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('clip:store', read);
      window.removeEventListener('storage', read);
    };
  }, []);

  // 사이트에서 글을 선택해 복사하면 복사 모음에 남기기
  useEffect(() => {
    const onCopy = (e) => {
      if (e.target?.closest?.('.c-rail, .c-pop, textarea, input')) return;
      const sel = window.getSelection?.();
      const t = String(sel || '');
      if (!t.trim()) return;
      // 어디서 복사했는지로 종류를 정합니다: 요약 상자 → 요약, 조문 원문 → 조문, 그 밖은 내용으로 판단
      const node = sel.anchorNode?.nodeType === 1 ? sel.anchorNode : sel.anchorNode?.parentElement;
      if (/^https?:\/\/\S+$/.test(t.trim())) return; // 주소 글자는 담지 않음 (링크는 단추로)
      const kind = node?.closest?.('.c-mid, .c-hsm') ? 'sum'
        : node?.closest?.('.arts, .art') ? 'art'
        : undefined;
      addCopy(t, kind, here());
    };
    document.addEventListener('copy', onCopy);
    return () => document.removeEventListener('copy', onCopy);
  }, []);

  // 목차: 본문에서 data-toc 가 붙은 항목을 모읍니다
  useEffect(() => {
    if (!show) return;
    let raf = 0;
    const collect = () => {
      cancelAnimationFrame(raf);
      raf = requestAnimationFrame(() => {
        const els = [...document.querySelectorAll('[data-toc]')];
        setToc((old) => {
          const next = els.map((el) => el.dataset.toc);
          return old.join('\n') === next.join('\n') ? old : next;
        });
      });
    };
    const onScroll = () => {
      const els = [...document.querySelectorAll('[data-toc]')];
      let i = -1;
      els.forEach((el, k) => { if (el.getBoundingClientRect().top < 180) i = k; });
      setCur(els.length ? Math.max(i, 0) : -1);
    };
    collect();
    onScroll();
    const mo = new MutationObserver(collect);
    mo.observe(document.body, { childList: true, subtree: true });
    window.addEventListener('scroll', onScroll, { passive: true });
    return () => {
      mo.disconnect();
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll);
    };
  }, [show]);

  const nextScale = () => {
    const s = SCALES[(SCALES.indexOf(scale) + 1) % SCALES.length];
    document.documentElement.style.zoom = s === 1 ? '' : String(s);
    save(KEYS.fs, s);
    setScale(s);
  };

  // 글자를 키워서 양옆 도구가 숨었을 때: 원래 크기로 되돌리는 작은 단추
  if (!show) {
    return scale > 1 ? <button className="c-fsreset" onClick={() => { setScale(1); document.documentElement.style.zoom = ''; save(KEYS.fs, 1); }}>글자 크기 원래대로</button> : null;
  }

  const jump = (i) => {
    const el = document.querySelectorAll('[data-toc]')[i];
    if (el) el.scrollIntoView({ behavior: 'smooth', block: 'start' });
  };
  const half = `${w / 2 + GAP}px`;

  return (
    <>
      <aside className="c-rail" style={{ right: `calc(50% + ${half})` }} aria-label="바로가기와 목차">
        <div className="c-tool">
          <h5>바로가기</h5>
          <Link href="/" className="c-lk"><HomeIcon /><span>첫 페이지</span></Link>
          <Link href="/route" className="c-lk"><NaviIcon /><span className="c-lw"><small>job</small><b>NAVIGATOR</b></span></Link>
          <Link href="/dict" className="c-lk"><DictIcon /><span className="c-lw"><small>open</small><b>DICTIONARY</b></span></Link>
          <Link href="/ai" className="c-lk"><AiIcon /><span className="c-lw"><small>ask</small><b>A.I.</b></span></Link>
          <button type="button" className="c-lk c-up" onClick={() => window.scrollTo({ top: 0, behavior: 'smooth' })}>
            <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true"><path d="M12 19V5M6 11l6-6 6 6" /></svg><span>위로 가기</span>
          </button>
        </div>
        {toc.length > 0 && (
          <div className="c-tool">
            <h5>목차</h5>
            {toc.map((t, i) => (
              <button key={i} className={`c-toc${i === cur ? ' on' : ''}`} onClick={() => jump(i)} title={t}>{t}</button>
            ))}
          </div>
        )}
      </aside>

      <aside className="c-rail" style={{ left: `calc(50% + ${half})` }} aria-label="업무 도구">
        <div className="c-tool">
          <h5>복사 모음</h5>
          {COPY_KINDS.map(([k, label]) => {
            const Ic = COPY_ICON[k];
            return (
              <button key={k} className={`c-lk c-cp${pop === k ? ' on' : ''}`} onClick={() => { setPop(pop === k ? '' : k); setAgain(-1); }}>
                <Ic /><span>{label}</span>
              </button>
            );
          })}
        </div>
        <div className="c-tool">
          <h5>최근 본 조문</h5>
          {arts.length === 0 && <p className="c-none">조문을 열어 보면 여기에 남아요.</p>}
          {arts.map((a) => (
            <Link key={a.href} href={a.href} className="c-rc">{a.name} <u>{a.no}</u></Link>
          ))}
        </div>
        <div className="c-tool">
          <h5>메모장</h5>
          <textarea
            className="c-memo"
            value={memo}
            placeholder="잠깐 적어 둘 내용 (이 브라우저에 저장)"
            onChange={(e) => { setMemo(e.target.value); save(KEYS.memo, e.target.value); }}
          />
        </div>
        <div className="c-tool">
          <h5>보기 설정</h5>
          <div className="c-ft">
            <button onClick={() => window.print()}>인쇄</button>
            <button onClick={nextScale} className={scale > 1 ? 'on' : ''} title={`글자 크기 ${Math.round(scale * 100)}%`}>Aa{scale > 1 ? ` ${Math.round(scale * 100)}` : ''}</button>
            <button onClick={toggleDark}>{dark ? '라이트' : '다크'}</button>
          </div>
        </div>
      </aside>

      {pop && (
        <div className="c-pop" style={{ left: `calc(50% + ${half} - 300px)` }} role="dialog" aria-label={COPY_KINDS.find((x) => x[0] === pop)[2]}>
          <div className="c-ph">
            <b>{COPY_KINDS.find((x) => x[0] === pop)[2]}</b>
            <button onClick={() => setPop('')} aria-label="닫기">×</button>
          </div>
          {pop === 'link' && (
            <button className="c-lk c-cp c-pagelink" onClick={copyPageLink}>
              <LinkIcon /><span>{linked ? '복사했어요' : '이 페이지 링크 복사'}</span>
            </button>
          )}
          {(copies[pop] || []).length === 0 && (
            <p className="c-none">{pop === 'link' ? '위 단추를 누르면 지금 보는 화면의 주소가 복사되고 여기에 모입니다.' : '아직 없어요. 화면에서 글을 선택해 복사하면 여기에 모입니다.'}</p>
          )}
          {(copies[pop] || []).map((c, i) => (
            <div key={c.at + '-' + i} className="c-pi">
              {pop === 'link'
                ? <><a href={c.text} className="c-pl">{c.from || c.text}</a><p className="c-url">{decodeURI(c.text).replace(/^https?:\/\//, '')}</p></>
                : <p>{c.text.length > 90 ? c.text.slice(0, 90) + '…' : c.text}</p>}
              <div className="c-pm">
                <small>{when(c.at)}{pop !== 'link' && c.from ? ` · ${c.from}` : ''}</small>
                <button onClick={() => navigator.clipboard?.writeText(c.text).then(() => { setAgain(i); setTimeout(() => setAgain(-1), 1200); })}>
                  {again === i ? '복사됨' : '다시 복사'}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}
    </>
  );
}
