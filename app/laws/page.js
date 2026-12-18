import TopBar from '@/components/TopBar';
import LawCards from '@/components/LawCards';

export const metadata = { title: '법령 원문' };

export default function LawsPage() {
  return (
    <>
      <TopBar on="laws" />
      <section className="wrap">
        <h2>법령 원문</h2>
        <p className="lead">조문 단위로 읽고, 검색하고, 복사할 수 있습니다.</p>
        <LawCards />
      </section>
    </>
  );
}
