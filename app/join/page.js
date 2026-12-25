import { redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import JoinForm from '@/components/JoinForm';
import { currentUser } from '@/auth';

export const metadata = { title: '사용 등록 신청', description: '아주대 계정(@ajou.ac.kr)으로 CLIP 사용 등록을 신청하세요.' };
export const dynamic = 'force-dynamic';

export default async function JoinPage() {
  if (await currentUser().catch(() => null)) redirect('/');
  return (
    <>
      <TopBar on="login" />
      <section className="c-login-wrap">
        <div className="c-login-card join">
          <h1>CLIP</h1>
          <p>사용 등록 신청</p>
          <JoinForm />
        </div>
      </section>
    </>
  );
}
