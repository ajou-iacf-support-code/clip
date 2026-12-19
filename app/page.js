import Link from 'next/link';

export default function Home() {
  return (
    <section className="home">
      <picture>
        <source media="(prefers-color-scheme: dark)" srcSet="/ajou-logo-white.png" />
        <img className="uni-logo" src="/ajou-logo.png" alt="아주대학교" />
      </picture>
      <div className="inner">
        <h1 className="title"><span>C</span><span>L</span><span>I</span><span className="ltr-p">P<svg className="clip clip-back" viewBox="-6 6 72 138" aria-hidden="true"><path d="M30 98 L30 38 A12 12 0 0 1 54 38 L54 104 A24 24 0 0 1 6 104 L6 24 A18 18 0 0 1 42 24 L42 90" fill="none" stroke="#D81B60" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg><svg className="clip clip-front" viewBox="-6 6 72 138" aria-hidden="true"><path d="M6 24 V104 A24 24 0 0 0 30 128" fill="none" stroke="#D81B60" strokeWidth="7" strokeLinecap="round" strokeLinejoin="round" /></svg></span></h1>
        <p className="slogan">어려운 업무도, 길은 있습니다</p>
        <form className="search" action="/search" role="search">
          <input name="q" aria-label="규정 검색" placeholder="규정·업무 검색 (예: 숙박비)" />
          <button type="submit" aria-label="검색">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          </button>
        </form>
        <nav className="menu" aria-label="주요 메뉴">
          <Link href="/route" className="mbox c-navi">
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <circle cx="16" cy="16" r="13" fill="none" stroke="currentColor" strokeWidth="2.4" />
              <path d="M16 5.5 L20 16 L16 14 L12 16 Z" fill="currentColor" />
              <path d="M16 26.5 L12 16 L16 18 L20 16 Z" fill="none" stroke="currentColor" strokeWidth="1.6" strokeLinejoin="round" />
              <circle cx="16" cy="16" r="1.6" fill="#fff" />
            </svg>
            <span className="tx"><span className="lo">job</span><b>NAVI.</b></span>
          </Link>
          <Link href="/laws" className="mbox c-dict">
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <rect x="6" y="3.5" width="20" height="25" rx="2.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
              <path d="M11 3.5 V28.5" fill="none" stroke="currentColor" strokeWidth="2.2" />
              <path d="M15 10 H22 M15 14.5 H22" fill="none" stroke="currentColor" strokeWidth="1.9" strokeLinecap="round" />
              <path d="M19 28.5 V21 L21.5 23 L24 21 V28.5" fill="currentColor" />
            </svg>
            <span className="tx"><span className="lo">open</span><b>DICT.</b></span>
          </Link>
          <span className="mbox c-ai off" title="준비 중입니다" aria-disabled="true">
            <svg viewBox="0 0 32 32" aria-hidden="true">
              <path d="M16 3 V7" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <circle cx="16" cy="3" r="2" fill="currentColor" />
              <rect x="4" y="7" width="24" height="18" rx="7" fill="none" stroke="currentColor" strokeWidth="2.4" />
              <circle cx="12" cy="15" r="2.4" fill="currentColor" /><circle cx="20" cy="15" r="2.4" fill="currentColor" />
              <path d="M12 20 Q16 23 20 20" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" />
              <path d="M27 1 L28.2 4 L31 5 L28.2 6 L27 9 L25.8 6 L23 5 L25.8 4 Z" fill="currentColor" />
            </svg>
            <span className="tx"><span className="lo">ask</span><b>A.I.</b></span>
          </span>
        </nav>
      </div>
      <div className="credit"><b>C</b>OMPASS FOR <b>L</b>AWS, <b>I</b>NSTITUTIONAL RULES &amp; <b>P</b>RACTICE<div>powered by KM</div></div>
    </section>
  );
}
