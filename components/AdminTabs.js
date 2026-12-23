import Link from 'next/link';

// 관리자 화면 안의 작은 메뉴
export default function AdminTabs({ on }) {
  return (
    <nav className="c-atabs" aria-label="관리자 메뉴">
      <Link href="/admin" className={on === 'users' ? 'on' : ''}>사용자 관리</Link>
      <Link href="/admin/laws" className={on === 'laws' ? 'on' : ''}>규정 올리기</Link>
      <Link href="/admin/words" className={on === 'words' ? 'on' : ''}>일머리 사전</Link>
    </nav>
  );
}
