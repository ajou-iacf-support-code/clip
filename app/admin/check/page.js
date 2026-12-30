import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AdminTabs from '@/components/AdminTabs';
import CheckList from '@/components/CheckList';
import { AskIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { can, permsOf } from '@/lib/usersdb';
import { pocketMissed, checkLeft } from '@/lib/asklink';
import { BANK } from '@/lib/pocketbank';
import { RULE, asksWho } from '@/lib/pocketfind';
import { savedGrades } from '@/lib/pocketgrade';

export const metadata = { title: '답 점검' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function AdminCheckPage() {
  const me = await currentUser();
  if (!me) redirect('/login?next=/admin/check');
  if (!(await can(me.email, 'asks'))) notFound();
  const perms = await permsOf(me.email);
  // 담당자를 묻는 질문은 포켓북의 '담당자 안내'가 답하므로 뺌
  const [missed, left, saved] = await Promise.all([pocketMissed().then((l) => l.filter((x) => !asksWho(x.q))).catch(() => []), checkLeft().catch(() => null), savedGrades().catch((e) => { console.error('저장한 답 읽기 실패', e?.message); return {}; })]);
  return (
    <>
      <TopBar on="admin" />
      <section className="c-wrap tips">
        <AdminTabs on="check" perms={perms} />
        <h2 className="c-h2"><span className="ic"><AskIcon /></span>답 점검</h2>
        <p className="lead">연구비 포켓북의 A.I.에 질문을 하나씩 실제로 물어, 답에 맞는 값이 있는지, 맞는 조문을 근거로 들었는지, 그 조문이 포켓북에 실린 원문과 같은지 확인해요. '맞음'이 나온 답은 저장해 두고, 이용자가 같은 질문을 하면 그 답을 그대로 보여 줘요. 다른 결과는 저장하지 않아요. 한 번 맞은 답은 근거 조문이나 기준이 바뀌었을 때만 다시 물으면 되니, '새로 물어야 할 질문만 점검'을 눌러 주세요.</p>
        <CheckList ver={RULE} quota={left} list={[...BANK.map(({ id, g, ty, q, want, base }) => ({ id, g, ty, q, want: want.join(', '), base, saved: saved[id] || null })), ...missed.map((x) => ({ id: String(x.id), g: '이용자 질문', ty: 'all', q: x.q, want: '' }))]} />
      </section>
    </>
  );
}
