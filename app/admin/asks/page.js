import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AdminTabs from '@/components/AdminTabs';
import AskList from '@/components/AskList';
import { AskIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { can, permsOf } from '@/lib/usersdb';
import { listLinks, voteStats, pocketUse } from '@/lib/asklink';

export const metadata = { title: '못 찾은 질문' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export default async function AdminAsksPage() {
  const me = await currentUser();
  if (!me) redirect('/login?next=/admin/asks');
  if (!(await can(me.email, 'asks'))) notFound();
  const perms = await permsOf(me.email);

  let list = [], stats = { y: 0, n: 0 }, use = null, dbErr = '';
  try { [list, stats, use] = await Promise.all([listLinks(), voteStats(), pocketUse()]); } catch (e) { dbErr = String(e?.message || e).slice(0, 200); }

  return (
    <>
      <TopBar on="admin" />
      <section className="c-wrap tips">
        <AdminTabs on="asks" perms={perms} />
        <h2 className="c-h2"><span className="ic"><AskIcon /></span>못 찾은 질문</h2>
        <p className="lead">결과가 없거나 &lsquo;아니오&rsquo;를 받은 질문이에요. A.I.가 찾아 둔 답을 확인해 주세요. 직접 확정한 답은 누구나 보는 연구비 포켓북에도 나와요.</p>
        {use && <p className="lead">포켓북에서 A.I.가 답한 횟수: 오늘 <b>{use.today}</b> / {use.limit}회{use.days.length > 0 && ` · 최근 ${use.days.map((d) => `${d.d} ${d.n}회`).join(', ')}`}</p>}
        {dbErr ? <div className="c-login-err">목록을 불러오지 못했어요. (원인: {dbErr})</div> : <AskList list={list} stats={stats} laws={perms.includes('laws')} />}
      </section>
    </>
  );
}
