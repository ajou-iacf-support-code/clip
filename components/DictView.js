'use client';
import { useEffect, useState } from 'react';
import Link from 'next/link';

const CONS = ['ㄱ','ㄴ','ㄷ','ㄹ','ㅁ','ㅂ','ㅅ','ㅇ','ㅈ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const EXTRA = [['EN', '영어로 시작'], ['NUM', '숫자로 시작'], ['RECENT', '최근 본 용어'], ['ALL', '전체']];
const KEY = 'clip-recent-terms';
const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// open DICT.: 초성 상자 + 자주 찾는 단어 + 용어 카드
export default function DictView({ terms, hot, initialQ }) {
  const [sel, setSel] = useState(initialQ ? { word: initialQ } : { cho: 'ALL' });
  const [text, setText] = useState(initialQ || '');
  const [recent, setRecent] = useState([]);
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
    head = { big: '🔎', text: `“${sel.word}” 관련 용어` };
  } else if (sel.cho === 'ALL') { list = terms; head = { big: '전', text: '전체 용어' }; }
  else if (sel.cho === 'RECENT') { list = recent.map((r) => terms.find((t) => t.term === r)).filter(Boolean); head = { big: '최', text: '최근 본 용어' }; }
  else {
    list = terms.filter((t) => t.ini === sel.cho);
    const name = { EN: '영어로 시작하는 용어', NUM: '숫자로 시작하는 용어' }[sel.cho] || `${sel.cho}으로 시작하는 용어`;
    head = { big: sel.cho === 'EN' ? 'A' : sel.cho === 'NUM' ? '1' : sel.cho, text: name };
  }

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
          {list.map((t) => (
            <div key={t.term} className="c-card">
              <div className="c-term">{t.term}{rank[t.term] && <small>검색 {rank[t.term]}위</small>}</div>
              {[...new Set(t.refs.map((r) => r.kind))].map((k) => <span key={k} className={`c-k ${k === '법령' ? 'law' : 'rule'}`}>{k}</span>)}
              {t.refs.map((r) => (
                <Link key={r.href} href={r.href} className="c-ln" onClick={() => remember(t.term)}>{r.title}<small>{r.sub}</small></Link>
              ))}
            </div>
          ))}
          <div className="c-card dash"><div className="c-term" style={{ color: 'var(--sub)' }}>판례</div><p>관련 판례는 법제처 API 연동 후 표시됩니다</p></div>
        </div>
        {!list.length && <p className="c-none">해당하는 용어가 아직 없습니다.</p>}
      </div>
      <p className="c-note">※ 용어 목록은 예시입니다. 자주 찾는 단어는 통합 검색에 입력된 검색어(사용자 정보 없이 검색어만)로 순위를 정합니다. 정확한 기준은 원문을 확인하세요.</p>
    </>
  );
}
