'use client';
import { useRef, useState } from 'react';
import { uploadTipFile } from '@/lib/blobupload';
import { discardUploadAction } from '@/app/tips/actions';
import { ACCEPT, MAX_FILES, MAX_SIZE, allowedExt, extOf, fileKind, fmtSize } from '@/lib/tipfiles';

// 팁 쓰기 화면의 첨부 칸: 고르거나 끌어다 놓으면 바로 올라갑니다
// files: [{ id, p, n, s, st: 'up'|'done'|'err', pct, msg, fresh }]
export default function TipFiles({ fileKey, files, setFiles }) {
  const input = useRef(null);
  const [over, setOver] = useState(false);
  const [note, setNote] = useState('');

  const patch = (id, o) => setFiles((fs) => fs.map((f) => (f.id === id ? { ...f, ...o } : f)));

  const add = (list) => {
    setNote('');
    const room = MAX_FILES - files.filter((f) => f.st !== 'err').length;
    const picked = [...list];
    if (picked.length > room) setNote(`팁 하나에 ${MAX_FILES}개까지 올릴 수 있어요.`);
    picked.slice(0, Math.max(0, room)).forEach((file, i) => {
      const id = Date.now() + '-' + i + '-' + Math.random().toString(36).slice(2, 6);
      const row = { id, n: file.name, s: file.size, st: 'up', pct: 0, fresh: true };
      if (!allowedExt(file.name)) Object.assign(row, { st: 'err', msg: '올릴 수 없는 종류' });
      else if (file.size > MAX_SIZE) Object.assign(row, { st: 'err', msg: '10MB를 넘어요' });
      setFiles((fs) => [...fs, row]);
      if (row.st === 'err') return;
      uploadTipFile(file, `tips/${fileKey}/${Date.now()}${i}.${extOf(file.name)}`, (pct) => patch(id, { pct }))
        .then((p) => patch(id, { p, st: 'done' }))
        .catch(() => patch(id, { st: 'err', msg: '올리지 못했어요' }));
    });
  };

  const remove = (f) => {
    setFiles((fs) => fs.filter((x) => x.id !== f.id));
    if (f.fresh && f.p) discardUploadAction(f.p).catch(() => {});
  };

  return (
    <>
      <div
        className={'c-drop' + (over ? ' over' : '')}
        role="button" tabIndex={0}
        onClick={() => input.current?.click()}
        onKeyDown={(e) => { if (e.key === 'Enter' || e.key === ' ') { e.preventDefault(); input.current?.click(); } }}
        onDragOver={(e) => { e.preventDefault(); setOver(true); }}
        onDragLeave={() => setOver(false)}
        onDrop={(e) => { e.preventDefault(); setOver(false); add(e.dataTransfer.files); }}
      >
        <b>+ 파일 선택</b> 또는 여기로 끌어다 놓기
        <small>hwp · pdf · ppt · xlsx · docx · 이미지 · zip</small>
        <input ref={input} type="file" multiple accept={ACCEPT} hidden onChange={(e) => { add(e.target.files); e.target.value = ''; }} />
      </div>
      {note && <p className="c-terr">{note}</p>}
      {files.length > 0 && (
        <div className="c-flist">
          {files.map((f) => {
            const k = fileKind(f.n);
            return (
              <div key={f.id} className={'c-frow' + (f.st === 'err' ? ' err' : '')}>
                <span className={'c-fi ' + k.k}>{k.label}</span>
                <span className="nm" title={f.n}>{f.n}</span>
                <span className="sz">{f.st === 'up' ? `올리는 중 ${f.pct}%` : f.st === 'err' ? f.msg : fmtSize(f.s)}</span>
                <button type="button" className="x" onClick={() => remove(f)} aria-label="첨부 빼기">×</button>
                {f.st === 'up' && <div className="c-fbar"><i style={{ width: f.pct + '%' }} /></div>}
              </div>
            );
          })}
        </div>
      )}
    </>
  );
}
