'use client';
import { useEffect, useState } from 'react';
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

export default function LawView({ law, slug, q }) {
  const [filter, setFilter] = useState('');
  const [active, setActive] = useState(slug || '');
  const [copied, setCopied] = useState('');
  const terms = (q || '').split(/\s+/).filter(Boolean);

  // 연 조문을 '최근 본 조문'에 남기기
  useEffect(() => {
    const a = law.articles.find((x) => x.slug === active);
    if (a) addRecentArt({ name: law.name, no: a.no, href: `/laws/${law.id}/${a.slug}` });
  }, [active, law]);

  useEffect(() => {
    if (!slug) return;
    const el = document.getElementById('a-' + slug);
    if (el) el.scrollIntoView({ block: 'start' });
  }, [slug]);

  const jump = (s) => {
    setActive(s);
    const el = document.getElementById('a-' + s);
    if (el) el.scrollIntoView({ block: 'start', behavior: 'smooth' });
    history.replaceState(null, '', `/laws/${law.id}/${s}`);
  };

  const copy = (a) => {
    const txt = `${law.name} ${a.no}${a.title ? `(${a.title})` : ''}\n${a.text.join('\n')}`;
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
        <aside className="toc">
          <input value={filter} onChange={(e) => setFilter(e.target.value)} aria-label="조문 찾기" placeholder="이 법령에서 찾기" />
          {law.articles.filter((a) => !fn || norm(a.no + a.title + a.text.join('')).includes(fn)).map((a) => {
            const head = a.chapter && a.chapter !== tocChap ? (tocChap = a.chapter) : null;
            return (
              <div key={a.slug}>
                {head && <div className="ch">{head}</div>}
                <button className={active === a.slug ? 'on' : ''} onClick={() => jump(a.slug)}>{a.no} {a.title}{a.note ? ` (${a.note.replace(' 조문', '')})` : ''}</button>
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
                  {a.text.map((t, i) => <p key={i} className={paraClass(t)}><Highlight text={t} terms={terms} /></p>)}
                </article>
              </div>
            );
          })}
        </div>
      </div>
    </>
  );
}
