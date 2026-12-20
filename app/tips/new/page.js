import { redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import TipForm from '@/components/TipForm';
import { BulbIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { ownerKey } from '@/lib/blobstore';

export const metadata = { title: '새 팁 쓰기' };
export const dynamic = 'force-dynamic';

export default async function NewTip() {
  const user = await currentUser();
  if (!user) redirect('/login?next=/tips/new');
  return (
    <>
      <TopBar on="tips" />
      <section className="c-wrap tips">
        <h2 className="c-h2"><span className="ic"><BulbIcon /></span>새 팁 쓰기</h2>
        <p className="lead">업무하며 알게 된 요령을 남겨 두세요. 관련 조문을 연결하면 검색 결과에 함께 나옵니다.</p>
        <TipForm fileKey={ownerKey(user.email)} />
      </section>
    </>
  );
}
