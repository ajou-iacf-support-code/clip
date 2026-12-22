'use client';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import UnknownWord from '@/components/UnknownWord';

const CONS = ['ㄱ','ㄴ','ㄷ','ㄹ','ㅁ','ㅂ','ㅅ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const EXTRA = [['EN', '영어로 시작'], ['NUM', '숫자로 시작'], ['RECENT', '최근 본 용어'], ['ALL', '전체']];
const KEY = 'clip-recent-terms';
const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// 용어 카드: 정의(원문) 2곳까지 + 제목에 이 단어가 들어간 조문 칩
function TermCard({ t: head, data, rank, onOpen }) {
  const [allDefs, setAllDefs] = useState(false);
  const [allArts, setAllArts] = useState(false);
  const t = { ...head, defs: data?.defs || [], arts: data?.arts || [] };
  const defs = allDefs ? t.defs : t.defs.slice(0, 2);
  const arts = allArts ? t.arts : t.arts.slice(0, 6);
  if (!data) {
    return (
      <div className="c-card c-tcard">
        <div className="c-term">{t.term}<span className="c-tb"><em className={t.type === 'def' ? 'def' : 'tit'}>{t.type === 'def' ? `정의 ${t.nd}곳` : '조문 제목'}</em></span></div>
        <div className="c-tskel" /><div className="c-tskel s" />
      </div>
    );
  }
  return (
    <div className="c-card c-tcard">
      <div className="c-term">{t.term}
        <span className="c-tb">
          {rank && <small>검색 {rank}위</small>}
          <em className={t.type === 'def' ? 'def' : 'tit'}>{t.type === 'def' ? `정의 ${t.defs.length}곳` : '조문 제목'}</em>
        </span>
      </div>
      {defs.map((d, i) => (
        <div key={i} className={`c-def ${d.group}`}>
          <Link href={d.href} onClick={onOpen}>{d.short} {d.no}</Link>
          {d.text.split('\n').map((x, j) => <p key={j}>{x}</p>)}
        </div>
      ))}
      {t.defs.length > 2 && <button type="button" className="c-tmore" onClick={() => setAllDefs(!allDefs)}>{allDefs ? '접기' : `+ ${t.defs.length - 2}곳 더 보기 (${t.defs.slice(2).map((d) => d.short).join(', ')})`}</button>}
      {t.arts.length > 0 && <>
        <div className="c-tl">{t.type === 'def' ? '이 단어가 제목에 들어간 조문' : '제목에 이 단어가 들어간 조문'}</div>
        <div className="c-tchips">
          {arts.map((a) => <Link key={a.href} href={a.href} onClick={onOpen} className={a.group} title={`${a.short} ${a.no} ${a.title}`}>{a.short} {a.no} <small>{a.title}</small></Link>)}
          {t.arts.length > 6 && <button type="button" onClick={() => setAllArts(!allArts)}>{allArts ? '접기' : `+${t.arts.length - 6}`}</button>}
          {allArts && t.na > t.arts.length && <span className="c-tnote">외 {t.na - t.arts.length}개 조문</span>}
        </div>
      </>}
    </div>
  );
}

// open DICT.: 초성 상자 + 자주 찾는 단어 + 용어 카드
export default function DictView({ terms, hot, firstCards = {} }) {
  const [sel, setSel] = useState({ cho: 'ALL' });
  const [text, setText] = useState('');
  // 주소에 ?q=단어 가 있으면 그 단어로 (페이지는 미리 만들어 두므로 브라우저에서 읽음)
  useEffect(() => {
    const q = new URLSearchParams(location.search).get('q')?.trim();
    if (q) { setText(q); setSel({ word: q }); }
  }, []);
  const [recent, setRecent] = useState([]);
  const [shown, setShown] = useState(60);
  useEffect(() => { setShown(60); }, [sel]);
  const [cards, setCards] = useState(firstCards);   // 단어 → 정의·조문 (가져온 것만)
  const asked = useRef(new Set(Object.keys(firstCards)));
  useEffect(() => { try { setRecent(JSON.parse(localStorage.getItem(KEY) || '[]')); } catch { /* 저장소를 못 쓰는 환경 */ } }, []);
  const remember = (term) => {
    const next = [term, ...recent.filter((x) => x !== term)].slice(0, 12);
    setRecent(next);
    try { localStorage.setItem(KEY, JSON.stringify(next)); } catch { /* 무시 */ }
  };

  const rank = Object.fromEntries(hot.map((h, i) => [h.term, i + 1]));
  let list, head;
  if (sel.word) {
    const w = norm(sel.word);
    list = terms.filter((t) => norm(t.term).includes(w) || w.includes(norm(t.term)));
    // 똑같은 단어 → 그 단어로 시작 → 정의 있는 것 순으로
    const score = (t) => (norm(t.term) === w ? 0 : norm(t.term).startsWith(w) ? 1 : 2) * 2 + (t.type === 'def' ? 0 : 1);
    list = [...list].sort((a, b) => score(a) - score(b));
    head = { big: '🔎', text: `“${sel.word}” 관련 용어` };
  } else if (sel.cho === 'ALL') { list = terms; head = { big: '전', text: '전체 용어' }; }
  else if (sel.cho === 'RECENT') { list = recent.map((r) => terms.find((t) => t.term === r)).filter(Boolean); head = { big: '최', text: '최근 본 용어' }; }
  else {
    list = terms.filter((t) => t.ini === sel.cho);
    const name = { EN: '영어로 시작하는 용어', NUM: '숫자로 시작하는 용어' }[sel.cho] || `${sel.cho}으로 시작하는 용어`;
    head = { big: sel.cho === 'EN' ? 'A' : sel.cho === 'NUM' ? '1' : sel.cho, text: name };
  }

  // 화면에 보이는 카드의 내용만 가져옵니다
  const want = list.slice(0, shown).map((t) => t.term).filter((w) => !asked.current.has(w));
  const wantKey = want.join('\n');
  useEffect(() => {
    if (!want.length) return;
    want.forEach((w) => asked.current.add(w));
    for (let i = 0; i < want.length; i += 80) {
      fetch('/api/dict', { method: 'POST', headers: { 'content-type': 'application/json' }, body: JSON.stringify({ terms: want.slice(i, i + 80) }) })
        .then((r) => r.json()).then((j) => setCards((c) => ({ ...c, ...j.cards })))
        .catch(() => want.slice(i, i + 80).forEach((w) => asked.current.delete(w)));
    }
  }, [wantKey]); // eslint-disable-line react-hooks/exhaustive-deps

  return (
    <>
      <form className="sbar c-sbar" onSubmit={(e) => { e.preventDefault(); if (text.trim()) setSel({ word: text.trim() }); }}>
        <input value={text} onChange={(e) => setText(e.target.value)} aria-label="용어 검색" placeholder="용어를 직접 검색해 보세요" />
        <button>찾기</button>
      </form>
      <div className="c-board">
        <div className="c-g7">
          {CONS.map((c) => <button key={c} className={`c-kc${sel.cho === c ? ' on' : ''}`} onClick={() => setSel({ cho: c })}>{c}</button>)}
        </div>
        <div className="c-g4">
          {EXTRA.map(([k, l]) => <button key={k} className={`c-kc s${sel.cho === k ? ' on' : ''}`} onClick={() => setSel({ cho: k })}>{l}</button>)}
        </div>
        <div className="c-hot">
          <h4>자주 찾는 단어<em>{hot.some((h) => h.n) ? '검색 빈도순' : '예시'}</em></h4>
          {hot.map((h, i) => (
            <button key={h.term} className={`c-hchip s${i < 2 ? 1 : i < 5 ? 2 : 3}${sel.word === h.term ? ' on' : ''}`}
                    onClick={() => { setText(h.term); setSel({ word: h.term }); }}>{h.term}</button>
          ))}
        </div>
      </div>

      <div className="c-dres">
        <h2><span className="c-big">{head.big}</span>{head.text} <small>{list.length}개</small></h2>
        <div className="c-cards">
          {list.slice(0, shown).map((t) => <TermCard key={t.term} t={t} data={cards[t.term]} rank={rank[t.term]} onOpen={() => remember(t.term)} />)}
        </div>
        {list.length > shown && <button type="button" className="c-dmore" onClick={() => setShown(shown + 60)}>용어 더 보기 ({list.length - shown}개 남음)</button>}
        {!list.length && (sel.word
          ? <div className="c-cards"><UnknownWord word={sel.word} onPick={(t) => { setText(t); setSel({ word: t }); }} /></div>
          : <p className="c-none">해당하는 용어가 아직 없습니다.</p>)}
      </div>
      <p className="c-note">※ 용어는 올라온 법령·규정의 정의 조문과 조문 제목에서 자동으로 모은 것입니다. 정의는 원문 그대로입니다. 자주 찾는 단어는 통합 검색에 입력된 검색어(사용자 정보 없이 검색어만)로 순위를 정합니다. 정확한 기준은 원문을 확인하세요.</p>
    </>
  );
}
