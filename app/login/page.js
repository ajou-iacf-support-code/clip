import { redirect } from 'next/navigation';
import Link from 'next/link';
import TopBar from '@/components/TopBar';
import { GoogleIcon } from '@/components/Icons';
import { currentUser } from '@/auth';
import { loginAction } from '@/app/tips/actions';

export const metadata = { title: '로그인' };
export const dynamic = 'force-dynamic';

const ERR = {
  AccessDenied: '아주대 구글 계정(@ajou.ac.kr)으로만 로그인할 수 있어요. 다른 계정으로 로그인했다면 아주대 계정을 골라 주세요.',
  NotAllowed: '아직 등록되지 않은 계정이에요. 아래 ‘등록 신청’에서 신청하면 관리자가 확인한 뒤 등록해 드려요.',
  Idle: '1시간 동안 활동이 없어 자동으로 로그아웃했어요. 다시 로그인해 주세요.',
  Closed: '화면을 닫아 자동으로 로그아웃했어요. 다시 로그인해 주세요.',
  Configuration: '로그인 설정에 문제가 있어요. 관리자에게 알려 주세요.'
};

export default async function LoginPage({ searchParams }) {
  const { next = '/tips', error = '' } = await searchParams;
  const safeNext = String(next).startsWith('/') ? String(next) : '/tips';
  if (await currentUser()) redirect(safeNext);
  return (
    <>
      <TopBar on="login" />
      <section className="c-login-wrap">
        <div className="c-login-card">
          <h1>CLIP</h1>
          <p>로그인하면 내 업무팁과 기록을 어디서나 볼 수 있어요</p>
          {error && <div className="c-login-err">{ERR[error] || '로그인하지 못했어요. 잠시 뒤 다시 시도해 주세요.'}</div>}
          <form action={loginAction}>
            <input type="hidden" name="next" value={safeNext} />
            <button className="c-gbtn"><GoogleIcon />아주대 구글 계정으로 로그인</button>
          </form>
          <Link href="/join" className="c-joinbox"><b>아직 등록하지 않았나요? 등록 신청 →</b><small>아주대 계정(@ajou.ac.kr)만 신청할 수 있어요.</small></Link>
          <div className="c-login-note" style={{ wordBreak: 'keep-all', textWrap: 'balance' }}>관리자가 계정을 등록한 후 로그인할 수 있습니다.<br />이름과 이메일 주소만 사용하며, 비밀번호는 CLIP에 저장되지 않습니다.</div>
          <div className="c-login-list"><b>로그인하면</b>💡 my TIP: 나만의 업무팁 쓰기·공개<br />👥 다른 사람이 공개한 업무팁 모아보기<br />🔎 내 팁이 통합검색 결과에 함께 나오기</div>
          <div className="c-login-note">로그인 없이도 검색·조문 보기는 그대로 쓸 수 있어요.</div>
        </div>
      </section>
    </>
  );
}
