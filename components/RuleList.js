'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { checkAction, compareAction, applyAction, finishAction, skipAction, checkLawAction, compareLawAction, applyLawAction } from '@/app/admin/rules/actions';

// 교내 규정(아주대 규정 사이트)과 법령(공개 법령 자료)이 같은 화면을 씁니다
const SET = {
  rule: {
    noun: '규정', src: '규정 사이트', now: '규정 사이트', when: '개정', go: [checkAction, compareAction, applyAction],
    tabs: [['change', '바뀐 규정'], ['new', '새 규정'], ['none', '직접 올려야 하는 규정'], ['skip', '빼 둔 규정'], ['same', '최신']],
    empty: { change: '바뀐 규정이 없어요. 모두 최신이에요.', new: '새로 넣을 규정이 없어요.', none: '규정 사이트에 없는 규정이 없어요.', skip: '빼 둔 규정이 없어요.', same: '아직 없어요.' },
    note: { none: ['규정 사이트에 올라와 있지 않아 자동으로 확인할 수 없어요. 개정되면 ', '에서 파일을 올려 주세요.'] }
  },
  law: {
    noun: '법령', src: '국가법령정보센터', now: '바뀐 법령', when: '시행', go: [checkLawAction, compareLawAction, applyLawAction],
    tabs: [['change', '바뀐 법령'], ['soon', '시행 예정'], ['check', '직접 확인'], ['none', '직접 올려야 하는 법령'], ['same', '최신']],
    empty: { change: '바뀐 법령이 없어요. 모두 최신이에요.', soon: '시행을 앞둔 개정이 없어요.', check: '직접 확인할 법령이 없어요.', none: '자료에 없는 법령이 없어요.', same: '아직 없어요.' },
    note: {
      soon: ['시행일이 되면 ‘바뀐 법령’으로 옮겨져요. 그 전에 먼저 시행되는 다른 개정이 있으면 여기에 나오지 않으니, 원문에서 확인하고 ', '에서 파일을 올려 주세요.'],
      check: ['CLIP에 있는 시행본이 공개 자료보다 더 늦어요. 원문의 시행일을 확인하고, 다르면 ', '에서 파일을 올려 주세요.'],
      none: ['공개 자료에 없어 자동으로 확인할 수 없어요. 개정되면 ', '에서 파일을 올려 주세요.']
    }
  }
};
const TAG = { change: ['바뀜', ''], new: ['새 규정', 'n'], soon: ['시행 예정', 'x'], check: ['직접 확인', ''], none: ['자료에 없음', 'x'], skip: ['빼 둠', 'x'], same: ['최신', 'x'] };
const field = (f) => f.split('>').pop().replace(/제\s*\d+\s*(편|장)\s*/, '').trim();
const Seg = ({ s, as: T }) => s.map(([d, t], i) => (d ? <T key={i}>{t}</T> : <span key={i}>{t}</span>));

function Compare({ r, set }) {
  if (r.error) return <div className="r-cmp" role="alert"><div className="h"><span>{r.error}</span></div></div>;
  return (
    <div className="r-cmp">
      <div className="h">
        <span>{r.isNew ? `조문 ${r.list.length}개 (별표·서식 포함)` : `바뀐 조문 ${r.n.mod} · 새 조문 ${r.n.add} · 없어진 조문 ${r.n.del}`}{r.warn.length > 0 && ` · 글을 못 읽은 서식 ${r.warn.length}개`}</span>
        <a className="r-b" href={r.url} target="_blank" rel="noreferrer">{set.src}에서 보기</a>
      </div>
      {r.memo && <p>{r.memo}</p>}
      {!r.isNew && !r.list.length && <p>조문 내용은 같고 {set.when}일이나 부칙만 달라요.</p>}
      {r.list.length > 0 && (
        <div className="sc"><table>
          <thead><tr><th>조문</th>{r.isNew ? <th>내용</th> : <><th>지금 CLIP</th><th>{set.now}</th></>}</tr></thead>
          <tbody>
            {r.isNew ? r.list.map((a, i) => <tr key={i}><td>{a.no}</td><td>{a.title && <b>{a.title}</b>} {a.t.slice(0, 160)}{a.t.length > 160 && '…'}</td></tr>)
              : r.list.flatMap((a, i) => [
                a.memo && <tr key={`${i}-o`}><td>{a.no}{a.title && <small>{a.title}</small>}</td><td colSpan={2} className="mo">{a.memo}</td></tr>,
                ...a.rows.map(([x, y], j) => <tr key={`${i}-${j}`} className={j ? 'in' : ''}><td>{!j && <>{a.no}{a.title && <small>{a.title}</small>}</>}</td><td><Seg s={x} as="del" /></td><td><Seg s={y} as="ins" /></td></tr>),
                a.more > 0 && <tr key={`${i}-m`} className="in"><td /><td colSpan={2} className="mo">이 조문에서 달라진 줄이 {a.more}개 더 있어요.</td></tr>
              ])}
          </tbody>
        </table></div>
      )}
    </div>
  );
}

