import { after } from 'next/server';
import Link from 'next/link';
import TopBar from '@/components/TopBar';
import NaviForm from '@/components/NaviForm';
import NaviOptions from '@/components/NaviOptions';
import { routes, matchRoute } from '@/content/routes';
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

// 정리해 둔 경로가 있으면 맨 앞에, 그다음 자동으로 만든 경로들
async function lawPaths(q, files) {
  const none = { paths: [], n: { law: 0, tip: 0, file: 0 } };
  const [auto, fixed] = await Promise.all([
    matchLaws(q, { files }).then(async (r) => {
      if (r.paths.length) return r;
      // 맞는 규정이 없으면, 못 찾은 질문에서 찾아 둔 말로 한 번 더
      const { link } = await findLink(q).catch(() => ({ link: null }));
      return link?.say[0] ? matchLaws(link.say[0], { files }) : r;
    }).catch((e) => { console.error('경로 찾기 실패', e?.message); return none; }),
    (async () => { const r = matchRoute(q); return r ? { route: r, items: (await buildRefs(routeKeys(r))).items } : null; })().catch(() => null)
  ]);
  const by = Object.fromEntries((auto.items || []).map((i) => [i.key, i]));
  const paths = auto.paths.map((p) => ({ ...p, items: [...new Set(routeKeys(p.route))].map((k) => by[k]).filter(Boolean) }));
  if (!fixed) return { paths, n: auto.n };
  // 정리해 둔 경로가 앞에 오면, 자동 경로는 대안으로
  const rest = paths.map((p) => (p.id === 'law' ? { ...p, id: 'law1', name: '검색어에 맞춘 경로' } : p));
  const n = auto.paths.length ? auto.n : { law: fixed.items.filter((i) => i.group !== 'tip').length, tip: fixed.items.filter((i) => i.group === 'tip').length, file: 0 };
  return { paths: [{ id: 'law', name: '법령·규정 경로', desc: '미리 정리해 둔 순서로', ...fixed }, ...rest], n };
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
