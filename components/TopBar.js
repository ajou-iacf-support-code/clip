import Link from 'next/link';

export default function TopBar({ on }) {
  const item = (href, label, key) => (
    <Link href={href} className={on === key ? 'on' : ''}>{label}</Link>
  );
  return (
    <div className="top">
      <Link href="/" className="logo">CLIP</Link>
      <span className="tag">Job Navigator</span>
      <nav className="nav">
        {item('/areas', '업무영역', 'areas')}
        {item('/route', '길찾기', 'route')}
        {item('/laws', '법령 원문', 'laws')}
        {item('/search', '검색', 'search')}
      </nav>
    </div>
  );
}
