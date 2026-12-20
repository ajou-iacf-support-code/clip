'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';
import { HomeIcon, NaviIcon, DictIcon, AiIcon } from '@/components/Icons';
import { KEYS, load, save } from '@/lib/clipstore';

// 넓은 PC 화면에서 본문 양옆에 따라다니는 도구
// 왼쪽: 바로가기 · 목차 / 오른쪽: 최근 본 조문 · 메모장 · 보기 설정
const RAIL = 190, GAP = 20;
const SCALES = [1, 1.1, 1.2];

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
    const read = () => setArts(load(KEYS.arts, []));
    read();
    setMemo(load(KEYS.memo, ''));
    window.addEventListener('clip:store', read);
    window.addEventListener('storage', read);
    return () => {
      window.removeEventListener('clip:store', read);
      window.removeEventListener('storage', read);
    };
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
    </>
  );
}
