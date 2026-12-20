import TopBar from '@/components/TopBar';
import ResultView from '@/components/ResultView';
import { searchLaws } from '@/lib/laws';
import { buildRefs } from '@/lib/refs';
import { logSearch } from '@/lib/searchlog';
import { findTips } from '@/content/tips';
import { matchRoute } from '@/content/routes';
import { terms } from '@/content/terms';

export const metadata = { title: '통합 검색' };

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

export default async function SearchPage({ searchParams }) {
  const { q = '' } = await searchParams;
  const query = String(q).trim();

  if (!query) {
    return (
      <>
        <TopBar on="search" />
        <section className="wrap" style={{ maxWidth: 900 }}>
          <h2>통합 검색</h2>
          <form className="sbar" action="/search">
            <input name="q" aria-label="검색어" placeholder="규정·업무 검색 (예: 숙박비)" />
            <button>찾기</button>
          </form>
          <div className="empty">무엇을 찾아야 할지 모를 때 여기서 시작하세요. 예: 숙박비, 비공개, 재심의</div>
        </section>
      </>
    );
  }

  await logSearch(query);
  const hits = (await searchLaws(query, 5));
  const tipList = findTips(query, 4);
  const keys = [...hits.map((h) => `${h.law}/${h.slug}`), ...tipList.map((t) => `tip:${t.id}`)];
  const { items, byKey } = await buildRefs(keys);

  // 요약: 지금은 찾은 조문과 팁을 발췌해 문장으로 보여 줍니다 (AI 요약은 나중에)
  const sentences = [
    ...hits.slice(0, 3).map((h) => ({ text: `${byKey[`${h.law}/${h.slug}`]?.title}(${h.title}): ${h.snippet}`, refs: [`${h.law}/${h.slug}`] })),
    ...tipList.slice(0, 2).map((t) => ({ text: t.body, refs: [`tip:${t.id}`] }))
  ];

  const route = matchRoute(query);
  const t = norm(query);
  const relTerms = terms.filter((x) => norm(x.term).includes(t) || t.includes(norm(x.term))).map((x) => x.term);

  return (
    <>
      <TopBar on="search" q={query} />
      <section className="c-wrap wide">
        <form className="sbar c-sbar" action="/search">
          <input name="q" defaultValue={query} aria-label="검색어" placeholder="규정·업무 검색" />
          <button>찾기</button>
        </form>
        <ResultView
          q={query}
          laws={items.filter((i) => i.group !== 'tip')}
          tips={items.filter((i) => i.group === 'tip')}
          sentences={sentences}
          narrow={{ route: route && { title: route.title, steps: route.checks.length }, terms: relTerms }}
        />
        <p className="c-foot">출처: 법제처 국가법령정보 · 아주대학교 규정집 · 업무팁(예시) | 최신본은 원문 확인</p>
      </section>
    </>
  );
}
