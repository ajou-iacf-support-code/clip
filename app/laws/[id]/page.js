import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import LawView from '@/components/LawView';
import { getLaw, getLawIds } from '@/lib/laws';

export async function generateStaticParams() {
  const ids = await getLawIds();
  return ids.map((id) => ({ id }));
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const l = await getLaw(id);
  return { title: l ? l.name : '법령' };
}

export default async function LawPage({ params }) {
  const { id } = await params;
  const law = await getLaw(id);
  if (!law) notFound();
  return (
    <>
      <TopBar on="laws" />
      <section className="wrap">
        <Link href="/laws" className="back">← 법령 목록으로</Link>
        <LawView law={law} />
      </section>
    </>
  );
}