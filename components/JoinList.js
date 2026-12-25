'use client';
import { useState, useTransition } from 'react';
import { useRouter } from 'next/navigation';
import { joinDecideAction } from '@/app/admin/actions';

const mail = (x) => `mailto:${x.email}?subject=${encodeURIComponent('[CLIP] 사용 등록이 완료되었습니다')}&body=${encodeURIComponent(`${x.name} 선생님, 안녕하세요.\n\nCLIP 사용 등록이 완료되어 안내드립니다.\n아래 주소에서 아주대 구글 계정(${x.email})으로 로그인하시면 됩니다.\n\n${location.origin}/login\n\n감사합니다.`)}`;

// 사용자 관리 위쪽의 '등록 신청' 목록
export default function JoinList({ list }) {
  const router = useRouter();
  const [busy, go] = useTransition();
  const [msg, setMsg] = useState(null);
  const decide = (x, yes) => {
    if (!yes && !confirm(`${x.name} (${x.email}) 님의 신청을 거절할까요? 신청 내용은 지워집니다.`)) return;
    go(async () => {
      const r = await joinDecideAction(x.email, yes).catch(() => ({ error: '처리하지 못했어요. 잠시 뒤 다시 해 주세요.' }));
      setMsg(r.error ? { err: r.error } : yes ? { t: `${x.name} 님을 등록했어요.`, x } : { t: `${x.name} 님의 신청을 거절했어요.` });
      router.refresh();
    });
  };
  if (!list.length && !msg) return null;
  return (
    <div className="c-ulist c-joins">
      <div className="c-uhead"><b>등록 신청 {list.length}건</b><span>승인하면 바로 로그인할 수 있어요</span></div>
      {msg && <div className={`c-wmsg${msg.err ? ' err' : ''}`} role="status">{msg.err || msg.t}{msg.x && <> <a href={mail(msg.x)}>알림 메일 쓰기</a></>}</div>}
      {list.map((x) => (
        <div key={x.email} className="c-jrow">
          <div><b>{x.name}</b> <em>{x.dept}</em><p>{x.email} · {x.when} 신청</p></div>
          <span><button type="button" className="c-wsave" disabled={busy} onClick={() => decide(x, true)}>승인</button><button type="button" className="c-udel" disabled={busy} onClick={() => decide(x, false)}>거절</button></span>
        </div>
      ))}
    </div>
  );
}
