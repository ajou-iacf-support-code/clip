import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import LawView from '@/components/LawView';
import { LAWS, getLaw } from '@/lib/laws';

// 조문마다 고유 주소: /laws/info/9  (제9조), /laws/info/11-2 (제11조의2)
export function generateStaticParams() {
  return LAWS.flatMap((l) => l.articles.map((a) => ({ id: l.id, art: a.slug })));
}

export async function generateMetadata({ params }) {
  const { id, art } = await params;
  const l = getLaw(id);
  const a = l?.articles.find((x) => x.slug === art);
  return {
    title: a ? `${l.short} ${a.no}(${a.title})` : '조문',
    description: a ? a.text.join(' ').slice(0, 150) : undefined
  };
}

export default async function ArticlePage({ params, searchParams }) {
  const { id, art } = await params;
  const { q = '' } = await searchParams;
  const law = getLaw(id);
  if (!law || !law.articles.some((a) => a.slug === art)) notFound();
  return (
    <>
      <TopBar on="laws" />
      <section className="wrap">
        <div className="crumb"><Link href="/laws">법령 원문</Link>›<Link href={`/laws/${id}`}>{law.name}</Link></div>
        <LawView law={law} slug={art} q={String(q)} />
      </section>
    </>
  );
}
