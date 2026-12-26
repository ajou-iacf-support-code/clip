// 신뢰 자료에서 찾은 부분과 그 앞뒤 (로그인한 사람만)
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { BulbIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { trustedPart } from '@/lib/trusted';

export const metadata = { title: '신뢰 자료', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function TrustedPage({ params, searchParams }) {
  const { tip, f } = await params, { c = '0' } = await searchParams;
  if (!/^\d{1,12}$/.test(tip) || !/^\d$/.test(f)) notFound();
  const i = Number(String(c).match(/^\d{1,5}$/)?.[0] || 0), here = `/files/${tip}/${f}`;
  if (!(await currentUser())) redirect(`/login?next=${encodeURIComponent(`${here}?c=${i}`)}`);
  const d = await trustedPart(tip, f, i);
  if (!d) notFound();
  return (
    <>
      <TopBar on="search" />
      <section className="c-wrap hist">
        <h2 className="c-h2"><span className="ic"><BulbIcon /></span>신뢰 자료</h2>
        <p className="lead">공개 팁에 올라온 자료 가운데 관리자가 믿을 만하다고 표시한 것이에요. 규정과 다르면 규정이 먼저입니다.</p>
        <article className="c-hc">
          <div className="c-hh"><span className="c-htt">{d.doc}</span><span className="c-trust">✓ 신뢰</span></div>
          {d.parts.map((x, k) => (
            <div key={k} className={x.on ? 'c-hsm' : 'c-tpart'}>
              <b>{[x.on ? '찾은 부분' : k === 0 ? '앞부분' : '뒷부분', x.p && `${x.p}쪽`].filter(Boolean).join(' · ')}</b>
              {x.h && <strong>{x.h}<br /></strong>}{x.t}
            </div>
          ))}
          <div className="c-tfoot">
            <span>{d.n > 0 && <Link href={`${here}?c=${d.n - 1}`} className="c-tbtn">← 앞으로</Link>} {d.n < d.total - 1 && <Link href={`${here}?c=${d.n + 1}`} className="c-tbtn">뒤로 →</Link>}</span>
            <span className="c-tbtns"><Link href={`/tips?tab=pub#tip-${tip}`} className="c-tbtn">올린 팁 보기</Link><a href={`/api/tipfile?tip=${tip}&f=${f}`} className="c-tbtn">원본 받기</a></span>
          </div>
        </article>
        <p className="c-foot">글자만 뽑아 보여 주므로 표나 그림은 원본에서 확인하세요. 학교 안에서 업무 참고용으로만 쓰고, 옮겨 싣지 마세요.</p>
      </section>
    </>
  );
}
