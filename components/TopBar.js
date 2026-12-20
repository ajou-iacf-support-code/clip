import Link from 'next/link';

// 위쪽 메뉴: 통합 / job NAVI. / open DICT. / ask A.I.
const TABS = [
  ['search', '/search', '통합'],
  ['navi', '/route', 'job NAVI.'],
  ['dict', '/dict', 'open DICT.'],
  ['ai', '/ai', 'ask A.I.']
];

export default function TopBar({ on, q = '' }) {
  const withQ = (href) => (q ? `${href}?q=${encodeURIComponent(q)}` : href);
  return (
    <div className="top c-top">
      <Link href="/" className="logo">CLIP</Link>
      <nav className="c-tabs" aria-label="메뉴">
        {TABS.map(([key, href, label]) => (
          <Link key={key} href={withQ(href)} className={`c-tab t-${key}${on === key ? ' on' : ''}`}>{label}</Link>
        ))}
      </nav>
      <nav className="nav c-sub">
        <Link href="/areas" className={on === 'areas' ? 'on' : ''}>업무영역</Link>
        <Link href="/laws" className={on === 'laws' ? 'on' : ''}>법령 원문</Link>
      </nav>
    </div>
  );
}
