'use client';
import { useState, useTransition } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { statusAction, artsAction, findAction, againAction } from '@/app/admin/asks/actions';

const TAG = { found: ['답을 찾음', 'n'], wait: ['찾기 전', 'w'], need: ['보충 필요', 'y'], ok: ['확정', 'g'] };
const WHY = { wrong: '엉뚱한 조문', short: '내용 부족', unsure: '모르겠음' };
const TABS = [['check', '확인할 것', (x) => x.status === 'found' || x.status === 'wait'], ['need', '보충 필요', (x) => x.status === 'need'], ['ok', '확정', (x) => x.status === 'ok'], ['all', '모두', () => true]];
const whys = (x) => Object.entries(WHY).map(([k, t]) => [t, x.whys.filter((w) => w === k).length]).filter(([, n]) => n).map(([t, n]) => `${t} ${n}`).join(', ');

// 조문 바꾸기: 규정에서 찾을 말을 넣고, 나온 조문 가운데 맞는 것을 고름
function Edit({ x, onDone, onCancel }) {
  const [say, setSay] = useState(x.say[0] || '');
  const [list, setList] = useState(x.arts), [on, setOn] = useState(x.arts.map((a) => a.key));
  const [err, setErr] = useState('');
  const [busy, go] = useTransition();
  const find = (e) => { e.preventDefault(); go(async () => { const r = await findAction(say); if (r.error) return setErr(r.error); setErr(r.list.length ? '' : '나온 조문이 없어요. 다른 말로 찾아 보세요.'); setList([...list.filter((a) => on.includes(a.key)), ...r.list.filter((a) => !on.includes(a.key))]); }); };
  const save = () => go(async () => { const r = await artsAction(x.id, say, on); if (r.error) setErr(r.error); else onDone('조문을 바꾸고 확정했어요.'); });
  return (
    <div className="c-aedit">
      <form onSubmit={find}><input value={say} onChange={(e) => setSay(e.target.value)} aria-label="규정에서 찾을 말" placeholder="규정에서 찾을 말 (예: 회의비 식비)" maxLength={60} autoFocus /><button className="c-udel" disabled={busy || !say.trim()}>{busy ? '찾는 중…' : '찾기'}</button></form>
      {list.map((a) => <label key={a.key}><input type="checkbox" checked={on.includes(a.key)} onChange={() => setOn(on.includes(a.key) ? on.filter((k) => k !== a.key) : [...on, a.key])} /><span><b>{a.title}</b>{a.t}</span></label>)}
      {err && <p className="c-umsg err" role="alert">{err}</p>}
      <div className="ft"><button className="c-udel" onClick={onCancel}>취소</button><button className="c-wsave" disabled={busy || !on.length} onClick={save}>이 조문으로 확정</button></div>
    </div>
  );
}

