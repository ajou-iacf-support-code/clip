import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import AdminTabs from '@/components/AdminTabs';
import LawUploader from '@/components/LawUploader';
import DeleteLaw from '@/components/DeleteLaw';
import { LawIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { can, permsOf } from '@/lib/usersdb';
import { ownerKey } from '@/lib/blobstore';
import { listUploaded } from '@/lib/lawsdb';
import { ymd } from '@/lib/tipview';
import { fmtSize } from '@/lib/tipfiles';

export const metadata = { title: '규정 올리기' };
export const dynamic = 'force-dynamic';

export default async function AdminLawsPage() {
  const me = await currentUser();
  if (!me) redirect('/login?next=/admin/laws');
  if (!(await can(me.email, 'laws'))) notFound();
  const perms = await permsOf(me.email);

  let list = [], dbErr = '';
  try { list = await listUploaded(); } catch (e) { dbErr = String(e?.message || e).slice(0, 200); }

  return (
    <>
      <TopBar on="admin" />
      <section className="c-wrap tips">
        <AdminTabs on="laws" perms={perms} />
        <h2 className="c-h2"><span className="ic"><LawIcon /></span>규정 올리기</h2>
        <p className="lead">한글(.hwpx) 또는 PDF 파일을 올리면 조문을 나눠서 미리 보여 드려요. 확인한 뒤 저장하세요.</p>

        <LawUploader fileKey={ownerKey(me.email)} />

        {dbErr && <div className="c-login-err">목록을 불러오지 못했어요. (원인: {dbErr})</div>}
        {list.length > 0 && (
          <div className="c-ulist" style={{ marginTop: 26 }}>
            <div className="c-uhead"><b>이 화면에서 올린 규정 {list.length}개</b><span>같은 이름으로 다시 올리면 바뀝니다</span></div>
            {list.map((l) => (
              <div key={l.id} className="c-urow c-lrow">
                <span className="c-uname">{l.name}<em className="c-ubadge">{l.kind}</em></span>
                <span className="c-umail">시행 {l.enforced || '-'} · 조문 {l.count}개</span>
                <span className="c-udate">{ymd(l.updatedAt)} 올림{l.file ? ` · ${l.file.n} (${fmtSize(l.file.s)})` : ''}</span>
                <DeleteLaw id={l.id} name={l.name} />
              </div>
            ))}
          </div>
        )}
      </section>
    </>
  );
}
