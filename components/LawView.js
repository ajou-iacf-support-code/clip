'use client';
import { tableCells } from '@/lib/clause';
import { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import BackBar from '@/components/BackBar';
import Highlight from '@/components/Highlight';
import { addRecentArt, addCopy } from '@/lib/clipstore';
import { fmtSize } from '@/lib/tipfiles';

const norm = (s) => s.replace(/\s+/g, '').toLowerCase();
function paraClass(t) {
  if (/^\[(전문개정|본조신설|제목개정|시행일|종전)/.test(t) || /^<(개정|신설)/.test(t)) return 'rev';
  if (/^(\d+\.|[가-하]\.|\d+\))/.test(t)) return 'sub';
  return '';
}

// 표 줄('| 칸 | 칸 |')을 표로 (^ 위 칸과 합침, < 왼쪽 칸과 합침)
const rowText = (t) => (t.startsWith('| ') ? t.replace(/^\| | \|$/g, '').split(' | ').map((c) => (c === '^' || c === '<' ? '' : c.replace(/↵/g, ' '))).join('\t') : t);
// 검색에서 찾은 내용(hits)에 형광펜 표시. 첫 번째 것에는 정합성을 적어 둠
const flat = (s) => String(s).replace(/[\s↵/·›]+/g, '');
function Hit({ on, first, match, children }) {
  if (!on) return children;
  return <span className="c-hit" data-first={first || undefined}>{first && match > 0 && <em className="c-hitm">정합성 {match}%</em>}{children}</span>;
}
function Table({ rows, terms, hits = [], match }) {
  const g = tableCells(rows);
  const hf = hits.map(flat);
  // 짧은 줄은 줄 전체를, 긴 칸은 맞은 문장만 표시
  const full = g.map((r) => [...r]);
  full.forEach((r, y) => r.forEach((c, x) => { if (c === '^') r[x] = (y && full[y - 1][x]) || ''; else if (c === '<') r[x] = ''; }));
  const rowHit = full.map((r) => (r.join('').length <= 240 ? hf.findIndex((h) => r.filter(Boolean).length > 1 && r.filter(Boolean).every((c) => h.includes(flat(c)))) : -1));
  const lineHit = (y, l, c) => (c.length > 25 && full[y].join('').length > 240 && flat(l).length >= 6 ? hf.findIndex((h) => h.includes(flat(l))) : -1);
  const span = (y, x) => {
    let c = 1, r = 1;
    while (g[y][x + c] === '<') c++;
    while (g[y + r]?.[x] === '^') r++;
    return { colSpan: c, rowSpan: r };
  };
  const head = g.length > 1 && g[0].every((c) => c.length <= 30);
  return (
    <div className="c-ltab"><table><tbody>
      {g.map((r, y) => (
        <tr key={y}>{r.map((c, x) => {
          // 위·왼쪽에 합칠 칸이 없으면 빈 칸으로
          if ((c === '^' && y) || (c === '<' && x)) return null;
          const T = head && !y ? 'th' : 'td';
          return <T key={x} {...span(y, x)} className={c.length > 24 ? 'w' : undefined}>{(c === '^' || c === '<' ? '' : c).split('↵').map((l, i) => { const h = rowHit[y] >= 0 ? rowHit[y] : lineHit(y, l, c); return <div key={i}><Hit on={h >= 0 && l} first={h === 0 && (rowHit[y] < 0 || (!x && !i))} match={match}><Highlight text={l} terms={terms} /></Hit></div>; })}</T>;
        })}</tr>
      ))}
    </tbody></table></div>
  );
}
function Para({ t, terms, hits, match }) {
  const k = hits.findIndex((h) => t.includes(h));
  if (k < 0) return <Highlight text={t} terms={terms} />;
  const at = t.indexOf(hits[k]), end = at + hits[k].length;
  return <>{at > 0 && <Para t={t.slice(0, at)} terms={terms} hits={hits.filter((_, i) => i !== k)} match={0} />}<Hit on first={k === 0} match={match}><Highlight text={t.slice(at, end)} terms={terms} /></Hit>{end < t.length && <Highlight text={t.slice(end)} terms={terms} />}</>;
}
function LawText({ text, terms, hits = [], match }) {
  const out = [];
  for (const t of text) {
    const last = out[out.length - 1];
    if (!t.startsWith('| ')) out.push(t);
    else if (Array.isArray(last) && last[0].split(' | ').length === t.split(' | ').length) last.push(t);
    else out.push([t]);
  }
  return out.map((t, i) => (Array.isArray(t) ? <Table key={i} rows={t} terms={terms} hits={hits} match={match} />
    : <p key={i} className={paraClass(t)}><Para t={t} terms={terms} hits={hits} match={match} /></p>));
}

export default function LawView({ law, slug, q, hits = [], match = 0 }) {
  const [filter, setFilter] = useState('');
  const [active, setActive] = useState(slug || '');
  const [copied, setCopied] = useState('');
  // 왼쪽 목차가 가운데 조문을 따라감: 지금 읽는 조문을 목차에서 켜고, 그 자리가 보이게 목차를 굴림
  const [seen, setSeen] = useState(slug || '');
  const toc = useRef(null), hold = useRef(slug || '');   // hold: 방금 연(누른) 조문. 사람이 화면을 굴리면 풀림
  useEffect(() => {
    let raf = 0;
    const look = () => {
      raf = 0;
      if (hold.current) { setSeen(hold.current); return; }
      let cur = '';
      for (const el of document.querySelectorAll('.arts .art')) { if (el.getBoundingClientRect().top > 140) break; cur = el.id.slice(2); }
      setSeen(cur || law.articles[0]?.slug || '');
    };
    const onScroll = () => { raf ||= requestAnimationFrame(look); };
    const free = (e) => { if (!toc.current?.contains(e.target)) { hold.current = ''; onScroll(); } };
    const key = (e) => { if (/^(Arrow|Page|Home|End| )/.test(e.key) && e.target.tagName !== 'INPUT') free(e); };
    window.addEventListener('scroll', onScroll, { passive: true });
    window.addEventListener('wheel', free, { passive: true });
    window.addEventListener('touchmove', free, { passive: true });
    window.addEventListener('mousedown', free);
    window.addEventListener('keydown', key);
    return () => {
      cancelAnimationFrame(raf);
      window.removeEventListener('scroll', onScroll); window.removeEventListener('wheel', free); window.removeEventListener('touchmove', free);
      window.removeEventListener('mousedown', free); window.removeEventListener('keydown', key);
    };
  }, [law]);
  useEffect(() => {
    const box = toc.current, b = box?.querySelector('button.on');
    if (!b) return;
    const y = b.getBoundingClientRect().top - box.getBoundingClientRect().top;
    if (y < 70 || y + b.offsetHeight > box.clientHeight - 20) box.scrollTop += y - box.clientHeight / 2 + b.offsetHeight / 2;
  }, [seen]);
  const terms = (q || '').split(/\s+/).filter(Boolean);

  // 연 조문을 '최근 본 조문'에 남기기
  useEffect(() => {
    const a = law.articles.find((x) => x.slug === active);
    if (a) addRecentArt({ name: law.name, no: a.no, href: `/laws/${law.id}/${a.slug}` });
  }, [active, law]);

  useEffect(() => {
    if (!slug) return;
    const el = document.getElementById('a-' + slug);
    // 표시한 곳이 있으면 그 줄이 화면 가운데 오게
    const mark = el?.querySelector('[data-first]') || el?.querySelector('.c-hit');
    if (mark) mark.scrollIntoView({ block: 'center' }); else if (el) el.scrollIntoView({ block: 'start' });
  }, [slug]);

  const jump = (s) => {
    setActive(s); setSeen(s); hold.current = s;
    const el = document.getElementById('a-' + s);
    if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    history.replaceState(null, '', `/laws/${law.id}/${s}`);
  };

  const copy = (a) => {
    const txt = `${law.name} ${a.no}${a.title ? `(${a.title})` : ''}\n${a.text.map(rowText).join('\n')}`;
    addCopy(txt, 'art', `${law.short} ${a.no}`);
    navigator.clipboard?.writeText(txt).then(() => { setCopied(a.slug); setTimeout(() => setCopied(''), 1500); });
  };

  const idx = law.articles.findIndex((a) => a.slug === slug);
  const prev = idx > 0 ? law.articles[idx - 1] : null;
  const next = idx >= 0 && idx < law.articles.length - 1 ? law.articles[idx + 1] : null;

  let tocChap = '';
  let bodyChap = '';
  const fn = norm(filter);

  return (
    <>
      <div className="lawhead">
        <span style={{ fontSize: 12, fontWeight: 700, color: 'var(--pink2)' }}>{law.kind}</span>
        <h2>{law.name}</h2>
        <div className="meta">
          <span>약칭 <b>{law.short}</b></span><span>시행 <b>{law.enforced}</b></span>
          {law.number && <span><b>{law.number}</b></span>}{law.revision && !String(law.number || '').includes(law.revision) && <span><b>{law.revision}</b></span>}{law.dept && <span>소관 <b>{law.dept}</b></span>}
          {law.site && <a className="c-lfile" href={law.site} target="_blank" rel="noreferrer">{law.category === '학교' ? '규정 사이트' : '국가법령정보센터'}에서 보기</a>}
          {law.file && <a className="c-lfile" href={`/api/lawfile?id=${law.id}`}>원본 받기 · {law.file.n.split('.').pop().toUpperCase()} {fmtSize(law.file.s)}</a>}
        </div>
        <div className="warn">이 원문은 시행 {law.enforced} 기준입니다. 업무에 쓰기 전에 {law.category === '학교' ? '아주대학교 규정집(rules.ajou.ac.kr)' : '국가법령정보센터(law.go.kr)'}에서 최신 개정 여부를 확인하세요.</div>
      </div>
      {(prev || next) && (
        <div className="artnav c-artnav" style={{ marginBottom: 14 }}>
          {prev ? <Link className="c-an-p" href={`/laws/${law.id}/${prev.slug}`}>← {prev.no}<span className="c-an-t"> {prev.title}</span></Link> : <span className="c-an-p" />}
          <BackBar inline />
          {next ? <Link className="c-an-n" href={`/laws/${law.id}/${next.slug}`}>{next.no}<span className="c-an-t"> {next.title}</span> →</Link> : <span className="c-an-n" />}
        </div>
      )}
      <div className="lawbody">
        <aside className="toc" ref={toc}>
          <input value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="조문 찾기" placeholder="이 법령에서 찾기" />
          {law.articles.filter((a) => !fn || norm(a.no + a.title + a.text.join('')).includes(fn)).map((a) => {
            const head = a.chapter && a.chapter !== tocChap ? (tocChap = a.chapter) : null;
            return (
              <div key={a.slug}>
                {head && <div className="ch">{head}</div>}
                <button className={seen === a.slug ? 'on' : ''} aria-current={seen === a.slug ? 'location' : undefined} onClick={() => jump(a.slug)}>{a.no} {a.title}{a.note ? ` (${a.note.replace(' 조문', '')})` : ''}</button>
              </div>
            );
          })}
        </aside>
        <div className="arts">
          {law.articles.map((a) => {
            const head = a.chapter && a.chapter !== bodyChap ? (bodyChap = a.chapter) : null;
            return (
              <div key={a.slug}>
                {head && <div className="chap">{head}</div>}
                <article id={'a-' + a.slug} className={'art' + (active === a.slug ? ' on' : '')}>
                  <button className="copy" onClick={() => copy(a)}>{copied === a.slug ? '복사됨' : '복사'}</button>
                  <h3>
                    <Link href={`/laws/${law.id}/${a.slug}`}><span>{a.no}</span></Link>
                    <Highlight text={a.title} terms={terms} />
                    {a.note && <span className="note">{a.note}</span>}
                  </h3>
                  <LawText text={a.text} terms={terms} hits={a.slug === slug ? hits : []} match={match} />
                </article>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
