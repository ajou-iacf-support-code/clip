import { aiEnabled } from '@/lib/aikey';
import { after } from 'next/server';
import TopBar from '@/components/TopBar';
import SearchInput from '@/components/SearchInput';
import ResultView from '@/components/ResultView';
import SaveHistory from '@/components/SaveHistory';
import AiAnswer from '@/components/AiAnswer';
import BackMark from '@/components/BackMark';
import { looksLikeQuestion } from '@/lib/aiq';
import { findArticles } from '@/lib/aisearch';
import { searchLaws } from '@/lib/laws';
import { buildRefs } from '@/lib/refs';
import { logSearch } from '@/lib/searchlog';
import { searchTips } from '@/lib/tipsdb';
import { currentUser } from '@/auth';
import { findTips } from '@/content/tips';
import { matchRoute } from '@/content/routes';
import { relatedTerms } from '@/lib/dict';
import { expandWithMap } from '@/lib/termmap';

export const metadata = { title: '통합 검색' };

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

export default async function SearchPage({ searchParams }) {
  const { q = '' } = await searchParams;
  const query = String(q).trim();

  if (!query) {
    return (
      <>
        <TopBar on="search" w={900} />
        <section className="wrap" style={{ maxWidth: 900 }}>
          <h2>통합 검색</h2>
          <form className="sbar" action="/search">
            <SearchInput name="q" aria-label="검색어" placeholder="규정·업무 검색 (예: 숙박비)" />
            <button>찾기</button>
          </form>
          <div className="empty">무엇을 찾아야 할지 모를 때 여기서 시작하세요. 예: 숙박비, 비공개, 재심의</div>
        </section>
      </>
    );
  }

  // 서로 기다릴 필요 없는 일은 한꺼번에 (검색 기록은 화면을 보낸 뒤에 남김)
  after(() => logSearch(query).catch(() => {}));
  const [found, user, relTerms] = await Promise.all([
    searchLaws(query, 5),
    currentUser().catch(() => null),
    relatedTerms(query).catch(() => [])
  ]);
  let hits = found;
  let mapNotes = [];
  // 질문 문장처럼 모든 단어가 들어간 조문이 없으면, 핵심 단어로 관련 조문을 찾습니다
  // 규정에 없는 말(예: GPU)은 사전에서 연결해 둔 규정 용어로 바꿔 함께 찾습니다
  if (!hits.length) {
    const mapped = await expandWithMap(query).catch(() => ({ extra: [], notes: [] }));
    mapNotes = mapped.notes;
    hits = (await findArticles([query, ...mapped.extra].join(' '), 5).catch(() => [])).map((a) => ({
      law: a.law, short: a.short, slug: a.slug, no: a.no, title: a.title ?? '',
      snippet: a.body.slice(0, 110) + (a.body.length > 110 ? '…' : '')
    }));
  }
  const tipList = findTips(query, 4);
  // my TIP: 공개 팁 + (로그인했다면) 내 팁
  const userTips = await searchTips(query, user?.email, 4);
  const keys = [...hits.map((h) => `${h.law}/${h.slug}`), ...userTips.map((t) => `utip:${t.id}`), ...tipList.map((t) => `tip:${t.id}`)];
  const { items, byKey } = await buildRefs(keys, userTips);

  // 요약: 지금은 찾은 조문과 팁을 발췌해 문장으로 보여 줍니다 (AI 요약은 나중에)
  const sentences = [
    ...hits.slice(0, 3).map((h) => ({ text: `${byKey[`${h.law}/${h.slug}`]?.title}(${h.title}): ${h.snippet}`, refs: [`${h.law}/${h.slug}`] })),
    ...userTips.slice(0, 1).map((t) => ({ text: `${t.title}: ${t.body.slice(0, 120)}`, refs: [`utip:${t.id}`] })),
    ...tipList.slice(0, 2).map((t) => ({ text: t.body, refs: [`tip:${t.id}`] }))
  ];

  const route = matchRoute(query);
  const t = norm(query);

  // '찾아본 업무'에 남길 내용: 검색어 · 요약 · 관련 조문 · 관련 업무팁
  const lawItems = items.filter((i) => i.group !== 'tip');
  const tipItems = items.filter((i) => i.group === 'tip');
  const summary = sentences.slice(0, 2).map((x) => x.text).join(' ');
  const entry = {
    q: query,
    summary: summary.length > 220 ? summary.slice(0, 220) + '…' : summary,
    laws: lawItems.slice(0, 4).map((i) => ({ badge: i.badge, title: i.title, sub: i.sub, href: i.href })),
    tips: tipItems.slice(0, 4).map((i) => ({ badge: i.badge, title: i.title }))
  };

  return (
    <>
      <TopBar on="search" q={query} />
      <SaveHistory entry={entry} />
      <section className="c-wrap wide">
        <form className="sbar c-sbar" action="/search">
          <SearchInput name="q" defaultValue={query} aria-label="검색어" placeholder="규정·업무 검색" />
          <button>찾기</button>
        </form>
        <BackMark q={query}>
        {mapNotes.map((m) => (
          <p key={m.word} className="c-mapnote">&lsquo;{m.word}&rsquo;은(는) 올라온 규정에 없는 말이라 <b>{m.terms.join(' · ')}</b>(으)로 바꿔 찾았어요.</p>
        ))}
        <AiAnswer key={query} q={query} loggedIn={Boolean(user)} enabled={aiEnabled()} auto={looksLikeQuestion(query)} />
        <ResultView
          q={query}
          laws={lawItems}
          tips={tipItems}
          sentences={sentences}
          narrow={{ route: route && { title: route.title, steps: route.checks.length }, terms: relTerms }}
        />
        </BackMark>
        <p className="c-foot">출처: 법제처 국가법령정보 · 아주대학교 규정집 · 업무팁(예시) | 최신본은 원문 확인</p>
      </section>
    </>
  );
}
