'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';
import { markBack } from '@/components/BackMark';
import { onCited } from '@/lib/cited';
import AskBox from '@/components/AskBox';
import { isSentence } from '@/lib/dicthot';
import { categoryOf } from '@/lib/lawkinds';
import { FACETS, inScope, scopeName, fundOf, placeOf } from '@/lib/scope';

// 통합 검색 결과: PC는 3단(근거 · 요약 · 업무팁), 휴대폰은 좌우로 미는 3쪽 화면
export default function ResultView({ q, laws: found, tips, sentences, tipFirst, narrow, loggedIn, linkKey }) {
  const router = useRouter();
  const wrap = useRef(null), pager = useRef(null), mid = useRef(null);
  const [line, setLine] = useState(null);   // PC 연결선
  const [hl, setHl] = useState(null);       // 강조할 카드 key
  const [move, setMove] = useState(null);   // PC: 화면 밖에 있던 카드를 번호 옆으로 옮긴 거리 { key, dy }
  const [page, setPage] = useState(1);      // 휴대폰: 0 근거, 1 요약, 2 업무팁
  // AI 요약이 근거로 든 조문을 맨 위로 (이미 있는 카드는 옮기고, 없던 조문은 더함)
  const [cited, setCited] = useState([]);
  useEffect(() => { setCited([]); return onCited(q, setCited); }, [q]);
  const ai = cited.map((c) => {
    const had = found.find((x) => x.key === c.key), rule = categoryOf(c.kind) === '학교';
    // 항·호 표시는 AI 요약의 조문 번호와 같게
    const own = { key: c.key, group: rule ? 'rule' : 'law', kind: rule ? '교내 규정' : '법령', badge: '', fund: fundOf(c.short), place: placeOf(`${c.title} ${c.t}`), src: rule ? 'rule' : 'law', t: c.t, title: `${c.short} ${c.no}${c.at ? ` ${c.at}` : ''}`, sub: `${c.title ? `(${c.title}) ` : ''}${c.t}`, href: `/laws/${c.law}/${c.slug}` };
    return { ...own, ...(had ? { ...had, title: own.title, sub: own.sub, t: own.t } : {}), ai: true };
  });
  // 갈래(교내연구비·교외연구비, 국내·국외, 교내 규정·법령)로 좁히기: 처음에는 골고루, 고르면 그 갈래만
  const facets = FACETS.map((f) => ({ ...f, vals: f.vals.map(([v, name]) => ({ v, name, n: found.filter((x) => inScope(x, f.key, v)).length })) })).filter((f) => f.vals.every((x) => x.n));
  const [pick, setPick] = useState(() => { const o = {}; for (const f of facets) { const h = f.vals.filter((x) => q.includes(x.name)); if (h.length === 1) o[f.key] = h[0].v; } return o; });
  const [more, setMore] = useState(false);
  const picked = Object.entries(pick).filter(([, v]) => v);
  const fits = (x) => picked.every(([f, v]) => inScope(x, f, v));
  const rest = found.filter((x) => !ai.some((c) => c.key === x.key));
  const pool = picked.length ? rest.filter(fits) : rest.filter((x) => x.front !== false);
  const aiShown = picked.length ? ai.filter(fits) : ai;
  const shown = picked.length ? (more ? pool : pool.slice(0, 8)) : more ? rest : pool;
  const hidden = (picked.length ? pool.length : rest.length) - shown.length;
  const list = [...aiShown, ...shown];
  const choose = (f, v) => { setMore(false); setHl(null); setPick((p) => ({ ...p, [f]: p[f] === v ? '' : v })); };
  // 요약 문장: 보이는 카드에서. 교내·교외 기준이 섞여 있으면 어느 연구비 기준인지 앞에 적음
  const first = []; for (const f of facets) for (const { v } of f.vals) { const x = list.find((y) => inScope(y, f.key, v)); if (x && !first.includes(x) && f.key !== 'src') first.push(x); }
  const top = [...new Set([...aiShown.slice(0, 4), list[0], ...first, ...list])].filter(Boolean).slice(0, Math.max(3, Math.min(5, aiShown.length + first.length)));
  // 왼쪽 카드는 요약에 나온 순서 그대로 놓고, 번호도 그 순서로 매김 (요약의 1번 = 왼쪽 첫 카드)
  const laws = [...top, ...list.filter((x) => !top.includes(x))].map((x, i) => ({ ...x, badge: String(i + 1), label: `${x.group === 'rule' ? '규정' : '법령'} ${i + 1}` }));
  const said = laws.slice(0, top.length);
  const mixed = new Set(said.map((x) => x.fund).filter(Boolean)).size > 1, mixedP = facets.some((f) => f.key === 'place');
  const tagOf = (x) => [mixed && x.fund && scopeName('fund', x.fund), mixedP && x.place?.length === 1 && scopeName('place', x.place[0])].filter(Boolean).join(' · ');
  const byKey = Object.fromEntries([...laws, ...tips].map((i) => [i.key, i]));
  const mobile = () => window.matchMedia('(max-width: 899px)').matches;

  // 휴대폰에서는 가운데(요약) 화면부터 보여 줍니다
  useEffect(() => {
    const p = pager.current;
    if (p && mobile()) p.scrollLeft = p.clientWidth;
  }, []);

  const onScroll = () => {
    const p = pager.current;
    if (p && mobile()) setPage(Math.round(p.scrollLeft / p.clientWidth));
  };
  const go = (i) => { const p = pager.current; p?.scrollTo({ left: i * p.clientWidth, behavior: 'smooth' }); };

  // PC: 번호에 마우스를 올리면 카드 테두리에서 요약 상자 테두리까지 선을 긋습니다
  const show = (key, badgeEl) => {
    setHl(key);
    if (mobile()) return;
    const card = wrap.current?.querySelector(`[data-key="${CSS.escape(key)}"]`);
    if (!card || !mid.current) return;
    const w = wrap.current.getBoundingClientRect(), c = card.getBoundingClientRect(),
      m = mid.current.getBoundingClientRect(), b = badgeEl.getBoundingClientRect();
    const left = byKey[key].group !== 'tip';
    // 카드가 화면에 가려져 있으면 번호 높이에 맞춰 화면 안으로 데려옵니다
    const now = new DOMMatrixReadOnly(getComputedStyle(card).transform).m42;   // 아직 제자리로 돌아가는 중일 수 있음
    const top = c.top - now, gap = 14, vh = window.innerHeight;
    let dy = 0;
    if (top < gap || top + c.height > vh - gap) {
      const want = b.top + b.height / 2 - c.height / 2;
      dy = Math.max(gap, Math.min(want, vh - gap - c.height)) - top;
    }
    setMove(dy ? { key, dy } : null);
    const x1 = (left ? c.right : c.left) - w.left, y1 = top + dy + c.height / 2 - w.top;
    const x2 = (left ? m.left : m.right) - w.left, y2 = b.top + b.height / 2 - w.top;
    setLine({ x1, y1, x2, y2, left, label: byKey[key].badge, w: w.width, h: w.height });
  };
  const hide = () => { setLine(null); setMove(null); if (!mobile()) setHl(null); };

  // 휴대폰: 번호를 누르면 해당 쪽으로 넘어가 카드를 강조합니다
  // 번호·알파벳을 누르면: 연결된 화면이 있으면 그 화면으로, 없으면(휴대폰) 옆 칸으로
  const [going, setGoing] = useState('');
  const tap = (key) => {
    const it = byKey[key];
    if (it.href) { markBack(q); setGoing(key); router.push(it.href); return; }
    if (!mobile()) return;
    go(it.group === 'tip' ? 2 : 0);
    setHl(key);
    setTimeout(() => wrap.current?.querySelector(`[data-key="${CSS.escape(key)}"]`)?.scrollIntoView({ block: 'center', behavior: 'smooth' }), 380);
    setTimeout(() => setHl(null), 2600);
  };

  const badge = (k) => {
    const it = byKey[k];
    if (!it) return null;
    return (
      <button key={k} type="button" className={`c-ref ${it.group === 'tip' ? 'r' : 'l'}${going === k ? ' going' : ''}`} aria-label={`근거 ${it.label}`}
              onMouseEnter={(e) => show(k, e.currentTarget)} onMouseLeave={hide} onFocus={(e) => show(k, e.currentTarget)} onBlur={hide}
              onClick={() => tap(k)}>{it.badge}</button>
    );
  };

  const card = (it) => {
    const body = (<>
      <span className={`c-k ${it.group}`}>{it.kind}</span>{it.ai && <span className="c-k aic">A.I. 근거</span>}{it.fund && facets.some((f) => f.key === 'fund') && <span className="c-k fund">{scopeName('fund', it.fund)}</span>}{it.m >= 90 && <span className="c-mt">정합성 {it.m}%</span>}{it.badge && <span className={`c-cn ${it.group === 'tip' ? 'r' : 'l'}`}>{it.badge}</span>}
      <b>{it.title}</b><p>{it.sub}</p>
    </>);
    const at = move?.key === it.key ? { transform: `translateY(${move.dy}px)` } : undefined;
    const cls = `c-card${at ? ' come' : ''}${hl === it.key ? ' hl' : ''}${it.kind === '자료' ? ' dash' : ''}${it.ai ? ' aicard' : ''}`;
    return it.href
      ? <Link key={it.key} href={it.href} className={cls} style={at} data-key={it.key}>{body}</Link>
      : <div key={it.key} className={cls} style={at} data-key={it.key}>{body}</div>;
  };

  const tipSents = sentences.map((s, i) => <p key={`t${i}`} className="c-sent">{s.text}{s.refs.map((k) => badge(k))}</p>);
  const labels = ['법령·규정', '요약', '업무팁'];
  return (
    <>
    {facets.length > 0 && (
      <div className="c-facet" role="group" aria-label="검색 결과 좁히기">
        <b>어떤 기준을 찾으세요?</b>
        <button type="button" className={picked.length ? '' : 'on'} aria-pressed={!picked.length} onClick={() => { setPick({}); setMore(false); }}>모두 <i>{found.length}</i></button>
        {facets.map((f) => (
          <span key={f.key} className="grp">
            {f.vals.map((x) => {
              const on = pick[f.key] === x.v, n = found.filter((y) => inScope(y, f.key, x.v) && picked.every(([k, v]) => k === f.key || inScope(y, k, v))).length;
              return <button key={x.v} type="button" className={on ? 'on' : ''} aria-pressed={on} disabled={!n && !on} onClick={() => choose(f.key, x.v)}>{x.name} <i>{n}</i></button>;
            })}
          </span>
        ))}
      </div>
    )}
    <div className="c-res" ref={wrap}>
      <div className="c-plab" aria-hidden="true">
        {labels.map((l, i) => <button key={l} className={page === i ? 'on' : ''} onClick={() => go(i)}>{i === 0 && page === 1 ? '← ' : ''}{l}{i === 2 && page === 1 ? ' →' : ''}</button>)}
      </div>
      <div className="c-dots" aria-hidden="true">{[0, 1, 2].map((i) => <i key={i} className={page === i ? 'on' : ''} />)}</div>

      <div className="c-pager" ref={pager} onScroll={onScroll}>
        <section className="c-col">
          <h3>법령·규정 <em>근거 {laws.length}건</em></h3>
          {laws.map((it) => card(it))}
          {(hidden > 0 || more) && <button type="button" className="c-more" onClick={() => setMore(!more)}>{more ? '접기' : `${hidden}건 더 보기`}</button>}
          {!laws.length && <p className="c-none">맞는 조문이 없습니다.</p>}
        </section>

        <section className="c-col c-midcol">
          <h3>요약 <em>조문 발췌</em></h3>
          <div className="c-mid" ref={mid}>
            <div className="c-mhd">검색어 <em>{q}</em></div>
            <h2>&ldquo;{q}&rdquo; 관련 요약</h2>
            <p className="c-hint">번호·알파벳을 누르면 근거 화면으로 갑니다 (PC는 마우스를 올리면 근거를 가리킵니다)</p>
            {tipFirst && tipSents}
            {said.map((x) => (
              <p key={x.key} className="c-sent">{tagOf(x) && <em className="c-stag">{tagOf(x)}</em>}{x.title}: {x.t}{badge(x.key)}</p>
            ))}
            {!tipFirst && tipSents}
            {!said.length && !sentences.length && <p className="c-sent">관련 근거를 찾지 못했습니다. 다른 말로 검색하거나 아래 메뉴로 좁혀 보세요.</p>}
            {(said.length > 0 || sentences.length > 0) && <AskBox q={q} linkKey={linkKey} loggedIn={loggedIn} shown={said.map((x) => x.key)} />}
            <h5>검색 좁혀 보기</h5>
            <div className="c-nar">
              <Link href={`/route?q=${encodeURIComponent(q)}`} className="c-nb navi"><b>job NAVI.</b><span>{narrow.route ? `${narrow.route.title} · 점검 ${narrow.route.steps}단계` : '상황으로 길찾기'}</span></Link>
              <Link href={!isSentence(q) ? `/dict?q=${encodeURIComponent(q)}` : narrow.terms[0] ? `/dict?q=${encodeURIComponent(narrow.terms[0])}` : '/dict'} className="c-nb dict"><b>open DICT.</b><span>{narrow.terms.length ? `관련 용어 ${narrow.terms.slice(0, 3).join('·')}` : '용어 사전에서 찾기'}</span></Link>
              <Link href={`/ai?q=${encodeURIComponent(q)}`} className="c-nb ai"><b>ask A.I.</b><span>이어서 더 묻기</span></Link>
            </div>
            <p className="c-note">※ 찾은 조문과 업무팁에서 발췌한 내용입니다. 정확한 기준은 원문을 확인하세요.</p>
          </div>
        </section>

        <section className="c-col">
          <h3>업무팁 <em>{tips.length}건</em></h3>
          {tips.map((it) => card(it))}
          {!tips.length && <p className="c-none">{loggedIn ? '관련 업무팁이 없습니다.' : '업무팁은 로그인하면 볼 수 있어요.'}</p>}
          {!loggedIn && <p className="c-none">로그인하면 공개 팁의 첨부 파일에서도 찾아요.</p>}
        </section>
      </div>

      {page !== 1 && (
        <button type="button" className="c-tosum" onClick={() => { go(1); setTimeout(() => mid.current?.scrollIntoView({ block: 'start', behavior: 'smooth' }), 350); }}>← 요약으로</button>
      )}
      {page === 1 && <>
        <button className="c-edge l" onClick={() => go(0)}>규정 {laws.length}</button>
        <button className="c-edge r" onClick={() => go(2)}>업무팁 {tips.length}</button>
      </>}

      {line && (
        <svg className="c-wires" width={line.w} height={line.h} aria-hidden="true">
          <path d={`M${line.x1},${line.y1} C${(line.x1 + line.x2) / 2},${line.y1} ${(line.x1 + line.x2) / 2},${line.y2} ${line.x2},${line.y2}`}
                className={line.left ? 'l' : 'r'} />
          <circle cx={line.x1} cy={line.y1} r="3.5" className={line.left ? 'l' : 'r'} />
          <circle cx={line.x2} cy={line.y2} r="10" className={line.left ? 'l' : 'r'} />
          <text x={line.x2} y={line.y2 + 4} textAnchor="middle">{line.label}</text>
        </svg>
      )}
    </div>
    </>
  );
}
