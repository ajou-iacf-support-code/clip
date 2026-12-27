// 통합검색 첫 화면: 질문 하나가 조문을 거쳐 답이 되는 과정을 실제 조문으로 보여 줌
import Link from 'next/link';
import { getLaw } from '@/lib/laws';
import { splitBody } from '@/lib/clause';

const to = (q) => `/search?q=${encodeURIComponent(q)}`;
// 보여 줄 예. law·art·has: 답이 적힌 규정·조문과 그 안의 말(강조할 곳). 규정이 바뀌어 이 말이 없어지면 예시를 숨김
const DEMO = { q: '참여연구원끼리 회의할 때 식비 써도 되나요?', law: 'l-a863f787', art: '25', has: ['참여연구자만 참여하는 회의', '식비를 계상하여서는 아니 된다'], a: '참여연구원만 모인 회의에는 식비를 쓸 수 없습니다.' };
const MORE = ['연구수당 혼자 다 받아도 되나요?', '간접비로 못 쓰는 게 뭐예요?', '출장지에서 밥을 주면 식비를 빼나요?'];

async function clause() {
  try {
    const law = await getLaw(DEMO.law), a = law?.articles.find((x) => x.slug === DEMO.art);
    const u = splitBody((a?.text || []).join('\n')).map((x, i) => ({ ...x, i })).find((x) => DEMO.has.every((w) => x.t.includes(w)));
    return u && { name: law.short || law.title, no: `${a.no} ${u.at || ''}`.trim(), t: u.t.replace(/^\s*[①-⑳]\s*/, ''), i: u.i };
  } catch { return null; }
}
const mark = (t) => t.split(new RegExp(`(${DEMO.has.join('|')})`)).map((x, i) => (DEMO.has.includes(x) ? <mark key={i}>{x}</mark> : x));

export default async function HowItWorks() {
  const c = await clause();
  return (
    <div className="c-how">
      {c && (
        <ol className="c-hows">
          <li>
            <b className="k">이렇게 물으면</b>
            <Link href={to(DEMO.q)} className="ask">{DEMO.q}</Link>
            <small>단어만 적어도, 말하듯 적어도 돼요.</small>
          </li>
          <li>
            <svg className="pin" viewBox="-6 6 72 138" aria-hidden="true"><path d="M30 98 L30 38 A12 12 0 0 1 54 38 L54 104 A24 24 0 0 1 6 104 L6 24 A18 18 0 0 1 42 24 L42 90" fill="none" stroke="#D81B60" strokeWidth="6.5" strokeLinecap="round" strokeLinejoin="round" /></svg>
            <b className="k">조문에서 찾아</b>
            <span className="law"><strong>{c.name.replace(/^국가연구개발사업 /, '')} {c.no}</strong>{mark(c.t)}</span>
          </li>
          <li>
            <b className="k">근거와 함께 답해요</b>
            <span className="ans">{DEMO.a} <Link href={`/laws/${DEMO.law}/${DEMO.art}?hit=${c.i}`} aria-label="근거 조문 원문 보기">1</Link></span>
            <small>번호를 누르면 조문 원문이 열려요.</small>
          </li>
        </ol>
      )}
      <div className="c-howq"><span>다른 질문으로 해 보기</span>{MORE.map((q) => <Link key={q} href={to(q)}>{q}</Link>)}</div>
    </div>
  );
}