export default function RuleList({ mode, list, last, next, total, err, laws, fresh }) {
  const set = SET[mode], [doCheck, doCompare, doApply] = set.go, law = mode === 'law';
  const router = useRouter();
  const of = (k) => list.filter((r) => r.st === k);
  const [tab, setTab] = useState(() => (of('change').length || !of('new').length ? 'change' : 'new'));
  const [on, setOn] = useState(() => new Set(of('change').filter((r) => !r.drop).map((r) => r.sid)));
  const [view, setView] = useState({}), [work, setWork] = useState(''), [msg, setMsg] = useState(null), [find, setFind] = useState('');
  const stop = useRef(false);
  // 확인하고 나서 새로 나온 '바뀐 규정'은 고른 상태로, 첫 화면으로 보여 줌
  const chg = of('change').filter((r) => !r.drop).map((r) => r.sid).join(), was = useRef(chg);
  useEffect(() => {
    const add = chg.split(',').filter((x) => x && !was.current.split(',').includes(x)).map((x) => (law ? x : Number(x)));
    was.current = chg;
    if (add.length) { setTab('change'); setOn((o) => new Set([...o, ...add])); }
  }, [chg, law]);
  const old = law && fresh && last && Date.now() - new Date(fresh) > 21 * 86400e3;
  const busy = Boolean(work), pickable = tab === 'change' || tab === 'new';
  const all = of(tab), shown = find.trim() ? all.filter((r) => `${r.name}${r.dept}${r.field}`.replace(/\s/g, '').includes(find.replace(/\s/g, ''))) : all;
  const picked = shown.filter((r) => on.has(r.sid));
  const flip = (sids, v) => setOn((o) => { const n = new Set(o); for (const s of sids) if (v) n.add(s); else n.delete(s); return n; });
  const safe = (p) => p.catch(() => ({ error: '하지 못했어요. 잠시 뒤 다시 해 주세요.' }));

  const check = async () => {
    setWork('check'); setMsg(null); setView({});
    const r = await safe(doCheck());
    setWork(''); setMsg(r.error ? { err: r.error } : { t: law ? `법령 ${r.total}건의 최신 시행본을 확인했어요.` : `규정 사이트의 현행 규정 ${r.total}건을 확인했어요.` }); router.refresh();
  };
  const open = async (r) => {
    if (view[r.sid]) return setView(({ [r.sid]: _, ...v }) => v);
    setWork(`v${r.sid}`);
    const c = await safe(doCompare(r.sid));
    setWork(''); setView((v) => ({ ...v, [r.sid]: c }));
  };
  const apply = async (rows) => {
    if (rows.length > 1 && !confirm(`${set.noun} ${rows.length}건을 반영할까요?\n끝날 때까지 이 화면을 열어 두세요.`)) return;
    const drop = rows.filter((r) => r.drop);
    if (drop.length && !confirm(`반영하면 아래 별표가 검색에서 없어져요.\n${drop.map((r) => `${r.name}: ${r.drop}`).join('\n')}\n그래도 반영할까요?`)) return;
    stop.current = false; setMsg(null);
    const bad = [], warn = []; let n = 0;
    for (const [i, r] of rows.entries()) {
      if (stop.current) break;
      setWork(rows.length > 1 ? `반영 중 ${i + 1}/${rows.length}: ${r.name}` : `a${r.sid}`);
      const x = await safe(doApply(r.sid));
      if (x.error) { bad.push([r.name, x.error]); if (bad.length >= 5 && !n) break; } else { n++; flip([r.sid], false); if (x.warn.length) warn.push(`${r.name} ${x.warn.join(', ')}`); }
    }
    if (n) { setWork(rows.length > 1 ? '용어 사전을 다시 만드는 중…' : `a${rows[0].sid}`); await safe(finishAction()); }
    setWork(''); setView({});
    setMsg({ err: bad.length > 0 && `반영하지 못한 ${set.noun} ${bad.length}건: ${bad.slice(0, 3).map(([a, b]) => `${a} (${b})`).join(', ')}`, t: n > 0 && `${n === 1 ? rows.find((r) => !bad.some(([a]) => a === r.name)).name : `${set.noun} ${n}건`}${n === 1 ? '을(를)' : '을'} 반영했어요. 지금부터 검색에 나옵니다.${warn.length ? ` ${law ? '확인이 필요한 별표' : '글을 못 읽은 서식'}: ${warn.join(' / ')}` : ''}` });
    router.refresh();
  };
  const skip = async (r, v) => {
    if (v && r.st === 'same' && !confirm(`${r.name}\nCLIP에서 뺄까요? 검색에 나오지 않게 됩니다.`)) return;
    setWork(`s${r.sid}`); setMsg(null);
    const x = await safe(skipAction(r.sid, v));
    if (!x.error && r.st === 'same') await safe(finishAction());
    setWork(''); setMsg(x.error ? { err: x.error } : { t: v ? `${r.name}: 빼 두었어요. ‘빼 둔 규정’에서 되돌릴 수 있어요.` : `${r.name}: 새 규정으로 되돌렸어요.` }); router.refresh();
  };

  return (
    <>
      <div className="r-st">
        <span>마지막 확인 <b>{last || '아직 없음'}</b></span><span>다음 확인 <b>{next}</b></span>{total > 0 && <span>{law ? '확인한 법령' : '규정 사이트 현행'} <b>{total}건</b></span>}{old && <span className="r-old">공개 자료가 {fresh.replace(/-/g, '. ')}.부터 새로 올라오지 않았어요. 원문을 확인해 주세요.</span>}
        <button className="r-b" disabled={busy} onClick={check}>{work === 'check' ? '확인하는 중…' : '지금 확인하기'}</button>
      </div>
      {err && !msg && <div className="c-wmsg err" role="alert">마지막 확인이 실패했어요. {err}</div>}
      {msg?.err && <div className="c-wmsg err" role="alert">{msg.err}</div>}
      {msg?.t && <div className="c-wmsg" role="status">{msg.t}</div>}
      {/중/.test(work) && <div className="c-wmsg r-go" role="status"><span>{work}</span>{work.startsWith('반영') && <button className="r-b" onClick={() => { stop.current = true; }}>멈추기</button>}</div>}
      <div className="c-abar" role="group" aria-label="골라 보기">
        {set.tabs.map(([k, t]) => <button key={k} className={tab === k ? 'on' : ''} aria-pressed={tab === k} onClick={() => { setTab(k); setFind(''); }}>{t} {of(k).length}</button>)}
      </div>
      <div className="c-ulist">
        <div className="c-uhead r-hd">
          {pickable && all.length > 0 ? <label><input type="checkbox" disabled={busy || !shown.length} checked={shown.length > 0 && picked.length === shown.length} onChange={(e) => flip(shown.map((r) => r.sid), e.target.checked)} /><b>{picked.length}개 고름</b></label> : <b>{shown.length}개</b>}
          {all.length > 8 && <input className="fi" value={find} onChange={(e) => setFind(e.target.value)} placeholder="이름·부서로 찾기" aria-label="이름·부서로 찾기" />}
          {pickable && all.length > 0 && <button className="r-b p" disabled={busy || !picked.length} onClick={() => apply(picked)}>고른 {set.noun} 모두 반영</button>}
        </div>
        {set.note[tab] && all.length > 0 && <p className="r-note">{set.note[tab][0]}{laws ? <Link href="/admin/laws">규정 올리기</Link> : '규정 올리기'}{set.note[tab][1]}</p>}
        {!shown.length && <p className="r-note">{!total ? '‘지금 확인하기’를 눌러 주세요.' : find ? '찾는 이름이 없어요.' : set.empty[tab]}</p>}
        {shown.map((r) => (
          <div key={r.key} className="r-row">
            {pickable && <input type="checkbox" disabled={busy} checked={on.has(r.sid)} onChange={(e) => flip([r.sid], e.target.checked)} aria-label={`${r.name} 고르기`} />}
            <div className="tx">
              <h4><span className={`r-t ${TAG[r.st][1]}`}>{r.gone ? '사이트에서 내려감' : r.st === 'none' && !law ? '사이트에 없음' : TAG[r.st][0]}</span>{r.id ? <Link href={`/laws/${r.id}`}>{r.name}</Link> : r.name}</h4>
              <p>{r.st === 'soon' ? <>지금 {r.from} 시행본 · 다음 시행 <b>{r.to}</b> ({r.days}일 뒤)</> : r.st === 'check' ? <>CLIP {r.from} · 공개 자료 {r.to}</> : <>{set.when} {r.st === 'change' ? <>{r.from || '날짜 없음'} → <b>{r.to}</b></> : (law ? r.from : r.to || r.from) || '날짜 없음'}</>}{r.dept && ` · ${r.dept}`}{r.field && ` · ${field(r.field)}`}</p>
              {r.drop && <p className="r-drop">반영하면 CLIP에서 없어지는 별표: {r.drop}. 다른 고시로 옮겨 갔는지 먼저 확인하세요.</p>}
            </div>
            <div className="bt">
              {['change', 'new', 'soon', 'check'].includes(r.st) && <button className="r-b" disabled={busy} aria-expanded={Boolean(view[r.sid])} onClick={() => open(r)}>{work === `v${r.sid}` ? '읽는 중…' : view[r.sid] ? '접기' : r.st === 'new' ? '내용 보기' : '비교 보기'}</button>}
              {law && <a className="r-b" href={r.url} target="_blank" rel="noreferrer">원문</a>}
              {r.st === 'soon' && <button className="r-b g" disabled>시행일부터 반영</button>}
              {!law && (r.st === 'new' || (r.st === 'same' && r.bySite)) && <button className="r-b g" disabled={busy} onClick={() => skip(r, true)}>빼 두기</button>}
              {r.st === 'skip' && <button className="r-b" disabled={busy} onClick={() => skip(r, false)}>되돌리기</button>}
              {(r.st === 'change' || r.st === 'new') && <button className="r-b p" disabled={busy} onClick={() => apply([r])}>{work === `a${r.sid}` ? '반영 중…' : '반영'}</button>}
            </div>
            {view[r.sid] && <Compare r={view[r.sid]} set={set} />}
          </div>
        ))}
      </div>
    </>
  );
}
