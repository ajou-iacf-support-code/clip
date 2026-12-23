'use client';
import { useState, useTransition } from 'react';
import { saveWordAction, deleteWordAction } from '@/app/admin/words/actions';

const flat = (s) => String(s).replace(/\s+/g, '').toLowerCase();

// 한 줄 쓰기·고치기
function Form({ word, groups, onDone, onCancel }) {
  const [v, setV] = useState({ group: word?.group || '', say: (word?.say || []).join(', '), mean: (word?.mean || []).join(', '), only: word?.only || false });
  const [err, setErr] = useState('');
  const [busy, go] = useTransition();
  const set = (k) => (e) => setV({ ...v, [k]: e.target.type === 'checkbox' ? e.target.checked : e.target.value });
  const save = (e) => {
    e.preventDefault();
    go(async () => {
      const r = await saveWordAction({ ...v, id: word?.id }).catch(() => ({ error: '저장하지 못했어요. 잠시 뒤 다시 해 주세요.' }));
      if (r.error) setErr(r.error); else onDone(r);
    });
  };
  return (
    <form className="c-wform" onSubmit={save}>
      <label><span>평소 쓰는 말 <small>쉼표로 구분</small></span><input value={v.say} onChange={set('say')} placeholder="밥값, 식대, 회식비" autoFocus /></label>
      <label><span>규정에서 찾을 말 <small>쉼표로 구분</small></span><input value={v.mean} onChange={set('mean')} placeholder="식비, 회의비" /></label>
      <label><span>분류</span><input value={v.group} onChange={set('group')} list="c-wgroups" placeholder="회의·식사" maxLength={20} /></label>
      <datalist id="c-wgroups">{groups.map((g) => <option key={g} value={g} />)}</datalist>
      <div className="c-wfoot">
        <label className="c-wchk"><input type="checkbox" checked={v.only} onChange={set('only')} />평소 쓰는 말 그대로는 찾지 않기</label>
        <span><button type="button" className="c-udel" onClick={onCancel}>취소</button><button className="c-wsave" disabled={busy}>{busy ? '저장 중…' : '저장'}</button></span>
      </div>
      {err && <p className="c-umsg err" role="alert">{err}</p>}
    </form>
  );
}

export default function WordBook({ first }) {
  const [list, setList] = useState(first);
  const [q, setQ] = useState('');
  const [edit, setEdit] = useState(null); // 줄 번호, 'new' 또는 null
  const [msg, setMsg] = useState(null);
  const [busy, go] = useTransition();
  const groups = [...new Set(list.map((w) => w.group))];
  const fq = flat(q);
  const shown = list.filter((w) => !fq || String(w.id) === fq || w.say.concat(w.mean).some((x) => flat(x).includes(fq)));

  const done = ({ word, miss }) => {
    setList((l) => (l.some((w) => w.id === word.id) ? l.map((w) => (w.id === word.id ? word : w)) : [...l, word]));
    setEdit(null);
    setMsg({ t: `${word.id}번 줄을 저장했어요.`, miss });
  };
  const del = (w) => {
    if (!confirm(`${w.id}번 줄을 지울까요?\n${w.say.join(', ')} → ${w.mean.join(', ')}`)) return;
    go(async () => {
      const r = await deleteWordAction(w.id).catch(() => ({ error: '지우지 못했어요. 잠시 뒤 다시 해 주세요.' }));
      if (r.error) { setMsg({ err: r.error }); return; }
      setList((l) => l.filter((x) => x.id !== w.id)); setMsg({ t: `${w.id}번 줄을 지웠어요.` });
    });
  };

  return (
    <>
      <div className="c-wbar">
        <input value={q} onChange={(e) => setQ(e.target.value)} placeholder="사전에서 찾기 (예: 법카, 식비, 42)" aria-label="사전에서 찾기" />
        <button className="c-wsave" onClick={() => { setEdit('new'); setMsg(null); }}>+ 새 줄</button>
      </div>
      {msg && (
        <div className={`c-wmsg${msg.err ? ' err' : ''}`} role="status">
          {msg.err || msg.t}
          {msg.miss?.length > 0 && <span>‘{msg.miss.join('’, ‘')}’은(는) 올라온 규정에 없는 말이라 검색에 도움이 되지 않아요. 규정에 적힌 그대로인지 확인해 주세요.</span>}
        </div>
      )}
      {edit === 'new' && <div className="c-ulist c-wnew"><Form groups={groups} onDone={done} onCancel={() => setEdit(null)} /></div>}
      <div className="c-ulist">
        <div className="c-uhead"><b>{fq ? `찾은 줄 ${shown.length}개` : `모두 ${list.length}줄`}</b><span>‘…’은 뒤에 말이 이어져도 알아듣는다는 뜻 (적을 때는 ~)</span></div>
        <div className="c-wrow c-whead" aria-hidden="true"><span>번호</span><span>평소 쓰는 말</span><span>규정에서 찾을 말</span><span /></div>
        {groups.map((g) => {
          const ws = shown.filter((w) => w.group === g);
          return ws.length > 0 && (
            <div key={g}>
              <h3 className="c-wgrp">{g}</h3>
              {ws.map((w) => (edit === w.id
                ? <Form key={w.id} word={w} groups={groups} onDone={done} onCancel={() => setEdit(null)} />
                : (
                  <div key={w.id} className="c-wrow">
                    <span className="n">{w.id}</span>
                    <b>{w.say.map((s) => s.replace(/~$/, '…')).join(', ')}</b>
                    <span className="m">{w.mean.join(', ')}{w.only && <em title="평소 쓰는 말 그대로는 찾지 않아요">바꾼 말로만</em>}</span>
                    <span className="b"><button className="c-udel e" onClick={() => { setEdit(w.id); setMsg(null); }}>고치기</button><button className="c-udel" disabled={busy} onClick={() => del(w)}>삭제</button></span>
                  </div>
                )))}
            </div>
          );
        })}
        {!shown.length && <div className="c-hempty">{fq ? '찾는 말이 없어요. ‘+ 새 줄’로 더해 보세요.' : '사전이 비어 있어요.'}</div>}
      </div>
    </>
  );
}
