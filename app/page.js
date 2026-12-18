import Link from 'next/link';

export default function Home() {
  return (
    <section className="home">
      <div className="inner">
        <div className="mascot">
          <svg viewBox="0 0 200 220" role="img" aria-label="CLIP 캐릭터: 클립이 꽂힌 웃는 메모지">
            <ellipse cx="100" cy="206" rx="52" ry="8" fill="#141B4D" opacity="0.10" />
            <rect x="32" y="52" width="136" height="138" rx="38" fill="#FFFFFF" stroke="#2E3A8C" strokeWidth="7" />
            <path d="M78 74 V32 a17 17 0 0 1 34 0 V84 a10 10 0 0 1 -20 0 V44" fill="none" stroke="#D81B60" strokeWidth="8" strokeLinecap="round" strokeLinejoin="round" />
            <circle cx="76" cy="120" r="9" fill="#141B4D" /><circle cx="124" cy="120" r="9" fill="#141B4D" />
            <circle cx="79" cy="117" r="3" fill="#FFFFFF" /><circle cx="127" cy="117" r="3" fill="#FFFFFF" />
            <ellipse cx="58" cy="141" rx="9" ry="6" fill="#FFB3C7" /><ellipse cx="142" cy="141" rx="9" ry="6" fill="#FFB3C7" />
            <path d="M88 140 Q100 156 112 140" fill="none" stroke="#141B4D" strokeWidth="5" strokeLinecap="round" />
          </svg>
        </div>
        <h1 className="title"><span>C</span><span>L</span><span>I</span><span>P</span></h1>
        <p className="slogan">어려운 업무도, 길은 있습니다</p>
        <form className="search" action="/search" role="search">
          <input name="q" aria-label="규정 검색" placeholder="궁금한 업무나 규정을 입력하세요 (예: 비공개, 숙박비)" />
          <button type="submit" aria-label="검색">
            <svg width="22" height="22" viewBox="0 0 24 24" fill="none" stroke="#fff" strokeWidth="2.4" strokeLinecap="round" aria-hidden="true"><circle cx="11" cy="11" r="7" /><path d="M20 20l-4-4" /></svg>
          </button>
        </form>
        <Link href="/areas" className="btn-nav">Job Navigator</Link>
      </div>
      <div className="credit"><b>C</b>OMPASS FOR <b>L</b>AWS, <b>I</b>NSTITUTIONAL RULES &amp; <b>P</b>RACTICE<div>powered by KM</div></div>
    </section>
  );
}
