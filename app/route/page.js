import Link from 'next/link';
import TopBar from '@/components/TopBar';
import NaviOptions from '@/components/NaviOptions';
import { routes, matchRoute } from '@/content/routes';
import { buildRefs } from '@/lib/refs';
import { savedRoute, routeKeys } from '@/lib/navi';
import { aiEnabled } from '@/lib/aikey';
import { isAdmin } from '@/lib/usersdb';
import { currentUser } from '@/auth';

export const metadata = { title: 'job NAVI. 길찾기' };

export default async function RoutePage({ searchParams }) {
  const { q = '' } = await searchParams;
  const query = String(q).trim().slice(0, 200);
  const route = matchRoute(query);
  const withRefs = async (r) => (r ? { route: r, items: (await buildRefs(routeKeys(r))).items } : null);
  const [law, ai, user] = query
    ? await Promise.all([withRefs(route), savedRoute(query).then(withRefs).catch(() => null), currentUser().catch(() => null)])
    : [null, null, null];

  return (
    <>
      <TopBar on="navi" q={query} />
      <section className="c-wrap navi">
        <h2 className="c-h1">길찾기</h2>
        <p className="lead">상황을 출발지에 적으면, 점검할 순서를 거쳐 해결방안(도착)까지 안내합니다.</p>
        <form className="c-q" action="/route">
          <label htmlFor="navi-q">출발</label>
          <input id="navi-q" name="q" defaultValue={query} placeholder="예: 출장 다녀와서 숙박비를 정산해야 한다" />
          <button>경로 찾기</button>
        </form>
        {query && <NaviOptions key={query} q={query} law={law} ai={ai} loggedIn={Boolean(user)} enabled={aiEnabled()} admin={Boolean(user && isAdmin(user.email))} />}
        {!query && (
          <div className="c-empty">
            <p>지금 상황을 적어 보세요. 정리해 둔 경로:</p>
            <div className="c-chips">
              {routes.map((r) => <Link key={r.id} href={`/route?q=${encodeURIComponent(r.title)}`} className="c-chip law">{r.title}</Link>)}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
