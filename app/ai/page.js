import Link from 'next/link';
import TopBar from '@/components/TopBar';

export const metadata = { title: 'ask A.I.' };

// AI에게 묻기: API 키를 연결하기 전까지는 준비 중 화면입니다
export default async function AiPage({ searchParams }) {
  const { q = '' } = await searchParams;
  const query = String(q).trim();
  return (
    <>
      <TopBar on="ai" q={query} />
      <section className="c-wrap ai">
        <h2 className="c-h1">AI에게 묻기</h2>
        <p className="lead">궁금한 점을 적으면, 규정과 업무팁을 근거로 답하고 어디서 가져왔는지 함께 보여 줍니다.</p>
        {query && <div className="c-me">{query}</div>}
        <div className="c-ai">
          <div className="c-mhd">CLIP A.I.<em>준비 중</em></div>
          <p>AI 답변은 Anthropic API 키를 연결한 뒤 사용할 수 있습니다. 그동안은 아래 메뉴로 근거를 찾아보세요.</p>
          <div className="c-chips">
            <Link href={`/search?q=${encodeURIComponent(query)}`} className="c-chip law">통합 검색에서 보기 →</Link>
            <Link href={`/route?q=${encodeURIComponent(query)}`} className="c-chip law">이 상황으로 길찾기 →</Link>
            <Link href={`/dict?q=${encodeURIComponent(query)}`} className="c-chip rule">용어 사전에서 보기 →</Link>
          </div>
          <p className="c-note">※ AI 답변은 규정을 잘못 해석할 수 있으므로, 연결 후에도 근거 카드의 원문과 담당 부서 안내를 꼭 확인하세요.</p>
        </div>
        <form className="sbar c-ask" action="/ai">
          <input name="q" defaultValue={query} aria-label="질문" placeholder="질문을 적어 보세요 (답변은 API 연결 후)" />
          <button>보내기</button>
        </form>
      </section>
    </>
  );
}
