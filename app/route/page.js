import { after } from 'next/server';
import Link from 'next/link';
import TopBar from '@/components/TopBar';
import NaviForm from '@/components/NaviForm';
import NaviOptions from '@/components/NaviOptions';
import { matchLaws } from '@/lib/navimatch';
import { indexFiles } from '@/lib/filetext';
import { buildRefs } from '@/lib/refs';
import { savedRoute, routeKeys } from '@/lib/navi';
import { findLink } from '@/lib/asklink';
import { aiEnabled } from '@/lib/aikey';
import { can } from '@/lib/usersdb';
import { currentUser } from '@/auth';

export const metadata = { title: 'job NAVI. 길찾기' };

export const maxDuration = 60;

// 처음 화면에 보여 줄 상황 (누르면 규정에서 바로 경로를 만듦). 정해 둔 절차가 아니라 적는 방법의 예
const EXAMPLES = [['연구비', '과제가 끝났는데 논문 게재료를 내야 한다'], ['출장', '출장지에서 식사를 제공받았다'], ['장비', '3천만원 넘는 장비를 사야 한다'], ['수업일수', '학칙의 수업일수를 확인해야 한다'], ['학사', '휴학하려고 한다']];

// 질문에 맞춰 규정·사례집·신뢰 자료에서 자동으로 만든 경로들
async function lawPaths(q, files) {
  try {
    const { link } = await findLink(q).catch(() => ({ link: null }));
    // 통합검색처럼, 비슷한 질문에 이어 둔 조문이 있으면 그 조문부터
    let r = await matchLaws(q, { files, pins: link?.arts });
    if (!r.paths.length && link?.say[0]) r = await matchLaws(link.say[0], { files });
    const by = Object.fromEntries((r.items || []).map((i) => [i.key, i]));
    return { paths: r.paths.map((p) => ({ ...p, items: [...new Set(routeKeys(p.route))].map((k) => by[k]).filter(Boolean) })), n: r.n };
  } catch (e) { console.error('경로 찾기 실패', e?.message); return { paths: [], n: { law: 0, tip: 0, file: 0 } }; }
}

async function aiSaved(q) {
  const one = async (alt) => {
    const r = await savedRoute(q, alt);
    return r ? { route: { ...r, notes: undefined }, items: (await buildRefs(routeKeys(r), [], r.notes)).items } : null;
  };
  try { const [ai, ai2] = await Promise.all([one(false), one(true)]); return { ai, ai2 }; } catch { return { ai: null, ai2: null }; }
}

export default async function RoutePage({ searchParams }) {
  const { q = '' } = await searchParams;
  const query = String(q).trim().slice(0, 200);
  const user = query ? await currentUser().catch(() => null) : null;
  // 규정(항·호까지)·공개 팁·첨부 파일에서 찾기. 첨부 파일은 로그인한 사람에게만
  const [found, saved] = query ? await Promise.all([lawPaths(query, Boolean(user)), aiSaved(query)]) : [null, null];
  if (user) after(() => indexFiles(3));   // 아직 글자를 뽑지 않은 공개 첨부 파일을 조금씩 읽어 둠

  return (
    <>
      <TopBar on="navi" q={query} />
      <section className="c-wrap navi">
        <h2 className="c-h1">길찾기</h2>
        <p className="lead">상황을 출발지에 적으면, 점검할 순서를 거쳐 해결방안(도착)까지 안내합니다.</p>
        <NaviForm q={query} />
        {query && <NaviOptions key={query} q={query} paths={found.paths} n={found.n} saved={saved}
          loggedIn={Boolean(user)} enabled={aiEnabled()} admin={Boolean(user && (await can(user.email, 'ai')))} />}
        {!query && (
          <div className="c-nst">
            <h3>이런 상황을 적어 보세요</h3>
            <ul>{EXAMPLES.map(([k, t]) => <li key={t}><Link href={`/route?q=${encodeURIComponent(t)}`}><small>{k}</small>{t}<i aria-hidden="true">→</i></Link></li>)}</ul>
            <p>누르면 올라온 규정에서 점검할 순서를 찾아 드려요.</p>
          </div>
        )}
      </section>
    </>
  );
}
