import Link from 'next/link';
import SideRails from '@/components/SideRails';
import UserChip from '@/components/UserChip';
import BackBar from '@/components/BackBar';
import { HistIcon, LawIcon, BulbIcon } from '@/components/Icons';

// 위쪽 메뉴: 통합 / job NAVI. / open DICT. / ask A.I. + 오른쪽 '찾아본 업무' · '법령 원문' · 'my TIP' · 로그인
const TABS = [
  ['search', '/search', '통합'],
  ['navi', '/route', 'job NAVI.'],
  ['dict', '/dict', 'open DICT.'],
  ['ai', '/ai', 'ask A.I.']
];

// 화면마다 본문 폭이 달라서, 위쪽 줄과 양옆 도구를 본문 폭에 맞춥니다
const WIDTH = { search: 1280, navi: 1000, dict: 1000, ai: 1000, history: 1000, tips: 1000, admin: 1000 };

export default function TopBar({ on, q = '', w }) {
  const width = w || WIDTH[on] || 1000;
  const withQ = (href) => (q ? `${href}?q=${encodeURIComponent(q)}` : href);
  return (
    <>
      <div className="top c-top" style={{ maxWidth: width }}>
        <Link href="/" className="logo">CLIP</Link>
        <nav className="c-tabs" aria-label="메뉴">
          {TABS.map(([key, href, label]) => (
            <Link key={key} href={withQ(href)} className={`c-tab t-${key}${on === key ? ' on' : ''}`}>{label}</Link>
          ))}
        </nav>
        <nav className="c-sub" aria-label="내 기록">
          <Link href="/history" className={`c-hist${on === 'history' ? ' on' : ''}`}><HistIcon />찾아본 업무</Link>
          <Link href="/laws" className={`c-hist${on === 'laws' ? ' on' : ''}`}><LawIcon />법령 원문</Link>
          <Link href="/tips" className={`c-hist${on === 'tips' ? ' on' : ''}`}><BulbIcon />my TIP</Link>
          <UserChip />
        </nav>
      </div>
      <div className="c-backwrap" style={{ maxWidth: width }}><BackBar /></div>
      <SideRails w={width} />
    </>
  );
}
