import Link from 'next/link';
import TopBar from '@/components/TopBar';
import LawCards from '@/components/LawCards';
import { areas } from '@/content/navigator';
import { getLaws } from '@/lib/laws';

export const metadata = { title: '업무영역' };

export default async function Areas() {
  const laws = await getLaws();
  return (
    <>
      <TopBar on="areas" />
      <section className="wrap">
        <h2>어떤 업무인가요?</h2>
        <p className="lead">업무영역을 고르면 해당 업무의 지도가 펼쳐집니다.</p>
        <div className="grid">
          {areas.map((a) => (
            <Link key={a.id} href={`/areas/${a.id}`} className="card">
              <span className="mk">{a.mark}</span>
              <span className="nm">{a.name}</span>
              <span className="ds">{a.desc}</span>
            </Link>
          ))}
        </div>
        <div className="ask">
          <div><b>어느 업무인지 모르겠다면?</b><p>지금 상황과 알고 싶은 것만 말해 주세요. 길을 찾아 드립니다.</p></div>
          <Link href="/route" className="btn">길찾기로 찾기</Link>
        </div>
        <h3 className="sec-title">법령 원문</h3>
        <p className="lead">조문을 바로 열어 볼 수 있습니다.</p>
        <LawCards laws={laws} />
      </section>
    </>
  );
}
