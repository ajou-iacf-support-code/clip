import Link from 'next/link';

// 관리자 화면 안의 작은 메뉴 (맡은 일만 보임)
const TABS = [['users', '/admin', '사용자 관리'], ['laws', '/admin/laws', '규정 올리기'], ['rules', '/admin/rules', '규정 최신화'], ['words', '/admin/words', '일머리 사전'], ['asks', '/admin/asks', '못 찾은 질문'], ['check', '/admin/check', '답 점검', 'asks']];
export default function AdminTabs({ on, perms }) {
  return (
    <nav className="c-atabs" aria-label="관리자 메뉴">
      {TABS.filter(([k, , , need]) => perms.includes(need || k)).map(([k, href, t]) => <Link key={k} href={href} className={on === k ? 'on' : ''}>{t}</Link>)}
    </nav>
  );
}
