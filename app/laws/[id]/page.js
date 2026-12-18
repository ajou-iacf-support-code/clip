import Link from 'next/link';
import { notFound } from 'next/navigation';
import TopBar from '@/components/TopBar';
import LawView from '@/components/LawView';
import { LAWS, getLaw } from '@/lib/laws';

export function generateStaticParams() {
  return LAWS.map((l) => ({ id: l.id }));
}

export async function generateMetadata({ params }) {
  const { id } = await params;
  const l = getLaw(id);
  return { title: l ? l.name : '법령' };
}

export default async function LawPage({ params }) {
  const { id } = await params;
  const law = getLaw(id);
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
