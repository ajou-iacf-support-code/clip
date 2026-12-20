'use client';
import { useEffect, useState, useTransition } from 'react';
import Link from 'next/link';
import { LockIcon, PeopleIcon } from '@/components/Icons';
import { saveTipAction } from '@/app/tips/actions';
import TipFiles from '@/components/TipFiles';
import { MAX_FILES } from '@/lib/tipfiles';

// 팁 쓰기·고치기 화면
// tip: 고칠 때 기존 내용 / refInfo: { 'travel/16': '여비규정 제16조' }
export default function TipForm({ tip, refInfo = {}, fileKey }) {
  const [title, setTitle] = useState(tip?.title || '');
  const [body, setBody] = useState(tip?.body || '');
  const [refs, setRefs] = useState(tip?.refs || []);
  const [labels, setLabels] = useState(refInfo);
  const [tags, setTags] = useState(tip?.tags || []);
  const [tagIn, setTagIn] = useState('');
  const [vis, setVis] = useState(tip?.visibility || 'me');
  const [files, setFiles] = useState(() => (tip?.files || []).map((f, i) => ({ ...f, id: 'old' + i, st: 'done' })));
  const [find, setFind] = useState(false);
  const [q, setQ] = useState('');
  const [hits, setHits] = useState([]);
  const [err, setErr] = useState('');
  const [busy, start] = useTransition();

  // 조문 찾기 (입력을 멈추면 검색)
  useEffect(() => {
    if (!find || !q.trim()) { setHits([]); return; }
    const t = setTimeout(() => {
      fetch('/api/arts?q=' + encodeURIComponent(q.trim())).then((r) => r.json()).then(setHits).catch(() => setHits([]));
    }, 250);
    return () => clearTimeout(t);
  }, [q, find]);

  const addRef = (h) => {
    if (!refs.includes(h.key)) setRefs([...refs, h.key]);
    setLabels({ ...labels, [h.key]: h.label });
    setFind(false); setQ(''); setHits([]);
  };
  const addTag = () => {
    const t = tagIn.replace(/^#/, '').trim();
    if (t && !tags.includes(t)) setTags([...tags, t]);
    setTagIn('');
  };
  const save = () => {
    setErr('');
    if (!title.trim()) { setErr('제목을 입력하세요.'); return; }
    if (files.some((f) => f.st === 'up')) { setErr('파일을 올리는 중이에요. 다 올라간 뒤 저장해 주세요.'); return; }
    const done = files.filter((f) => f.st === 'done' && f.p).map(({ p, n, s }) => ({ p, n, s }));
    start(async () => {
      const r = await saveTipAction({ id: tip?.id, title, body, refs, tags, visibility: vis, files: done });
      if (r?.error) setErr(r.error);
    });
  };

  return (
    <div className="c-tform">
      <div className="c-tf"><label htmlFor="t-title">제목</label>
        <input id="t-title" className="c-tin" value={title} maxLength={120} onChange={(e) => setTitle(e.target.value)} placeholder="예: 숙박비 상한 초과 시 사유서 받는 법" />
      </div>
      <div className="c-tf"><label htmlFor="t-body">내용</label>
        <textarea id="t-body" className="c-tin c-tta" value={body} maxLength={4000} onChange={(e) => setBody(e.target.value)} placeholder="업무하며 알게 된 요령, 주의할 점, 순서 등을 적어 주세요." />
      </div>
      <div className="c-tf"><label>첨부 자료 <span>(한글·PDF·PPT·엑셀·이미지 등, 파일당 10MB, 최대 {MAX_FILES}개)</span></label>
        <TipFiles fileKey={fileKey} files={files} setFiles={setFiles} />
      </div>
      <div className="c-tf"><label>관련 조문 <span>(검색해서 연결)</span></label>
        <div className="c-tchips">
          {refs.map((k, i) => (
            <span key={k} className="c-hch"><i>{i + 1}</i>{labels[k] || k}
              <button type="button" className="c-tx" onClick={() => setRefs(refs.filter((x) => x !== k))} aria-label="연결 빼기">×</button>
            </span>
          ))}
          {!find && <button type="button" className="c-tadd" onClick={() => setFind(true)}>+ 조문 찾아 연결</button>}
        </div>
        {find && (
          <div className="c-tfind">
            <input autoFocus className="c-tin" value={q} onChange={(e) => setQ(e.target.value)} placeholder="법령·조문·단어 (예: 숙박비, 여비규정 16)" />
            <button type="button" className="c-tbtn" onClick={() => { setFind(false); setQ(''); }}>닫기</button>
            {hits.length > 0 && (
              <div className="c-thits">
                {hits.map((h) => (
                  <button type="button" key={h.key} onClick={() => addRef(h)}><b>{h.label}</b> {h.title}</button>
                ))}
              </div>
            )}
            {q.trim() && hits.length === 0 && <p className="c-none">찾는 조문이 없어요.</p>}
          </div>
        )}
      </div>
      <div className="c-tf"><label htmlFor="t-tag">업무영역 태그</label>
        <div className="c-tchips c-ttags">
          {tags.map((t) => (
            <span key={t}>#{t}<button type="button" className="c-tx" onClick={() => setTags(tags.filter((x) => x !== t))} aria-label="태그 빼기">×</button></span>
          ))}
          <input id="t-tag" className="c-ttagin" value={tagIn} onChange={(e) => setTagIn(e.target.value)}
            onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ',') { e.preventDefault(); addTag(); } }}
            onBlur={addTag} placeholder="+ 태그 (Enter)" />
        </div>
      </div>
      <div className="c-tf"><label>공개 범위</label>
        <div className="c-tradio">
          <button type="button" className={vis === 'me' ? 'on' : ''} onClick={() => setVis('me')}><b><LockIcon /> 나만 보기</b>내 검색 결과와 my TIP에만 보입니다. 첨부 파일도 나만 받을 수 있어요.</button>
          <button type="button" className={vis === 'pub' ? 'on' : ''} onClick={() => setVis('pub')}><b><PeopleIcon /> 공개</b>모든 사용자의 통합검색 업무팁 칸에 작성자 이름과 함께 나옵니다. 첨부 파일은 로그인한 사람이 받을 수 있어요.</button>
        </div>
      </div>
      {err && <p className="c-terr">{err}</p>}
      <div className="c-tact">
        <Link href="/tips" className="no">취소</Link>
        <button className="ok" onClick={save} disabled={busy || files.some((f) => f.st === 'up')}>{busy ? '저장 중…' : files.some((f) => f.st === 'up') ? '올리는 중…' : '저장'}</button>
      </div>
    </div>
  );
}
