'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

// 사전에 없는 말: AI가 규정 용어로 연결한 결과를 보여 줌 (한 번 연결하면 저장되어 다음부터 바로)
export default function UnknownWord({ word, onPick }) {
  const [st, setSt] = useState({ s: 'wait' });
  const load = async () => {
    setSt({ s: 'wait' });
    try {
      const r = await fetch('/api/termmap', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ word }) });
      const j = await r.json().catch(() => ({}));
      if (r.status === 401) return setSt({ s: 'login' });
      if (r.status === 503) return setSt({ s: 'ready' });
      if (!r.ok) return setSt({ s: 'err', msg: j.error || '연결하지 못했어요.' });
      setSt({ s: 'ok', d: j });
    } catch { setSt({ s: 'err', msg: '연결이 끊겼어요. 다시 시도해 주세요.' }); }
  };
  useEffect(() => { load(); }, [word]); // eslint-disable-line react-hooks/exhaustive-deps

  const relink = async () => {
    await fetch('/api/termmap', { method: 'DELETE', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ word }) });
    load();
  };

  return (
    <div className="c-card c-tcard c-unk">
      <div className="c-term">{word}<span className="c-tb"><em className="unk">사전에 없는 말 · AI 연결</em></span></div>
      {st.s === 'wait' && <><p className="c-unk-wait"><span className="ai-dot" />규정 용어 중 어디에 해당하는지 찾는 중…</p><div className="c-tskel" /><div className="c-tskel s" /></>}
      {st.s === 'login' && <p className="c-unk-off">올라온 규정에 없는 말이에요. 로그인하면 AI가 규정 용어로 연결해 드려요. <Link href={`/login?next=${encodeURIComponent(`/dict?q=${word}`)}`}>로그인 →</Link></p>}
      {st.s === 'ready' && <p className="c-unk-off">올라온 규정에 없는 말이에요. (AI 연결은 준비 중이에요.)</p>}
      {st.s === 'err' && <p className="c-unk-off">{st.msg} <button type="button" onClick={load}>다시 시도</button></p>}
      {st.s === 'ok' && <>
        {st.d.def && <p className="c-unk-def">{st.d.def} <small>(일반 뜻, AI 작성)</small></p>}
        {st.d.terms.length > 0 ? <>
          <div className="c-tl">규정에서는 이 용어로 찾아보세요</div>
          <div className="c-unk-map">{st.d.terms.map((t) => <button key={t} type="button" onClick={() => onPick(t)}>{t}</button>)}</div>
          {st.d.why && <p className="c-unk-why">{st.d.why}</p>}
          {st.d.arts.length > 0 && <>
            <div className="c-tl">관련 조문</div>
            <div className="c-tchips">
              {st.d.arts.map((a) => <Link key={a.href} href={a.href} className={a.group} title={`${a.short} ${a.no} ${a.title}`}>{a.short} {a.no} <small>{a.title}</small></Link>)}
              {st.d.total > st.d.arts.length && <span className="c-tnote">외 {st.d.total - st.d.arts.length}개</span>}
            </div>
          </>}
        </> : <p className="c-unk-off">올라온 규정에서 관련된 용어를 찾지 못했어요.</p>}
        <p className="c-unk-note">※ AI가 연결한 결과라 틀릴 수 있어요. 한 번 연결한 단어는 저장되어 다음부터 바로 나옵니다.
          {st.d.admin && <> · <button type="button" onClick={relink}>다시 연결 (관리자)</button></>}</p>
      </>}
    </div>
  );
}
