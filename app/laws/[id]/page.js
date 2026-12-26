import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import LawView from '@/components/LawView';
import { getLaw } from '@/lib/laws';
import { currentUser } from '@/auth';

// 원문은 로그인한 사람만 보므로 미리 만들어 두지 않음
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  if (!(await currentUser())) return { title: '법령 원문' };
  const { id } = await params;
  const l = await getLaw(id);
  return { title: l ? l.name : '법령' };
}

export default async function LawPage({ params }) {
  const { id } = await params;
  if (!(await currentUser())) redirect(`/login?next=${encodeURIComponent(`/laws/${id}`)}`);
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