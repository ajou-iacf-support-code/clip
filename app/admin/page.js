import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AddUserForm from '@/components/AddUserForm';
import JoinList from '@/components/JoinList';
import UserRow from '@/components/UserRow';
import AdminTabs from '@/components/AdminTabs';
import { PeopleIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { isAdmin, permsOf, can, adminEmails, listUsers, adminLog } from '@/lib/usersdb';
import { listJoins } from '@/lib/joins';
import { ymd } from '@/lib/tipview';

export const metadata = { title: '사용자 관리' };
// 한국 시각 '12. 23. 23:51'
const ymdhm = (t) => { const d = new Date(t + 9 * 3600_000).toISOString(); return `${Number(d.slice(5, 7))}. ${Number(d.slice(8, 10))}. ${d.slice(11, 16)}`; };

export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const me = await currentUser();
  if (!me) redirect('/login?next=/admin');
  if (!(await can(me.email, 'users'))) notFound();
  const boss = isAdmin(me.email), perms = await permsOf(me.email);

  let users = [], log = [], joins = [], dbErr = '';
  try { [users, log, joins] = await Promise.all([listUsers(), boss ? adminLog() : [], listJoins()]); } catch (e) { dbErr = String(e?.message || e).slice(0, 200); }

  return (
    <>
      <TopBar on="admin" />
      <section className="c-wrap tips">
        <AdminTabs on="users" perms={perms} />
        <h2 className="c-h2"><span className="ic"><PeopleIcon /></span>사용자 관리</h2>
        <p className="lead">여기에 등록한 아주대 계정만 CLIP에 로그인할 수 있어요. 목록에서 지우면 바로 로그인이 풀립니다.</p>

        <JoinList list={joins.map((x) => ({ ...x, when: ymdhm(x.at) }))} />
        <AddUserForm />

        {dbErr && <div className="c-login-err">목록을 불러오지 못했어요. (원인: {dbErr})</div>}

        <div className="c-ulist">
          <div className="c-uhead"><b>허용된 사용자 {users.length + adminEmails().length}명</b><span>관리자 {adminEmails().length} · 부관리자 {users.filter((u) => u.perms.length).length} · 일반 {users.filter((u) => !u.perms.length).length}</span></div>
          {adminEmails().map((e) => (
            <div key={e} className="c-urow">
              <span className="c-uname">{e === me.email ? me.name : e.split('@')[0]}<em className="c-ubadge">관리자</em></span>
              <span className="c-umail">{e}</span>
              <span className="c-udate">환경 변수로 지정</span>
              <span />
            </div>
          ))}
          {users.map((u) => (
            <UserRow key={u.email + u.perms.join()} boss={boss} user={{ email: u.email, name: u.name, perms: u.perms }}
              when={`등록 ${ymd(u.addedAt)} · ${u.lastLogin ? `최근 로그인 ${ymd(u.lastLogin)}` : '아직 로그인 안 함'}`} />
          ))}
          {!dbErr && users.length === 0 && <div className="c-hempty">아직 등록한 사람이 없어요. 위에서 이메일을 등록해 보세요.</div>}
        </div>

        {boss && (
          <details className="c-ulist c-alog" open>
            <summary><b>최근 관리 기록</b><span>관리자와 부관리자가 바꾼 일 30개까지 (관리자만 보임)</span></summary>
            {log.map((g) => (
              <div key={g.id} className="c-lgrow"><time>{ymdhm(g.at)}</time><b>{isAdmin(g.email) ? '관리자' : g.name || g.email.split('@')[0]}</b><span>{g.what}</span></div>
            ))}
            {!log.length && <div className="c-hempty">아직 기록이 없어요.</div>}
          </details>
        )}
      </section>
    </>
  );
}
