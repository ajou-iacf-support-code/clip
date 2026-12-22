import { aiEnabled } from '@/lib/aikey';
import Link from 'next/link';
import TopBar from '@/components/TopBar';
import AiAnswer from '@/components/AiAnswer';
import { currentUser } from '@/auth';

export const metadata = { title: 'ask A.I.' };

// AI에게 묻기: 올라온 규정·법령을 근거로 대화하듯 묻고 답합니다
export default async function AiPage({ searchParams }) {
  const { q = '' } = await searchParams;
  const query = String(q).trim().slice(0, 500);
  const user = await currentUser().catch(() => null);
  return (
    <>
      <TopBar on="ai" q={query} />
      <section className="c-wrap ai">
        <h2 className="c-h1">AI에게 묻기</h2>
        <p className="lead">궁금한 점을 적으면, 올라온 규정과 법령을 근거로 답하고 어느 조문에서 가져왔는지 함께 보여 줍니다.</p>
        <AiAnswer standalone key={query} q={query} auto={Boolean(query)} loggedIn={Boolean(user)} enabled={aiEnabled()} />
        <p className="c-note">※ AI 답변은 규정을 잘못 해석할 수 있어요. 근거 조문 원문과 담당 부서 안내를 꼭 확인하세요. · <Link href="/search">통합 검색으로 찾기 →</Link></p>
      </section>
    </>
  );
}
