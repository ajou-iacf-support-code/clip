import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import Tree from '@/components/Tree';
import { areas, trees } from '@/content/navigator';
import { getLaw, artLabel } from '@/lib/laws';

export function generateStaticParams() {
  return areas.map((a) => ({ id: a.id }));
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const a = areas.find((x) => x.id === id);
  return { title: a ? `${a.name} 지도` : '업무영역' };
}

export default async function AreaTree({ params }) {
  const { id } = await params;
  const area = areas.find((x) => x.id === id);
  if (!area) notFound();

  const branches = await Promise.all((trees[id] || []).map(async (b) => ({
    t: b.t,
    l: await Promise.all(b.l.map(async (l) => {
      if (!l.law) return { name: l.name, ref: l.ref };
      const law = await getLaw(l.law);
      return { name: l.name, ref: artLabel(law, l.art) || l.ref, href: `/laws/${l.law}/${l.art}` };
    })),
  })));

  return (
    <>
      <TopBar on="areas" />
      <section className="wrap">
        <Link href="/areas" className="back">← 업무영역으로</Link>
        <h2>{area.name} 지도</h2>
        <p className="lead">가지를 눌러 펼치고, 규정을 눌러 조문으로 이동합니다.</p>
        <Tree name={area.name} branches={branches} />
        <p className="note">진한 색 조문 표시가 붙은 항목은 누르면 법령 원문으로 이동합니다. 나머지 규정명과 조문 번호는 화면 예시입니다.</p>
      </section>
    </>
  );
}