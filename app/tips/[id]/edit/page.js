import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import TipForm from '@/components/TipForm';
import { BulbIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { ownerKey } from '@/lib/blobstore';
import { getTip } from '@/lib/tipsdb';
import { refInfo } from '@/lib/tipview';

export const metadata = { title: '팁 고치기' };
export const dynamic = 'force-dynamic';

export default async function EditTip({ params }) {
  const { id } = await params;
  const user = await currentUser();
  if (!user) redirect(`/login?next=/tips/${id}/edit`);
  const tip = await getTip(id);
  if (!tip || tip.ownerEmail !== user.email) notFound();
  const info = await refInfo([tip]);
  const labels = Object.fromEntries(Object.entries(info).map(([k, v]) => [k, v.label]));
  return (
    <>
      <TopBar on="tips" />
      <section className="c-wrap tips">
        <h2 className="c-h2"><span className="ic"><BulbIcon /></span>팁 고치기</h2>
        <p className="lead">고친 내용은 바로 반영됩니다.</p>
        <TipForm tip={tip} refInfo={labels} fileKey={ownerKey(user.email)} />
      </section>
    </>
  );
}
