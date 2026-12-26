'use client';
import { Fragment, useEffect, useRef, useState } from 'react';
import Link from 'next/link';

import { looksLikeQuestion } from '@/lib/aiq';
import { tellCited } from '@/lib/cited';

// 근거를 눌렀을 때 갈 곳: 조문 또는 사례집
export const srcHref = (s) => (s.law === 'case' ? `/cases/${s.slug}` : s.law === 'trust' ? `/files/${s.slug}` : `/laws/${s.law}/${s.slug}`);

// 답변 글에서 [3] → 근거 조문 칩, **굵게** → 굵은 글자
export function Rich({ text, sources }) {
  const byN = Object.fromEntries(sources.map((s) => [s.n, s]));
  return text.split(/\n{1,}/).filter((p) => p.trim()).map((p, pi) => (
    <p key={pi}>
      {p.split(/(\[\d+(?:\s*,\s*\d+)*\]|\*\*[^*]+\*\*)/g).map((part, i) => {
        const c = part.match(/^\[(\d+(?:\s*,\s*\d+)*)\]$/);
        if (c) {
          return c[1].split(/\s*,\s*/).map((n) => {
            const s = byN[Number(n)];
            return s
              ? <Link key={`${i}-${n}`} href={srcHref(s)} className="ai-cite" title={s.title}>{s.short} {s.no}</Link>
              : null;
          });
        }
        if (/^\*\*[^*]+\*\*$/.test(part)) return <b key={i}>{part.slice(2, -2)}</b>;
        return <Fragment key={i}>{part}</Fragment>;
      })}
    </p>
  ));
}

export const splitFollow = (all) => {
  const raw = all.split('<<근거>>')[0].replace(/<<?근?거?>?$/, '');
  const i = raw.indexOf('<<추가질문>>');
  if (i < 0) return { text: raw.replace(/<<?추?가?질?문?>?>?$/, ''), follow: [] };
  return { text: raw.slice(0, i).trim(), follow: raw.slice(i + 8).split('|').map((x) => x.trim()).filter(Boolean).slice(0, 3) };
};

// 답변 안에서 실제로 인용한 조문 (인용이 없으면 위에서부터 4개)
export const citedOf = (text, sources) => {
  const ns = new Set([...text.matchAll(/\[(\d+(?:\s*,\s*\d+)*)\]/g)].flatMap((m) => m[1].split(/\s*,\s*/).map(Number)));
  const list = sources.filter((s) => ns.has(s.n));
  return list.length ? list : sources.slice(0, 4);
};

// 근거로 짚은 항이 하나뿐인 조문은 항까지 적음 (왼쪽 카드의 조문 번호와 같게)
const withPins = (sources, pins) => (pins?.length ? sources.map((s) => {
  const at = [...new Set(pins.filter((p) => p.law === s.law && p.slug === s.slug).map((p) => p.at).filter(Boolean))];
  return at.length === 1 ? { ...s, no: `${s.no} ${at[0]}` } : s;
}) : sources);

