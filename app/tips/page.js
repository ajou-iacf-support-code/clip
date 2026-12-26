import Link from 'next/link';
import { redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import DeleteTip from '@/components/DeleteTip';
import { BulbIcon, LockIcon, PeopleIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { myTips, publicTips } from '@/lib/tipsdb';
import { trustedPaths } from '@/lib/trusted';
import { can } from '@/lib/usersdb';
import TrustButton from '@/components/TrustButton';
import { refInfo, ymd } from '@/lib/tipview';
import { fileKind, fmtSize } from '@/lib/tipfiles';

export const metadata = { title: 'my TIP' };
export const dynamic = 'force-dynamic';
export const maxDuration = 60; // 신뢰로 표시할 때 큰 파일의 글을 읽음

export default async function TipsPage({ searchParams }) {
  const user = await currentUser();
  if (!user) redirect('/login?next=/tips');
  const { tab = 'mine', f = 'all' } = await searchParams;

  let mine = [], pub = [], dbErr = '';
  try {
    [mine, pub] = await Promise.all([myTips(user.email), publicTips()]);
  } catch (e) {
    dbErr = String(e?.message || e).slice(0, 200);
  }
  const pubCount = pub.length;
  const meCount = mine.filter((t) => t.visibility === 'me').length;
  const list = tab === 'pub' ? pub : mine.filter((t) => (f === 'me' ? t.visibility === 'me' : f === 'pub' ? t.visibility === 'pub' : true));
  // 신뢰 표시는 공개 팁의 첨부 파일에만. 켜고 끄는 단추는 맡은 관리자에게만 보임
  const [refs, trusted, mayTrust] = await Promise.all([refInfo(list), trustedPaths(list.filter((t) => t.visibility === 'pub').flatMap((t) => t.files.map((x) => x.p))).catch(() => new Set()), tab === 'pub' ? can(user.email, 'trust').catch(() => false) : false]);
  const link = (o) => '/tips?' + new URLSearchParams({ tab, f, ...o }).toString();

  return (
    <>
      <TopBar on="tips" />
      <section className="c-wrap tips">
        <h2 className="c-h2"><span className="ic"><BulbIcon /></span>my TIP</h2>
        <p className="lead">내가 정리한 업무팁이에요. 공개한 팁은 다른 사람의 통합검색에도 나옵니다.</p>
        <div className="c-ttabs">
          <Link href="/tips" className={tab !== 'pub' ? 'on' : ''}>내 팁 {mine.length}</Link>
          <Link href="/tips?tab=pub" className={tab === 'pub' ? 'on' : ''}>공개 팁 모아보기 {pubCount}</Link>
        </div>
        <div className="c-tbar">
          {tab !== 'pub' ? (
            <div className="c-fl">
              <Link href={link({ f: 'all' })} className={f === 'all' ? 'on' : ''}>전체</Link>
              <Link href={link({ f: 'me' })} className={f === 'me' ? 'on' : ''}>🔒 나만 보기 {meCount}</Link>
              <Link href={link({ f: 'pub' })} className={f === 'pub' ? 'on' : ''}>👥 공개 {mine.length - meCount}</Link>
            </div>
          ) : <p className="c-tsub">다른 사람이 공개한 팁이에요. 내 팁은 내 팁 탭에서 고칠 수 있어요.</p>}
          <Link href="/tips/new" className="c-tnew">+ 새 팁 쓰기</Link>
        </div>

        {dbErr && <div className="c-login-err">팁을 불러오지 못했어요. 잠시 뒤 새로고침해 주세요. (원인: {dbErr})</div>}

        {!dbErr && list.length === 0 && (
          <div className="c-hempty">
            {tab === 'pub' ? '아직 공개된 팁이 없어요.' : <>아직 쓴 팁이 없어요. <Link href="/tips/new">첫 팁 쓰기</Link></>}
          </div>
        )}

        {list.map((t) => {
          const mineTip = t.ownerEmail === user.email;
          return (
            <article key={t.id} id={'tip-' + t.id} className="c-hc" data-toc={t.title}>
              <div className="c-hh">
                <span className="c-htt">{t.title}</span>
                {t.visibility === 'pub'
                  ? <span className="c-tvis pub"><PeopleIcon />공개</span>
                  : <span className="c-tvis me"><LockIcon />나만 보기</span>}
              </div>
              {t.tags.length > 0 && <div className="c-ttg">{t.tags.map((g) => <span key={g}>#{g}</span>)}</div>}
              {t.body && <div className="c-tbody">{t.body}</div>}
              {t.refs.length > 0 && (
                <div className="c-trefs">
                  {t.refs.map((k, i) => (
                    <Link key={k} href={refs[k]?.href || '/laws'} className="c-hch"><i>{i + 1}</i>{refs[k]?.label || k}</Link>
                  ))}
                </div>
              )}
              {t.files.length > 0 && (
                <>
                  <div className="c-ffoot">첨부 자료 {t.files.length}</div>
                  <div className="c-flist">
                    {t.files.map((f, i) => {
                      const k = fileKind(f.n);
                      const href = `/api/tipfile?tip=${t.id}&f=${i}`;
                      return (
                        <div key={f.p} className="c-frow">
                          <span className={'c-fi ' + k.k}>{k.label}</span>
                          <a className="nm" href={href} title={f.n}>{f.n}</a>
                          {mayTrust ? <TrustButton tip={t.id} f={i} on={trusted.has(f.p)} /> : trusted.has(f.p) && <span className="c-trust">✓ 신뢰</span>}
                          <span className="sz">{fmtSize(f.s)}</span>
                          <a className="dl" href={href}>받기</a>
                        </div>
                      );
                    })}
                  </div>
                </>
              )}
              <div className="c-tfoot">
                <span>{tab === 'pub' ? `${t.ownerName} · ` : ''}수정 {ymd(t.updatedAt)}</span>
                {mineTip && (
                  <span className="c-tbtns">
                    <Link href={`/tips/${t.id}/edit`} className="c-tbtn">수정</Link>
                    <DeleteTip id={t.id} />
                  </span>
                )}
              </div>
            </article>
          );
        })}
        <p className="c-foot">✓ 신뢰는 관리자가 믿을 만하다고 표시한 자료로, 검색 요약·길찾기·A.I. 답의 근거로 쓰여요. 공개한 팁은 로그인한 사람의 통합검색과 공개 팁 모아보기에 보이고, 첨부 파일도 로그인한 사람만 받을 수 있어요. 개인정보가 담긴 자료는 공개하지 마세요.</p>
      </section>
    </>
  );
}
