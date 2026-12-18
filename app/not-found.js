import Link from 'next/link';
import TopBar from '@/components/TopBar';

export default function NotFound() {
  return (
    <>
      <TopBar />
      <section className="wrap">
        <h2>찾는 페이지가 없습니다</h2>
        <p className="lead">주소가 바뀌었거나 아직 등록되지 않은 법령·조문입니다.</p>
        <Link href="/" className="btn">처음으로</Link>
      </section>
    </>
  );
}
