import { aiEnabled } from '@/lib/aikey';
import { after } from 'next/server';
import TopBar from '@/components/TopBar';
import SearchInput from '@/components/SearchInput';
import ResultView from '@/components/ResultView';
import HowItWorks from '@/components/HowItWorks';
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
import { matchRoute } from '@/content/routes';
import { relatedTerms } from '@/lib/dict';
import { expandWithMap } from '@/lib/termmap';
import { findLink, searchLinked, collect, learn, touch } from '@/lib/asklink';
import PickLog from '@/components/PickLog';
import LearnNote from '@/components/LearnNote';


export const metadata = { title: '통합 검색' };
export const maxDuration = 60;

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
          <p className="lead c-slead">무엇을 찾아야 할지 모를 때 여기서 시작하세요. 문장 또는 단어(용어)로 검색 가능합니다.</p>
          <form className="sbar" action="/search">
            <SearchInput name="q" aria-label="검색어" placeholder="규정·업무 검색 (예: 숙박비)" />
            <button>찾기</button>
          </form>
          <HowItWorks />
        </section>
      </>
    );
  }

  // 서로 기다릴 필요 없는 일은 한꺼번에 (검색 기록은 화면을 보낸 뒤에 남김)
  after(() => logSearch(query).catch(() => {}));
  const [user, { link, own }] = await Promise.all([currentUser().catch(() => null), findLink(query).catch((e) => { console.error('저장된 연결 읽기 실패', e?.message); return { link: null, own: null }; })]);
  const opts = { files: Boolean(user), email: user?.email };
  // 규정의 항·호, 공개 팁(+내 팁), 첨부 파일(로그인한 사람만)에서 한꺼번에 찾기
  // 못 찾은 질문에서 찾아 둔 연결이 있으면 그 조문을 맨 앞에
  const [found, relTerms] = await Promise.all([
    (link ? searchLinked(query, link, opts) : searchAll(query, opts)).catch((e) => { console.error('통합검색 실패', e?.message); return { laws: [], tips: [] }; }),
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
  // 맞는 조문이 없거나 정합성이 낮은 질문은 모아 둠. 로그인한 사람은 화면에서 바로, 아니면 화면을 보낸 뒤에 A.I.가 다시 찾음
  const miss = !link && looksLikeQuestion(query) && (!hits.length || (found.best ?? 100) < 75);
  if (link) after(() => touch(link.key).catch(() => {}));
  else if (miss && !user) after(async () => { try { const l = await collect(query); if (l?.status === 'wait') await learn(l.key, { kind: 'guest' }); } catch (e) { console.error('못 찾은 질문 모으기 실패', e?.message); } });
  else if (own) after(() => touch(own.key).catch(() => {}));
  // 질문 문장처럼 모든 단어가 들어간 조문이 없으면, 핵심 단어로 관련 조문을 찾습니다
  // 규정에 없는 말(예: GPU)은 사전에서 연결해 둔 규정 용어로 바꿔 함께 찾습니다
  if (!hits.length) {
    const mapped = await expandWithMap(query).catch(() => ({ extra: [], notes: [] }));
    mapNotes = mapped.notes;
    const text = [query, ...mapped.extra].join(' ');
    hits = (await findArticles(text, 5).catch(() => [])).map((a) => pinArt(a, text));
  }
  const keys = [...hits.map((h) => h.key), ...found.tips.map((t) => t.key)];
  const { items, byKey } = await buildRefs(keys, [], notes);

  // 요약: 지금은 찾은 조문과 팁을 발췌해 문장으로 보여 줍니다 (AI 요약은 나중에)
  const lawSent = hits.filter((h) => h.front !== false).slice(0, 3).map((h) => ({ text: `${byKey[h.key]?.title}: ${h.t}`, refs: [h.key] }));
  // 요약에는 사례집과 신뢰 자료만. 사용자가 쓴 팁은 업무팁 칸에서만 보여 줌 (규정에도 자료에도 없을 때만 요약에 씀)
  const sure = found.tips.filter((t) => t.kind === 'case' || t.kind === 'trust');
  const tipSent = (sure.length || found.laws.length ? sure : found.tips).slice(0, 2).map((t) => ({ text: `${t.title}${t.t ? `${t.title.endsWith('?') ? '' : ':'} ${t.t}` : ''}`, refs: [t.key] }));
  // 규정에는 딱 맞는 곳이 없고 팁·첨부 파일에만 있으면 그것부터
  // 조문에는 답이 없고 사례집에만 있는 질문도 그것부터
  const tipFirst = !found.laws.length || Boolean(found.tips[0]?.only);
  const sentences = !tipFirst ? [...lawSent, ...tipSent] : [...tipSent, ...lawSent];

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
      <PickLog q={query} />
      <section className="c-wrap wide">
        <form className="sbar c-sbar" action="/search">
          <SearchInput name="q" defaultValue={query} aria-label="검색어" placeholder="규정·업무 검색" />
          <button>찾기</button>
        </form>
        <BackMark q={query}>
        {(found.fixed || []).map((f) => (
          <p key={f.from} className="c-mapnote">&lsquo;{f.from}&rsquo;을(를) <b>{f.to}</b>(으)로 고쳐 찾았어요.</p>
        ))}
        {link?.status === 'case' && <p className="c-mapnote">자주 묻는 질문 &lsquo;{link.q}&rsquo;에 맞는 조문부터 보여 줘요.</p>}
        {link && !['ok', 'case'].includes(link.status) && (
          <p className="c-mapnote"><span className="c-k aic">A.I. 추천</span> 비슷한 질문에서 찾아 둔 답이에요.{link.say[0] && <> <b>{link.say[0]}</b>(으)로 바꿔 찾았어요.</>}</p>
        )}
        {miss && <LearnNote key={query} q={query} loggedIn={Boolean(user)} state={own?.status} />}
        {mapNotes.map((m) => (
          <p key={m.word} className="c-mapnote">&lsquo;{m.word}&rsquo;은(는) 올라온 규정에 없는 말이라 <b>{m.terms.join(' · ')}</b>(으)로 바꿔 찾았어요.</p>
        ))}
        <AiAnswer key={query} q={query} loggedIn={Boolean(user)} enabled={aiEnabled()} auto={looksLikeQuestion(query)} />
        <ResultView
          key={`${query}/${link?.key || ''}/${link?.ver || 0}`}
          q={query}
          linkKey={link?.key || ''}
          laws={lawItems}
          tips={tipItems}
          sentences={tail}
          tipFirst={tipFirst}
          loggedIn={Boolean(user)}
          narrow={{ route: route && { title: route.title, steps: route.checks.length }, terms: relTerms }}
        />
        </BackMark>
        <p className="c-foot">출처: 법제처 국가법령정보 · 아주대학교 규정집 · 업무팁 | 최신본은 원문 확인</p>
      </section>
    </>
  );
}
