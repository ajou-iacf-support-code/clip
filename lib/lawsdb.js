// 규정 올리기(관리자) 저장소: laws, articles 표에 직접 씁니다
import { createHash } from 'node:crypto';
import { query, tx } from '@/lib/db';
import { delBlobs } from '@/lib/blobstore';
import { categoryOf } from '@/lib/lawkinds';

let ready = null;
export function ensureLawCols() {
  if (!ready) {
    ready = (async () => {
      await query('alter table laws add column if not exists category text');
      await query('alter table laws add column if not exists revision text');
      await query('alter table laws add column if not exists file jsonb');
      await query('alter table laws add column if not exists src jsonb'); // 규정 사이트에서 반영한 규정: {sid, date, number}
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

const norm = (s) => String(s || '').replace(/\s+/g, '').toLowerCase();

// 같은 이름의 규정이 이미 있는지 (띄어쓰기 무시)
export async function findLawByName(name) {
  await ensureLawCols();
  const { rows } = await query(
    "select id, name, source_file, file from laws where lower(regexp_replace(name, '\\s+', '', 'g')) = $1 limit 1",
    [norm(name)]
  );
  return rows[0] || null;
}

const newId = (name) => 'r' + createHash('sha1').update(norm(name)).digest('hex').slice(0, 8);

// 저장: 같은 이름이면 그 규정을 새 내용으로 바꿉니다
// src: 규정 사이트에서 가져온 규정 (파일 없음), lawId: 바꿀 규정을 이미 알 때
export async function saveLaw({ meta, kind, articles, file = null, src = null, lawId = '' }) {
  await ensureLawCols();
  const old = lawId ? (await query('select id, name, source_file, file from laws where id = $1', [lawId])).rows[0] : await findLawByName(meta.name);
  const id = old?.id || newId(meta.name);
  const rows = articles.map((a, i) => ({
    slug: a.slug, no: a.no, title: a.title || null, chapter: a.chapter || null, body: (a.text || []).join('\n'), ord: i + 1
  }));
  await tx(async (q) => {
    await q(
      `insert into laws (id, name, short, kind, category, enforced, number, revision, dept, source_file, file, src, updated_at)
       values ($1,$2,$3,$4,$5,$6,$7,$8,$9,$10,$11,$12, now())
       on conflict (id) do update set
         name=excluded.name, short=excluded.short, kind=excluded.kind, category=excluded.category,
         enforced=excluded.enforced, number=excluded.number, revision=excluded.revision, dept=excluded.dept,
         source_file=excluded.source_file, file=excluded.file, src=excluded.src, updated_at=now()`,
      [id, meta.name, meta.short || meta.name, kind, categoryOf(kind), meta.enforced || null, meta.number || null,
       meta.revision || null, meta.dept || null, file ? 'upload:' + file.n : 'upload:site', file && JSON.stringify(file), src && JSON.stringify(src)]
    );
    await q('delete from articles where law_id = $1', [id]);
    await q(
      `insert into articles (law_id, slug, no, title, chapter, body, note, sort_order)
       select $1, x.slug, x.no, x.title, x.chapter, x.body, null, x.ord
       from jsonb_to_recordset($2::jsonb) as x(slug text, no text, title text, chapter text, body text, ord int)`,
      [id, JSON.stringify(rows)]
    );
  });
  if (old?.file?.p && old.file.p !== file?.p) await delBlobs([old.file.p]); // 예전 원본 파일 정리
  return { id, replaced: Boolean(old) };
}

// 관리자 화면에서 올린 규정 목록
export async function listUploaded() {
  await ensureLawCols();
  const { rows } = await query(
    `select l.id, l.name, l.kind, l.enforced, l.updated_at, l.file,
            (select count(*)::int from articles a where a.law_id = l.id) as n
     from laws l where l.source_file like 'upload:%' and l.source_file <> 'upload:site' order by l.updated_at desc`
  );
  return rows.map((r) => ({ id: r.id, name: r.name, kind: r.kind, enforced: r.enforced, updatedAt: r.updated_at, count: r.n, file: r.file ? { n: r.file.n, s: r.file.s } : null }));
}

export async function removeUploaded(id) {
  await ensureLawCols();
  const { rows } = await query("select file from laws where id = $1 and source_file like 'upload:%'", [id]);
  if (!rows[0]) return false;
  await query('delete from laws where id = $1', [id]); // 조문은 같이 지워집니다
  if (rows[0].file?.p) await delBlobs([rows[0].file.p]);
  return true;
}

export async function getLawFile(id) {
  await ensureLawCols();
  const { rows } = await query('select file from laws where id = $1', [id]);
  return rows[0]?.file || null;
}
