import Link from 'next/link';
import TopBar from '@/components/TopBar';
import NaviView from '@/components/NaviView';
import { routes, matchRoute } from '@/content/routes';
import { buildRefs } from '@/lib/refs';

export const metadata = { title: 'job NAVI. 길찾기' };

export default async function RoutePage({ searchParams }) {
  const { q = '' } = await searchParams;
  const query = String(q).trim();
  const route = matchRoute(query);
  const refs = route ? await buildRefs([...route.checks.flatMap((c) => c.refs), ...route.arrive.refs]) : null;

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
        {route && <NaviView route={route} items={refs.items} />}
        {!route && (
          <div className="c-empty">
            <p>{query ? `“${query}”에 맞는 경로가 아직 없습니다.` : '지금 상황을 적어 보세요.'} 등록된 경로:</p>
            <div className="c-chips">
              {routes.map((r) => <Link key={r.id} href={`/route?q=${encodeURIComponent(r.title)}`} className="c-chip law">{r.title}</Link>)}
            </div>
          </div>
        )}
      </section>
    </>
  );
}