export default function AiAnswer({ q = '', loggedIn, enabled, auto = false, standalone = false, initialTurns = null }) {
  // initialTurns: 지난 질문에서 '이어서 묻기'로 온 경우 그 대화를 먼저 보여 줌
  const [turns, setTurns] = useState(() => (initialTurns || []).map((t) => ({ q: t.q, raw: t.a, sources: t.sources || [], status: 'done' })));   // { q, raw, sources, status: 'wait'|'stream'|'done'|'error', error }
  const [left, setLeft] = useState(null);
  const [input, setInput] = useState('');
  const busy = turns.some((t) => t.status === 'wait' || t.status === 'stream');
  const started = useRef(false);
  const endRef = useRef(null);

  const ask = async (question) => {
    question = question.trim();
    if (!question || busy) return;
    const history = turns.filter((t) => t.status === 'done').map((t) => ({ q: t.q, a: splitFollow(t.raw).text }));
    const idx = turns.length;
    const patch = (p) => setTurns((ts) => ts.map((t, i) => (i === idx ? { ...t, ...p } : t)));
    setTurns((ts) => [...ts, { q: question, raw: '', sources: [], status: 'wait' }]);
    setInput('');
    try {
      const res = await fetch('/api/ask', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ question, history }) });
      if (!res.ok || !res.body) {
        const j = await res.json().catch(() => ({}));
        patch({ status: 'error', error: j.error || 'AI 답변을 받지 못했어요.' });
        return;
      }
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let head = null, buf = '', raw = '';
      for (;;) {
        const { value, done } = await reader.read();
        if (done) break;
        const chunk = dec.decode(value, { stream: true });
        if (!head) {
          buf += chunk;
          const i = buf.indexOf('\n');
          if (i < 0) continue;
          head = JSON.parse(buf.slice(0, i));
          setLeft(head.remaining);
          raw = buf.slice(i + 1);
          patch({ sources: head.sources || [], raw, status: 'stream' });
        } else {
          raw += chunk;
          patch({ raw });
        }
      }
      const bad = raw.indexOf('<<오류>>');
      if (bad >= 0) patch({ status: 'error', error: raw.slice(bad + 6).trim() || 'AI 답변을 받지 못했어요.' });
      else if (!raw.trim()) patch({ status: 'error', error: 'AI 답변을 받지 못했어요. 다시 시도해 주세요.' });
      else {
        const [text, tail] = raw.split('<<근거>>');
        let pins = [];
        try { pins = tail ? JSON.parse(tail) : []; } catch { /* 덜 온 경우 */ }
        patch({ raw: text, pins, status: 'done' });
      }
    } catch {
      patch({ status: 'error', error: '연결이 끊겼어요. 다시 시도해 주세요.' });
    }
  };

  // 첫 답이 근거로 든 항·호를 아래 결과의 왼쪽 카드에 알려 줍니다
  const pins = !standalone && turns[0]?.status === 'done' ? turns[0].pins : null;
  useEffect(() => { if (pins?.length) tellCited(q, pins); }, [pins, q]);

  // 받은 답은 이 탭에 저장해 두고, 근거를 보고 돌아왔을 때 다시 묻지 않고 보여 줍니다 (횟수 절약)
  const cacheKey = `clip:ai:${standalone ? 'ai' : 's'}:${initialTurns?.length ? `from${initialTurns[0].id}` : q}`;
  useEffect(() => {
    if (started.current || !loggedIn || !enabled) return;
    started.current = true;
    if (initialTurns?.length) return;
    try {
      const c = JSON.parse(sessionStorage.getItem(cacheKey) || 'null');
      if (c?.turns?.length) { setTurns(c.turns); setLeft(c.left ?? null); return; }
    } catch {}
    if (auto && q) ask(q);
  }, []); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => {
    if (!turns.length || busy) return;
    try { sessionStorage.setItem(cacheKey, JSON.stringify({ turns: turns.filter((t) => t.status === 'done'), left })); } catch {}
  }, [turns, busy, left]); // eslint-disable-line react-hooks/exhaustive-deps
  useEffect(() => { if (turns.length > 1) endRef.current?.scrollIntoView({ block: 'nearest', behavior: 'smooth' }); }, [turns.length]);

  // ── 쓸 수 없는 경우 ──
  if (!loggedIn || !enabled) {
    if (!standalone && !looksLikeQuestion(q)) return null;
    return (
      <div className="ai-card off">
        <div className="ai-hd"><b>AI 요약</b><span className="ai-badge">{enabled ? '로그인 필요' : '준비 중'}</span></div>
        <p className="ai-off">{enabled
          ? <>로그인하면 올라온 규정을 근거로 AI가 답을 정리해 드려요. <Link href={`/login?next=${encodeURIComponent(standalone ? '/ai' : `/search?q=${encodeURIComponent(q)}`)}`}>로그인 →</Link></>
          : 'AI 답변은 준비 중이에요. 아래 찾은 조문에서 근거를 확인해 주세요.'}</p>
      </div>
    );
  }

  const first = standalone ? null : turns[0];
  const rest = standalone ? turns : turns.slice(1);
  const lastDone = [...turns].reverse().find((t) => t.status === 'done');
  const follow = lastDone ? splitFollow(lastDone.raw).follow : [];

  const AnswerBody = ({ t }) => {
    if (t.status === 'wait' || (t.status === 'stream' && (!t.raw.trim() || t.raw.startsWith('<<')))) return <p className="ai-wait"><span className="ai-dot" />관련 조문을 찾아 답을 쓰는 중…</p>;
    if (t.status === 'error') return <p className="ai-err">{t.error}</p>;
    const { text } = splitFollow(t.raw);
    return <div className="ai-ans"><Rich text={text} sources={withPins(t.sources, t.pins)} />{t.status === 'stream' && <span className="ai-caret" />}</div>;
  };

  return (
    <>
      {!standalone && (
        first ? (
          <div className="ai-card">
            <div className="ai-hd"><b>AI 요약</b><span className="ai-badge">올라온 규정 기준</span>
              {first.status === 'done' && <small>근거 {citedOf(splitFollow(first.raw).text, first.sources).length}개에서 답했어요</small>}</div>
            <AnswerBody t={first} />
            {first.status === 'done' && first.sources.length > 0 && (
              <div className="ai-src"><div className="ai-l">근거 (누르면 원문으로 이동)</div>
                <div className="ai-chips">{citedOf(splitFollow(first.raw).text, withPins(first.sources, first.pins)).map((s) => (
                  <Link key={s.n} href={srcHref(s)}>{s.short} {s.no}{s.title && <em>{s.title}</em>}</Link>))}</div></div>
            )}
            <div className="ai-warn">※ AI 답은 틀릴 수 있어요. 근거 조문 원문을 꼭 확인하세요.</div>
          </div>
        ) : (
          <div className="ai-card slim">
            <div className="ai-hd"><b>AI 요약</b><span className="ai-badge">올라온 규정 기준</span></div>
            <button type="button" className="ai-go" onClick={() => ask(q)}>이 검색어로 AI 요약 보기</button>
          </div>
        )
      )}

      {(standalone || first) && (
        <div className="ai-box">
          <div className="ai-hd"><b>ask A.I.</b><span className="ai-badge">{standalone ? '규정에게 묻기' : '이어서 묻기'}</span>
            {left != null && <small>오늘 {left}회 남음</small>}</div>
          {rest.map((t, i) => (
            <div key={i}>
              <div className="ai-q"><span>{t.q}</span></div>
              <div className="ai-a"><div className="ai-bub"><AnswerBody t={t} />
                {t.status === 'done' && standalone && t.sources.length > 0 && (
                  <div className="ai-chips sm">{citedOf(splitFollow(t.raw).text, withPins(t.sources, t.pins)).map((s) => (
                    <Link key={s.n} href={srcHref(s)}>{s.short} {s.no}</Link>))}</div>
                )}</div></div>
            </div>
          ))}
          {!busy && follow.length > 0 && (
            <div className="ai-sug">{follow.map((f) => <button type="button" key={f} onClick={() => ask(f)}>{f}</button>)}</div>
          )}
          <form className="ai-in" onSubmit={(e) => { e.preventDefault(); ask(input); }}>
            <input value={input} onChange={(e) => setInput(e.target.value)} maxLength={500} enterKeyHint="send"
              placeholder={standalone && !turns.length ? '규정에 대해 물어보세요 (예: 학생연구자 인건비 기준은?)' : '위 답변에 이어서 물어보세요…'} />
            <button disabled={busy || !input.trim()}>{busy ? '답변 중' : '보내기'}</button>
          </form>
          <div ref={endRef} />
        </div>
      )}
    </>
  );
}
