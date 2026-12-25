import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AdminTabs from '@/components/AdminTabs';
import RuleList from '@/components/RuleList';
import { RetryIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { can, permsOf } from '@/lib/usersdb';
import { ruleStatus, lastCheck } from '@/lib/rulesite';
import { lawStatus, lastLawCheck } from '@/lib/lawsite';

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

export default async function AdminRulesPage({ searchParams }) {
  const law = (await searchParams).t === 'law';
  const me = await currentUser();
  if (!me) redirect(`/login?next=${encodeURIComponent(law ? '/admin/rules?t=law' : '/admin/rules')}`);
  if (!(await can(me.email, 'rules'))) notFound();
  const perms = await permsOf(me.email);

  let rules = [], laws = [], last = { ok: 0, err: '' }, dbErr = '';
  try { [rules, laws, last] = await Promise.all([ruleStatus(), lawStatus(), law ? lastLawCheck() : lastCheck()]); } catch (e) { dbErr = String(e?.message || e).slice(0, 200); }

  const day = { month: 'numeric', day: 'numeric', weekday: 'short' };
  return (
    <>
      <TopBar on="admin" />
      <section className="c-wrap tips">
        <AdminTabs on="rules" perms={perms} />
        <h2 className="c-h2"><span className="ic"><RetryIcon /></span>규정 최신화</h2>
        <p className="lead">교내 규정과 법령을 일주일에 한 번 확인해요. &lsquo;반영&rsquo;을 누른 것만 검색에 적용됩니다.</p>
        <nav className="r-seg" aria-label="교내 규정과 법령">
          {[[false, '/admin/rules', '교내 규정', rules], [true, '/admin/rules?t=law', '법령', laws]].map(([k, href, t, l]) => {
            const n = l.filter((r) => r.st === 'change').length;
            return <Link key={t} href={href} className={law === k ? 'on' : ''} aria-current={law === k ? 'page' : undefined}>{t}{n > 0 && <b>{n}</b>}</Link>;
          })}
        </nav>
        {dbErr ? <div className="c-login-err">목록을 불러오지 못했어요. (원인: {dbErr})</div>
          : <RuleList key={law ? 'law' : 'rule'} mode={law ? 'law' : 'rule'} list={law ? laws : rules} fresh={last.fresh || ''} err={last.err} total={last.total} last={last.ok ? kst(last.ok, { ...day, hour: '2-digit', minute: '2-digit', hourCycle: 'h23' }) : ''} next={`${kst(nextCheck(), day)} 아침`} laws={perms.includes('laws')} />}
      </section>
    </>
  );
}