export default function AskList({ list, stats, laws }) {
  const router = useRouter();
  const [tab, setTab] = useState(() => (list.some(TABS[0][2]) ? 'check' : 'all'));
  const [edit, setEdit] = useState(0), [work, setWork] = useState(0);
  const [msg, setMsg] = useState(null);
  const [busy, go] = useTransition();
  const shown = list.filter(TABS.find((t) => t[0] === tab)[2]);
  const act = (x, job, ok) => { setWork(x.id); setMsg(null); go(async () => { const r = await job().catch(() => ({ error: '하지 못했어요. 잠시 뒤 다시 해 주세요.' })); setWork(0); setMsg(r.error ? { err: r.error } : { t: r.msg || ok }); router.refresh(); }); };
  const st = (x, s, ok) => act(x, () => statusAction(x.id, s), ok);
  const again = (x) => <button className="c-udel e" disabled={busy} onClick={() => act(x, () => againAction(x.id))}>{work === x.id ? '찾는 중…' : 'A.I. 다시 찾기'}</button>;
  const drop = (x) => <button className="c-udel" disabled={busy} onClick={() => confirm(`이 질문을 버릴까요? 다시 모으지 않아요.\n${x.q}`) && st(x, 'drop', '질문을 버렸어요.')}>버리기</button>;
  const change = (x) => <button className="c-udel e" disabled={busy} onClick={() => { setEdit(x.id); setMsg(null); }}>{x.arts.length ? '조문 바꾸기' : '조문 고르기'}</button>;

  // 클로드에게 붙여 넣어 분석할 수 있게 목록을 글로 복사
  const copy = async () => {
    const t = ['상태\t질문\t바꿔 찾은 말\t찾은 조문\t물은 횟수\t예\t아니오\t이유', ...list.map((x) => [TAG[x.status]?.[0], x.q, x.say.join(' / '), [...new Set(x.arts.map((a) => a.title))].join(' / '), x.cnt, x.yes, x.no, whys(x)].join('\t'))].join('\n');
    try { await navigator.clipboard.writeText(t); setMsg({ t: `질문 ${list.length}개를 복사했어요. 클로드 대화창에 붙여 넣으면 됩니다.` }); } catch { setMsg({ err: '복사하지 못했어요. 브라우저의 복사 권한을 확인해 주세요.' }); }
  };

  return (
    <>
      <div className="c-abar" role="group" aria-label="골라 보기">
        {TABS.map(([k, t, f]) => <button key={k} className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => setTab(k)}>{t} {list.filter(f).length}</button>)}
        <button className="cp" disabled={!list.length} onClick={copy}>목록 복사</button>
      </div>
      {msg && <div className={`c-wmsg${msg.err ? ' err' : ''}`} role="status">{msg.err || msg.t}</div>}
      <div className="c-ulist">
        <div className="c-uhead"><b>{shown.length}개</b><span>지금까지 예 {stats.y} · 아니오 {stats.n} (이름은 남기지 않아요)</span></div>
        {shown.map((x) => (
          <div key={x.id} className="c-arow">
            <div className="tx">
              <div className="q"><em className={TAG[x.status][1]}>{x.status === 'ok' && !x.sure ? '투표로 확정' : TAG[x.status][0]}</em>{x.q}</div>
              {edit !== x.id && <>
                {x.arts.length > 0 && <p>찾은 조문: {x.arts.filter((a, i) => x.arts.findIndex((b) => b.title === a.title) === i).map((a, i) => <span key={a.key}>{i > 0 && ', '}<Link href={a.href}>{a.title}</Link></span>)}</p>}
                {x.arts.length > 0 && x.arts[0].t && <p className="t">{x.arts[0].t}</p>}
                {x.say.length > 0 && <p>바꿔 찾은 말: {x.say.join(' / ')}</p>}
                {x.alts.length > 0 && x.arts.length > 0 && <p>비슷한 표현: {x.alts.join(', ')}</p>}
                {x.status === 'need' && <p>올라온 규정에 답이 없어요. 규정이나 업무팁을 올린 뒤 &lsquo;A.I. 다시 찾기&rsquo;를 눌러 주세요.</p>}
                {x.status === 'wait' && <p>{x.note ? `A.I.가 답하지 못했어요: ${x.note}` : 'A.I.가 아직 찾아보지 않았어요.'}</p>}
                <p className="c">물은 횟수 {x.cnt} · 예 {x.yes} / 아니오 {x.no}{whys(x) && ` (${whys(x)})`}</p>
              </>}
            </div>
            {edit === x.id
              ? <Edit x={x} onCancel={() => setEdit(0)} onDone={(t) => { setEdit(0); setMsg({ t }); router.refresh(); }} />
              : (
                <div className="bt">
                  {x.status === 'found' && <><button className="c-udel p" disabled={busy} onClick={() => st(x, 'ok', '확정했어요.')}>맞음 (확정)</button>{change(x)}{drop(x)}</>}
                  {x.status === 'wait' && <>{again(x)}{change(x)}{drop(x)}</>}
                  {x.status === 'need' && <><Link href="/tips/new" className="c-udel p">업무팁 쓰기</Link>{laws && <Link href="/admin/laws" className="c-udel e">규정 올리기</Link>}{again(x)}{change(x)}{drop(x)}</>}
                  {x.status === 'ok' && <>{!x.sure && <button className="c-udel p" disabled={busy} onClick={() => st(x, 'ok', '확정했어요.')}>맞음 (확정)</button>}{change(x)}<button className="c-udel" disabled={busy} onClick={() => st(x, 'found', '확인할 것으로 되돌렸어요.')}>되돌리기</button></>}
                </div>
              )}
          </div>
        ))}
        {!shown.length && <div className="c-hempty">{list.length ? '여기에 해당하는 질문이 없어요.' : '아직 모인 질문이 없어요.'}</div>}
      </div>
    </>
  );
}
