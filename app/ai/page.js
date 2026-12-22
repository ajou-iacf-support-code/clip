import { aiEnabled } from '@/lib/aikey';
import Link from 'next/link';
import TopBar from '@/components/TopBar';
import AiAnswer from '@/components/AiAnswer';
import { currentUser } from '@/auth';
import { getTurn } from '@/lib/aihist';

export const metadata = { title: 'ask A.I.' };

// AI에게 묻기: 올라온 규정·법령을 근거로 대화하듯 묻고 답합니다
export default async function AiPage({ searchParams }) {
  const { q = '', from = '' } = await searchParams;
  const query = String(q).trim().slice(0, 500);
  const user = await currentUser().catch(() => null);
  // 지난 질문에서 '이어서 묻기'로 온 경우: 그 질문과 답을 먼저 보여 주고 이어서 묻게 함
  const prev = user && from ? await getTurn(user.email, String(from)).catch(() => null) : null;
  return (
    <>
      <TopBar on="ai" q={query} />
      <section className="c-wrap ai">
        <h2 className="c-h1">AI에게 묻기</h2>
        <p className="lead">궁금한 점을 적으면, 올라온 규정과 법령을 근거로 답하고 어느 조문에서 가져왔는지 함께 보여 줍니다.</p>
        {prev && <p className="ask-from">지난 질문에서 이어서 묻는 중이에요 · <Link href="/ai/history">지난 질문 목록</Link></p>}
        <AiAnswer standalone key={prev ? `from${prev.id}` : query} q={query} auto={!prev && Boolean(query)} initialTurns={prev ? [prev] : null} loggedIn={Boolean(user)} enabled={aiEnabled()} />
        <p className="c-note">※ AI 답변은 규정을 잘못 해석할 수 있어요. 근거 조문 원문과 담당 부서 안내를 꼭 확인하세요. · <Link href="/search">통합 검색으로 찾기 →</Link></p>
      </section>
    </>
  );
}
