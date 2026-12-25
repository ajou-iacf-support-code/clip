import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AdminTabs from '@/components/AdminTabs';
import RuleList from '@/components/RuleList';
import { RetryIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { can, permsOf } from '@/lib/usersdb';
import { ruleStatus, lastCheck } from '@/lib/rulesite';

export const metadata = { title: '규정 최신화' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60;

const kst = (t, o) => new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', ...o }).format(t);
// 다음 월요일 아침 7시 10분(한국)
function nextCheck() {
  const d = new Date(); d.setUTCHours(22, 10, 0, 0);
  while (d.getUTCDay() !== 0 || d < Date.now()) d.setUTCDate(d.getUTCDate() + 1);
  return d;
}

export default async function AdminRulesPage() {
  const me = await currentUser();
  if (!me) redirect('/login?next=/admin/rules');
  if (!(await can(me.email, 'rules'))) notFound();
  const perms = await permsOf(me.email);

  let list = [], last = { ok: 0, err: '' }, dbErr = '';
  try { [list, last] = await Promise.all([ruleStatus(), lastCheck()]); } catch (e) { dbErr = String(e?.message || e).slice(0, 200); }

  const day = { month: 'numeric', day: 'numeric', weekday: 'short' };
  return (
    <>
      <TopBar on="admin" />
      <section className="c-wrap tips">
        <AdminTabs on="rules" perms={perms} />
        <h2 className="c-h2"><span className="ic"><RetryIcon /></span>규정 최신화</h2>
        <p className="lead">아주대 규정 사이트를 일주일에 한 번 확인해요. &lsquo;반영&rsquo;을 누른 규정만 검색에 적용됩니다.</p>
        {dbErr ? <div className="c-login-err">목록을 불러오지 못했어요. (원인: {dbErr})</div>
          : <RuleList list={list} err={last.err} total={last.total} last={last.ok ? kst(last.ok, { ...day, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : ''} next={`${kst(nextCheck(), day)} 아침`} laws={perms.includes('laws')} />}
      </section>
    </>
  );
}
