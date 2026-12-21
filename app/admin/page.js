import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AddUserForm from '@/components/AddUserForm';
import RemoveUser from '@/components/RemoveUser';
import AdminTabs from '@/components/AdminTabs';
import { PeopleIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { isAdmin, adminEmails, listUsers } from '@/lib/usersdb';
import { ymd } from '@/lib/tipview';

export const metadata = { title: '사용자 관리' };
export const dynamic = 'force-dynamic';

export default async function AdminPage() {
  const me = await currentUser();
  if (!me) redirect('/login?next=/admin');
  if (!isAdmin(me.email)) notFound();

  let users = [], dbErr = '';
  try { users = await listUsers(); } catch (e) { dbErr = String(e?.message || e).slice(0, 200); }

  return (
    <>
      <TopBar on="admin" />
      <section className="c-wrap tips">
        <AdminTabs on="users" />
        <h2 className="c-h2"><span className="ic"><PeopleIcon /></span>사용자 관리</h2>
        <p className="lead">여기에 등록한 아주대 계정만 CLIP에 로그인할 수 있어요. 목록에서 지우면 바로 로그인이 풀립니다.</p>

        <AddUserForm />

        {dbErr && <div className="c-login-err">목록을 불러오지 못했어요. (원인: {dbErr})</div>}

        <div className="c-ulist">
          <div className="c-uhead"><b>허용된 사용자 {users.length + adminEmails().length}명</b><span>관리자 {adminEmails().length} · 등록 {users.length}</span></div>
          {adminEmails().map((e) => (
            <div key={e} className="c-urow">
              <span className="c-uname">{e === me.email ? me.name : e.split('@')[0]}<em className="c-ubadge">관리자</em></span>
              <span className="c-umail">{e}</span>
              <span className="c-udate">환경 변수로 지정</span>
              <span />
            </div>
          ))}
          {users.map((u) => (
            <div key={u.email} className="c-urow">
              <span className="c-uname">{u.name || <i>(이름 없음)</i>}</span>
              <span className="c-umail">{u.email}</span>
              <span className="c-udate">등록 {ymd(u.addedAt)}{' · '}{u.lastLogin ? `최근 로그인 ${ymd(u.lastLogin)}` : '아직 로그인 안 함'}</span>
              <RemoveUser email={u.email} name={u.name} />
            </div>
          ))}
          {!dbErr && users.length === 0 && <div className="c-hempty">아직 등록한 사람이 없어요. 위에서 이메일을 등록해 보세요.</div>}
        </div>
      </section>
    </>
  );
}
