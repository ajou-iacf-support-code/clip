import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AdminTabs from '@/components/AdminTabs';
import CheckList from '@/components/CheckList';
import { AskIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { can, permsOf } from '@/lib/usersdb';
import { pocketMissed } from '@/lib/asklink';
import { BANK } from '@/lib/pocketbank';

export const metadata = { title: '답 점검' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function AdminCheckPage() {
  const me = await currentUser();
  if (!me) redirect('/login?next=/admin/check');
  if (!(await can(me.email, 'asks'))) notFound();
  const perms = await permsOf(me.email);
  const missed = await pocketMissed().catch(() => []);
  return (
    <>
      <TopBar on="admin" />
      <section className="c-wrap tips">
        <AdminTabs on="check" perms={perms} />
        <h2 className="c-h2"><span className="ic"><AskIcon /></span>답 점검</h2>
        <p className="lead">연구비 포켓북의 A.I.에 질문을 하나씩 실제로 물어, 답에 맞는 값이 있는지, 맞는 조문을 근거로 들었는지, 그 조문이 포켓북에 실린 원문과 같은지 확인해요. '맞음'이 나온 답은 저장해 두고, 이용자가 같은 질문을 하면 그 답을 그대로 보여 줘요. 다른 결과는 저장하지 않아요. 규정이나 A.I.를 바꾼 뒤에 돌려 보세요.</p>
        <CheckList list={[...BANK.map(({ id, g, ty, q, want }) => ({ id, g, ty, q, want: want.join(', ') })), ...missed.map((x) => ({ id: String(x.id), g: '이용자 질문', ty: 'all', q: x.q, want: '' }))]} />
      </section>
    </>
  );
}
