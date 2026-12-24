import { aiEnabled } from '@/lib/aikey';
import { after } from 'next/server';
import TopBar from '@/components/TopBar';
import SearchInput from '@/components/SearchInput';
import ResultView from '@/components/ResultView';
import SaveHistory from '@/components/SaveHistory';
import AiAnswer from '@/components/AiAnswer';
import BackMark from '@/components/BackMark';
import { looksLikeQuestion } from '@/lib/aiq';
import { findArticles, keywords } from '@/lib/aisearch';
import { searchAll } from '@/lib/navimatch';
import { splitBody, usable, snippet } from '@/lib/clause';
import { indexFiles } from '@/lib/filetext';
import { searchLaws } from '@/lib/laws';
import { buildRefs } from '@/lib/refs';
import { logSearch } from '@/lib/searchlog';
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
  const user = await currentUser().catch(() => null);
  // 규정의 항·호, 공개 팁(+내 팁), 첨부 파일(로그인한 사람만)에서 한꺼번에 찾기
  const [found, relTerms] = await Promise.all([
    searchAll(query, { files: Boolean(user), email: user?.email }).catch((e) => { console.error('통합검색 실패', e?.message); return { laws: [], tips: [] }; }),
    relatedTerms(query).catch(() => [])
  ]);
  if (user) after(() => indexFiles(3));
  const notes = Object.fromEntries([...found.laws.map((h) => [h.key, h]), ...found.tips.map((t) => [t.key, { ...t, tip: true }])]);
  // 조문 안에서 검색어가 든 항·호 고르기 (아래의 다른 찾기 방법에서도 같은 모양으로 보여 줌)
  const pinArt = (a, text) => {
    const words = keywords(text), parts = splitBody(a.full ?? a.body).map((p, i) => ({ ...p, i, n: words.filter((w) => norm(p.t).includes(w)).length })).filter((p) => usable(p.t));
    const best = parts.sort((x, y) => y.n - x.n || x.i - y.i)[0];
    const key = best ? `${a.law}/${a.slug}#${best.i}` : `${a.law}/${a.slug}`;
    if (best) notes[key] = { at: best.at, t: snippet(best.t, words, 130) };
    return { key, t: notes[key]?.t || a.body.slice(0, 110) };
  };
  // "여비규정 16조"처럼 조문 번호로 찾은 경우
  let hits = found.laws;
  if (!hits.length) hits = (await searchLaws(query, 5)).map((a) => pinArt(a, query));
  let mapNotes = [];
  // 질문 문장처럼 모든 단어가 들어간 조문이 없으면, 핵심 단어로 관련 조문을 찾습니다
  // 규정에 없는 말(예: GPU)은 사전에서 연결해 둔 규정 용어로 바꿔 함께 찾습니다
  if (!hits.length) {
    const mapped = await expandWithMap(query).catch(() => ({ extra: [], notes: [] }));
    mapNotes = mapped.notes;
    const text = [query, ...mapped.extra].join(' ');
    hits = (await findArticles(text, 5).catch(() => [])).map((a) => pinArt(a, text));
  }
  // 실제로 올라온 팁과 첨부 파일이 먼저, 남는 자리에 예시 팁
  const tipList = findTips(query, 4).slice(0, Math.max(0, 4 - found.tips.length));
  const keys = [...hits.map((h) => h.key), ...found.tips.map((t) => t.key), ...tipList.map((t) => `tip:${t.id}`)];
  const { items, byKey } = await buildRefs(keys, [], notes);

  // 요약: 지금은 찾은 조문과 팁을 발췌해 문장으로 보여 줍니다 (AI 요약은 나중에)
  const lawSent = hits.filter((h) => h.front !== false).slice(0, 3).map((h) => ({ text: `${byKey[h.key]?.title}: ${h.t}`, refs: [h.key] }));
  const tipSent = found.tips.slice(0, 2).map((t) => ({ text: `${t.title}${t.t ? `: ${t.t}` : ''}`, refs: [t.key] }));
  // 규정에는 딱 맞는 곳이 없고 팁·첨부 파일에만 있으면 그것부터
  const sentences = [
    ...(found.laws.length ? [...lawSent, ...tipSent] : [...tipSent, ...lawSent]),
    ...tipList.slice(0, Math.max(0, 2 - found.tips.length)).map((t) => ({ text: t.body, refs: [`tip:${t.id}`] }))
  ];

  const route = matchRoute(query);
  const t = norm(query);

  // '찾아본 업무'에 남길 내용: 검색어 · 요약 · 관련 조문 · 관련 업무팁
  const lawItems = items.filter((i) => i.group !== 'tip');
  const tail = sentences.filter((x) => !lawSent.includes(x)); // 팁에서 뽑은 문장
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
        {(found.fixed || []).map((f) => (
          <p key={f.from} className="c-mapnote">&lsquo;{f.from}&rsquo;을(를) <b>{f.to}</b>(으)로 고쳐 찾았어요.</p>
        ))}
        {mapNotes.map((m) => (
          <p key={m.word} className="c-mapnote">&lsquo;{m.word}&rsquo;은(는) 올라온 규정에 없는 말이라 <b>{m.terms.join(' · ')}</b>(으)로 바꿔 찾았어요.</p>
        ))}
        <AiAnswer key={query} q={query} loggedIn={Boolean(user)} enabled={aiEnabled()} auto={looksLikeQuestion(query)} />
        <ResultView
          q={query}
          laws={lawItems}
          tips={tipItems}
          sentences={tail}
          tipFirst={!found.laws.length}
          loggedIn={Boolean(user)}
          narrow={{ route: route && { title: route.title, steps: route.checks.length }, terms: relTerms }}
        />
        </BackMark>
        <p className="c-foot">출처: 법제처 국가법령정보 · 아주대학교 규정집 · 업무팁(예시) | 최신본은 원문 확인</p>
      </section>
    </>
  );
}
