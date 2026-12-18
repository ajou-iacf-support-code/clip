import Link from 'next/link';
import TopBar from '@/components/TopBar';
import RouteFinder from '@/components/RouteFinder';
import { sampleRoute } from '@/content/navigator';

export const metadata = { title: '길찾기' };

export default function RoutePage() {
  return (
    <>
      <TopBar on="route" />
      <section className="wrap" style={{ maxWidth: 900 }}>
        <Link href="/areas" className="back">← 업무영역으로</Link>
        <h2>길찾기</h2>
        <p className="lead">업무영역을 모를 때, 지금 상황에서 필요한 규정까지의 경로를 찾습니다.</p>
        <RouteFinder route={sampleRoute} />
      </section>
    </>
  );
}
