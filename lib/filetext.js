// 공개 팁의 첨부 파일에서 글자를 뽑아 저장해 두고, 길찾기에서 함께 찾습니다 (서버에서만 씀)
// 내용까지: hwpx, pdf, docx, pptx, xlsx, txt, csv / 그 밖의 파일은 이름만
import { unzipSync, strFromU8 } from 'fflate';
import { query } from '@/lib/db';
import { getBlob } from '@/lib/blobstore';
import { hwpxLines, pdfLines, decode } from '@/lib/lawparse';
import { extOf } from '@/lib/tipfiles';

const MAX_TEXT = 200_000;             // 파일 하나에 저장할 글자 수
const MAX_XML = 40 * 1024 * 1024;     // 압축을 풀었을 때 너무 큰 파일은 건너뜀
const READABLE = new Set(['hwpx', 'pdf', 'docx', 'pptx', 'xlsx', 'xlsm', 'txt', 'csv']);

let ready = null;
export function ensureTexts() {
  if (!ready) {
    ready = query(`create table if not exists tip_file_texts (
      path text primary key, body text not null default '', created_at timestamptz not null default now())`)
      .catch((e) => { ready = null; throw e; });
  }
  return ready;
}

function officeLines(buf, pick, para, tag) {
  let sum = 0;
  const files = unzipSync(new Uint8Array(buf), { filter: (f) => pick.test(f.name) && (sum += f.originalSize) < MAX_XML });
  const num = (s) => Number(s.match(/(\d+)\.xml$/)?.[1] || 0);
  const re = new RegExp(`<${tag}(?:\\s[^>]*)?>([\\s\\S]*?)</${tag}>`, 'g');
  return Object.keys(files).sort((a, b) => num(a) - num(b))
    .flatMap((n) => strFromU8(files[n]).split(para).map((p) => decode([...p.matchAll(re)].map((m) => m[1].replace(/<[^>]+>/g, '')).join(''))));
}

export async function fileLines(buf, name) {
  switch (extOf(name)) {
    case 'hwpx': return hwpxLines(buf);
    case 'pdf': return pdfLines(buf);
    case 'docx': return officeLines(buf, /^word\/document\.xml$/, '</w:p>', 'w:t');
    case 'pptx': return officeLines(buf, /^ppt\/slides\/slide\d+\.xml$/, '</a:p>', 'a:t');
    case 'xlsx': case 'xlsm': return officeLines(buf, /^xl\/(sharedStrings|worksheets\/sheet\d+)\.xml$/, /<\/si>|<\/is>/, 't');
    case 'txt': case 'csv': {
      const u8 = new Uint8Array(buf);
      let s;
      try { s = new TextDecoder('utf-8', { fatal: true }).decode(u8); } catch { s = new TextDecoder('euc-kr').decode(u8); }
      return s.split(/\r?\n/);
    }
    default: return [];
  }
}

// 아직 글자를 뽑지 않은 공개 팁의 파일을 읽어 저장 (한 번에 few개)
export async function indexFiles(few = 3) {
  try {
    await ensureTexts();
    const { rows } = await query(
      `select f->>'p' as path, f->>'n' as name from my_tips t, jsonb_array_elements(t.files) f
       where t.visibility = 'pub' and not exists (select 1 from tip_file_texts x where x.path = f->>'p') limit $1`, [few]);
    for (const r of rows) {
      let body = '';
      if (READABLE.has(extOf(r.name))) {
        const b = await getBlob(r.path);   // 보관소 연결이 안 되면 저장하지 않고 다음에 다시
        if (!b || b.statusCode !== 200) continue;
        const buf = await new Response(b.stream).arrayBuffer();
        // 암호·깨진 파일은 빈 글자로 저장해 다시 시도하지 않음
        try { body = (await fileLines(buf, r.name)).map((l) => l.replace(/\0/g, '').replace(/\s+/g, ' ').trim()).filter(Boolean).join('\n').slice(0, MAX_TEXT); }
        catch (e) { console.warn('첨부 파일 글자 뽑기 실패', r.name, e?.message); }
      }
      await query('insert into tip_file_texts (path, body) values ($1, $2) on conflict (path) do update set body = excluded.body', [r.path, body]);
    }
  } catch (e) { console.error('첨부 파일 읽기 실패', e?.message); }
}

// 지운 첨부 파일의 글자도 지우기
export async function dropTexts(paths) {
  if (!paths.length) return;
  try { await ensureTexts(); await query('delete from tip_file_texts where path = any($1::text[])', [paths]); }
  catch (e) { console.error('첨부 글자 지우기 실패', e?.message); }
  // 신뢰 표시도 함께 지움 (표가 아직 없으면 지울 것도 없음)
  try { await query('delete from tip_trust where path = any($1::text[])', [paths]); }
  catch { /* 신뢰 표시한 자료가 없음 */ }
}
