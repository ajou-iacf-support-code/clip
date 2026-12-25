'use client';
import { useActionState } from 'react';
import Link from 'next/link';
import { joinAction } from '@/app/join/actions';

export default function JoinForm() {
  const [st, act, busy] = useActionState(joinAction, {});
  const v = st.v || {};
  if (st.ok) return (
    <div className="c-join-ok" role="status">
      <b>신청했어요</b>
      <p>관리자가 확인한 뒤 등록합니다. 등록되면 아주대 구글 계정으로 바로 로그인할 수 있어요.</p>
      <Link href="/" className="c-jbtn">CLIP 둘러보기</Link>
      <small>로그인 없이도 검색과 조문 보기는 그대로 쓸 수 있어요.</small>
    </div>
  );
  if (st.already) return (
    <div className="c-join-ok" role="status">
      <b>이미 등록된 계정이에요</b>
      <p>신청하지 않아도 됩니다. 아주대 구글 계정으로 로그인해 주세요.</p>
      <Link href="/login?next=/" className="c-jbtn">로그인하기</Link>
    </div>
  );
  const bad = (k) => (st.at === k ? { 'aria-invalid': true } : {});
  return (
    <form action={act} className="c-join" key={JSON.stringify(v)}>
      <div className="c-join-only"><b>아주대 계정(@ajou.ac.kr)만 신청할 수 있어요.</b>개인 메일이나 다른 기관 메일로는 등록되지 않습니다.</div>
      <label><span>아주대 이메일</span>
        <span className="em"><input name="id" required defaultValue={v.id || ''} placeholder="hong" autoComplete="off" autoCapitalize="none" spellCheck={false} maxLength={60} {...bad('id')} /><i>@ajou.ac.kr</i></span></label>
      <div className="two">
        <label><span>이름</span><input name="name" required defaultValue={v.name || ''} placeholder="홍길동" maxLength={20} autoComplete="name" {...bad('name')} /></label>
        <label><span>소속 부서</span><input name="dept" required defaultValue={v.dept || ''} placeholder="연구지원팀" maxLength={18} {...bad('dept')} /></label>
      </div>
      <input name="homepage" className="hp" tabIndex={-1} autoComplete="off" aria-hidden="true" />
      <label className="ag"><input type="checkbox" name="agree" {...bad('agree')} /><span>개인정보 수집·이용에 동의합니다.
        <small>항목: 이메일, 이름, 소속 · 목적: CLIP 사용 등록 확인 · 보관: 신청 내용은 승인·거절하면 지우고, 90일이 지나도 지웁니다. 등록되면 이메일·이름·소속은 등록이 끝날 때까지 보관합니다. 동의하지 않아도 되지만, 그 경우 등록할 수 없습니다.</small></span></label>
      {st.error && <p className="c-login-err" role="alert">{st.error}</p>}
      <button className="c-jbtn" disabled={busy}>{busy ? '보내는 중…' : '등록 신청하기'}</button>
      <p className="c-login-note">이미 등록했나요? <Link href="/login">로그인</Link></p>
    </form>
  );
}
