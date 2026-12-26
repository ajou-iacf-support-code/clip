import { redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { LawIcon } from '@/components/Icons';
import LawCards from '@/components/LawCards';
import { getLaws } from '@/lib/laws';
import { currentUser } from '@/auth';

export const metadata = { title: '법령 원문' };
export const dynamic = 'force-dynamic';

export default async function LawsPage() {
  if (!(await currentUser())) redirect('/login?next=/laws');
  const laws = await getLaws();
  return (
    <>
      <TopBar on="laws" />
      <section className="wrap">
        <h2 className="c-h2"><span className="ic"><LawIcon /></span>법령 원문</h2>
        <p className="lead">조문 단위로 읽고, 검색하고, 복사할 수 있습니다.</p>
        <LawCards laws={laws} />
      </section>
    </>
  );
}
