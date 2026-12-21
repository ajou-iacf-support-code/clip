'use client';
import { useRef, useState } from 'react';
import Link from 'next/link';
import { upload } from '@vercel/blob/client';
import { CATEGORIES, MAX_LAW_SIZE, LAW_EXTS } from '@/lib/lawkinds';
import { fmtSize } from '@/lib/tipfiles';
import { previewLawAction, saveLawAction, discardLawUploadAction } from '@/app/admin/laws/actions';

const extOf = (n) => (String(n).match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
const FIELDS = [
  ['name', '규정 이름'], ['short', '짧은 이름'], ['enforced', '시행일'],
  ['number', '공포·문서번호'], ['revision', '개정 구분'], ['dept', '소관 부서']
];

export default function LawUploader({ fileKey }) {
  const [cat, setCat] = useState('학교');
  const [kind, setKind] = useState('정관');
  const [file, setFile] = useState(null);
  const [over, setOver] = useState(false);
  const [busy, setBusy] = useState('');
  const [err, setErr] = useState('');
  const [pv, setPv] = useState(null);
  const [form, setForm] = useState({});
  const [auto, setAuto] = useState({});
  const [done, setDone] = useState(null);
  const input = useRef(null);

  const kinds = CATEGORIES.find((c) => c.key === cat).kinds;
  const pickCat = (k) => { setCat(k); setKind(CATEGORIES.find((c) => c.key === k).kinds[0]); };
  const step = done ? 3 : pv ? 2 : 1;

  const pick = (f) => {
    setErr('');
    if (!f) return;
    if (!LAW_EXTS.includes(extOf(f.name))) return setErr('hwpx 또는 PDF 파일만 올릴 수 있어요. (옛 .hwp는 한글에서 hwpx로 저장 후 올려 주세요)');
    if (f.size > MAX_LAW_SIZE) return setErr('파일이 너무 커요. 30MB 이하로 올려 주세요.');
    setFile(f);
  };

  const preview = async () => {
    setErr('');
    if (!file) return setErr('파일을 먼저 골라 주세요.');
    try {
      setBusy('파일을 올리는 중…');
      const b = await upload(`laws/${fileKey}/${Date.now()}.${extOf(file.name)}`, file, {
        access: 'private', handleUploadUrl: '/api/lawfiles/upload', contentType: file.type || 'application/octet-stream'
      });
      setBusy('조문을 나누는 중…');
      const r = await previewLawAction({ pathname: b.pathname, filename: file.name });
      if (r.error) { setErr(r.error); return; }
      setPv({ ...r, pathname: b.pathname, filename: file.name, size: file.size });
      setForm(r.meta);
      setAuto(Object.fromEntries(FIELDS.map(([k]) => [k, Boolean(r.meta[k])])));
    } catch (e) {
      setErr('올리지 못했어요. 잠시 후 다시 해 주세요.');
    } finally { setBusy(''); }
  };

  const save = async () => {
    setErr('');
    if (!String(form.name || '').trim()) return setErr('규정 이름을 입력해 주세요.');
    setBusy('저장하는 중…');
    try {
      const r = await saveLawAction({ pathname: pv.pathname, filename: pv.filename, size: pv.size, kind, meta: form });
      if (r.error) setErr(r.error); else setDone(r);
    } catch { setErr('저장하지 못했어요. 잠시 후 다시 해 주세요.'); }
    finally { setBusy(''); }
  };

  const again = () => {
    if (pv?.pathname && !done) discardLawUploadAction(pv.pathname).catch(() => {});
    setPv(null); setDone(null); setFile(null); setErr(''); setForm({});
  };

  return (
    <div className="c-lu">
      <div className="c-lsteps">
        <i className={step === 1 ? 'on' : ''}>① 구분·종류·파일</i>
        <i className={step === 2 ? 'on' : ''}>② 미리보기 확인</i>
        <i className={step === 3 ? 'on' : ''}>③ 저장</i>
      </div>

      {step === 1 && (
        <>
          <div className="c-lbox">
            <p className="c-llab">구분</p>
            <div className="c-lseg">{CATEGORIES.map((c) => <button key={c.key} type="button" className={cat === c.key ? 'on' : ''} onClick={() => pickCat(c.key)}>{c.key}</button>)}</div>
            <p className="c-llab" style={{ marginTop: 16 }}>종류</p>
            <div className="c-lchips">{kinds.map((k) => <button key={k} type="button" className={kind === k ? 'on' : ''} onClick={() => setKind(k)}>{k}</button>)}</div>
          </div>
          <div className="c-lbox">
            <p className="c-llab">파일</p>
            <div
              className={'c-ldrop' + (over ? ' over' : '')} role="button" tabIndex={0}
              onClick={() => input.current?.click()}
              onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
              onDragOver={(e) => { e.preventDefault(); setOver(true); }} onDragLeave={() => setOver(false)}
              onDrop={(e) => { e.preventDefault(); setOver(false); pick(e.dataTransfer.files?.[0]); }}
            >
              {file
                ? <><b>{file.name}</b><small>{fmtSize(file.size)} · 다른 파일을 고르려면 다시 누르세요</small></>
                : <><b>여기로 파일을 끌어다 놓거나, 눌러서 고르세요</b><small>.hwpx · .pdf (글자가 들어 있는 PDF) · 30MB 이하 &nbsp;|&nbsp; 옛 .hwp는 한글에서 hwpx로 저장 후 올려 주세요</small></>}
              <input ref={input} type="file" accept=".hwpx,.pdf" hidden onChange={(e) => { pick(e.target.files?.[0]); e.target.value = ''; }} />
            </div>
          </div>
          {err && <p className="c-terr">{err}</p>}
          <div className="c-lbar"><button className="c-lbtn" onClick={preview} disabled={Boolean(busy)}>{busy || '올려서 미리보기'}</button></div>
        </>
      )}

      {step === 2 && pv && (
        <>
          <div className="c-lbox">
            <div className="c-lstat">
              <span>{cat} › {kind}</span><span>{pv.filename} · {fmtSize(pv.size)}</span>
              <span>{pv.chapterCount ? `${pv.chapterCount}개 장 · ` : ''}조문 {pv.articleCount}개{pv.hasAddenda ? ' · 부칙 있음' : ''}</span>
            </div>
            {pv.existing && <p className="c-lwarn">이미 올라와 있는 규정이에요(“{pv.existing.name}”). 저장하면 조문을 이 파일 내용으로 <b>바꿉니다(개정)</b>.</p>}
            {pv.warnings.map((w) => <p key={w} className="c-lnote">※ {w}</p>)}
            <div className="c-lgrid">
              {FIELDS.map(([k, label]) => (
                <label key={k}>
                  <span className="c-lt">{label}{auto[k] && <em>자동</em>}</span>
                  <input value={form[k] || ''} onChange={(e) => setForm({ ...form, [k]: e.target.value })} placeholder={form[k] ? '' : '비어 있음 · 직접 입력'} className={form[k] ? '' : 'empty'} />
                </label>
              ))}
            </div>
          </div>
          <div className="c-lbox">
            <p className="c-llab">조문 미리보기 (앞부분)</p>
            {pv.sample.map((a, i) => (
              <div key={a.no}>
                {a.chapter && a.chapter !== pv.sample[i - 1]?.chapter && <div className="c-lch">{a.chapter}</div>}
                <div className="c-la"><b>{a.no}</b>{a.title && `(${a.title})`}<p>{a.text}</p></div>
              </div>
            ))}
            <p className="c-lnote">{pv.articleCount > pv.sample.length ? `… 외 ${pv.articleCount - pv.sample.length}개 조문 · ` : ''}부칙·별표는 본문 끝에 텍스트로 붙습니다.</p>
          </div>
          {err && <p className="c-terr">{err}</p>}
          <div className="c-lbar">
            <button className="c-lbtn g" onClick={again} disabled={Boolean(busy)}>다시 올리기</button>
            <button className="c-lbtn" onClick={save} disabled={Boolean(busy)}>{busy || (pv.existing ? '덮어쓰고 반영' : '저장하고 반영')}</button>
          </div>
        </>
      )}

      {step === 3 && done && (
        <div className="c-lbox c-ldone">
          <b>{done.replaced ? '규정을 바꿨어요.' : '규정을 올렸어요.'}</b>
          <p>조문 {done.count}개가 법령 원문과 통합검색에 반영됐어요.</p>
          <div className="c-lbar" style={{ justifyContent: 'flex-start' }}>
            <Link href={`/laws/${done.id}`} className="c-lbtn">법령 원문에서 보기</Link>
            <button className="c-lbtn g" onClick={again}>하나 더 올리기</button>
          </div>
        </div>
      )}
    </div>
  );
}
