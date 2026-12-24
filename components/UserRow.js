'use client';
import { useState, useTransition } from 'react';
import RemoveUser from '@/components/RemoveUser';
import { setPermsAction } from '@/app/admin/actions';
import { PERMS, permName } from '@/lib/perms';

// 사용자 한 줄. boss: 관리자면 부관리자 권한을 지정할 수 있음
export default function UserRow({ user, when, boss }) {
  const [perms, setPerms] = useState(user.perms);
  const [open, setOpen] = useState(false);
  const [pick, setPick] = useState(user.perms);
  const [err, setErr] = useState('');
  const [busy, go] = useTransition();
  const toggle = () => { setPick(perms); setErr(''); setOpen(!open); };
  const save = () => go(async () => {
    const r = await setPermsAction(user.email, pick).catch(() => ({ error: '저장하지 못했어요. 잠시 뒤 다시 해 주세요.' }));
    if (r.error) setErr(r.error); else { setPerms(r.perms); setOpen(false); }
  });
  return (
    <>
      <div className="c-urow c-prow">
        <span className="c-uname">{user.name || <i>(이름 없음)</i>}{perms.length > 0 && <em className="c-ubadge sub">부관리자</em>}</span>
        <span className="c-umail">{user.email}{perms.length > 0 && <small className="c-pnames">{perms.map(permName).join(' · ')}</small>}</span>
        <span className="c-udate">{when}</span>
        <span className="c-pbtns">
          {boss && <button type="button" className="c-udel e" aria-expanded={open} onClick={toggle}>권한</button>}
          {(boss || !perms.length) && <RemoveUser email={user.email} name={user.name} />}
        </span>
      </div>
      {open && (
        <div className="c-ppanel">
          <p><b>{user.name || user.email}</b> 님에게 맡길 일을 고르세요. 하나라도 고르면 부관리자가 됩니다.</p>
          <div className="c-pgrid">
            {PERMS.map((p) => (
              <label key={p.key} className={pick.includes(p.key) ? 'on' : ''}>
                <input type="checkbox" checked={pick.includes(p.key)} onChange={(e) => setPick(e.target.checked ? [...pick, p.key] : pick.filter((k) => k !== p.key))} />
                <span><b>{p.name}</b><small>{p.desc}</small></span>
              </label>
            ))}
          </div>
          <div className="c-pfoot">
            {err ? <span className="c-umsg err" role="alert">{err}</span> : <span>모두 끄고 저장하면 일반 사용자로 돌아갑니다.</span>}
            <button type="button" className="c-udel" onClick={() => setOpen(false)}>취소</button>
            <button type="button" className="c-wsave" disabled={busy} onClick={save}>{busy ? '저장 중…' : '저장'}</button>
          </div>
        </div>
      )}
    </>
  );
}
