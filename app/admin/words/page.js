import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AdminTabs from '@/components/AdminTabs';
import WordBook from '@/components/WordBook';
import { DictIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { can, permsOf } from '@/lib/usersdb';
import { listWords } from '@/lib/saywords';

export const metadata = { title: 'CLIP 일머리 사전' };
export const dynamic = 'force-dynamic';

export default async function AdminWordsPage() {
  const me = await currentUser();
  if (!me) redirect('/login?next=/admin/words');
  if (!(await can(me.email, 'words'))) notFound();
  const perms = await permsOf(me.email);

  let list = [], dbErr = '';
  try { list = await listWords(); } catch (e) { dbErr = String(e?.message || e).slice(0, 200); }

  return (
    <>
      <TopBar on="admin" />
      <section className="c-wrap tips">
        <AdminTabs on="words" perms={perms} />
        <h2 className="c-h2"><span className="ic"><DictIcon /></span>CLIP 일머리 사전</h2>
        <p className="lead">평소 쓰는 말로 물어도 규정을 찾도록 이어 주는 사전이에요. 고치면 1분 안에 검색에 반영됩니다.</p>
        {dbErr ? <div className="c-login-err">사전을 불러오지 못했어요. (원인: {dbErr})</div> : <WordBook first={list} />}
      </section>
    </>
  );
}
