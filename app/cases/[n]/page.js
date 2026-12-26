// 정부연구비 Q&A 사례집의 질문과 답 한 개 (로그인한 사람만)
import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { BulbIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { CASEBOOK, caseOf } from '@/lib/pocketcases';
import { lawIds, flat, POCKET } from '@/lib/pocketlaws';
import { getRefs } from '@/lib/laws';

export const metadata = { title: 'Q&A 사례집', robots: { index: false } };
export const dynamic = 'force-dynamic';

export default async function CasePage({ params }) {
  const { n } = await params;
  if (!/^\d{1,3}$/.test(n)) notFound();
  if (!(await currentUser())) redirect(`/login?next=/cases/${n}`);
  const c = await caseOf(n);
  if (!c) notFound();
  // 답에 적힌 조문 ('std/50')을 CLIP의 조문으로
  const ids = await lawIds().catch(() => new Map());
  const keys = (c.r || []).map((x) => x.split('/')).map(([k, s]) => ids.get(flat(POCKET[k])) && `${ids.get(flat(POCKET[k]))}/${s}`).filter(Boolean);
  const refs = keys.length ? await getRefs(keys).catch(() => ({})) : {};
  const arts = keys.filter((k) => refs[k]);
  return (
    <>
      <TopBar on="search" />
      <section className="c-wrap hist">
        <h2 className="c-h2"><span className="ic"><BulbIcon /></span>정부연구비 Q&amp;A 사례집</h2>
        <p className="lead">2026년 6월에 나온 안내 자료예요. 그 뒤에 바뀐 규정이나 교내 규정이 다르면 규정이 먼저입니다.</p>
        <article className="c-hc">
          <div className="c-hh"><span className="c-htt">Q{c.n}. {c.t.replace(/\?+$/, '?')}</span></div>
          {c.q && <div className="c-tbody">{c.q}</div>}
          <div className="c-hsm" style={{ whiteSpace: 'pre-line' }}><b>답</b>{c.a}</div>
          {arts.length > 0 && (
            <div className="c-hrl"><div>
              <h4>답에 적힌 조문 (지금 시행 중인 내용으로 열려요)</h4>
              {arts.map((k, i) => <Link key={k} href={`/laws/${k}`} className="c-hch"><i>{i + 1}</i>{refs[k].short} {refs[k].no}<small>{refs[k].title}</small></Link>)}
            </div></div>
          )}
        </article>
        <p className="c-foot">출처: {CASEBOOK}, 한국연구재단·전국대학연구·산학협력관리자협회 | 학교 안에서 업무 참고용으로만 쓰고, 옮겨 싣지 마세요.</p>
      </section>
    </>
  );
}
