// content/laws/*.json 을 읽어서 DB에 넣습니다.
// 실행: npm run db:seed  (먼저 .env.local 에 DATABASE_URL 이 있어야 합니다)
import { readFile, readdir } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import pg from 'pg';
import { moveCasebook } from './casebook.mjs';

const root = path.resolve(path.dirname(fileURLToPath(import.meta.url)), '..');
const lawDir = path.join(root, 'content', 'laws');

// --build: Vercel 배포 때 자동 실행 (DB 주소가 없으면 건너뜀)
if (!process.env.DATABASE_URL) {
  if (process.argv.includes('--build')) {
    console.log('DATABASE_URL 이 없어 규정 넣기를 건너뜁니다.');
    process.exit(0);
  }
  console.error('DATABASE_URL 이 없습니다. 먼저 `npx vercel env pull .env.local` 을 실행하세요.');
  process.exit(1);
}

// '제9조' -> '9', '제11조의2' -> '11-2' 형태의 주소 값
const makeSlug = (no) => String(no).replace(/제/g, '').replace(/조의/g, '-').replace(/조/g, '').trim();

// CLIP에서 뺀 규정 (예전에 넣어 둔 것을 DB에서도 지움)
const GONE = ['s-d5e31240', 's-e57a6e9a'];

const schemaSql = await readFile(path.join(root, 'db', 'schema.sql'), 'utf8');
// 별표·서식: 원본 파일의 표를 따로 정리해 둔 것 (조문을 바꾸거나 뒤에 덧붙임)
const tables = JSON.parse(await readFile(path.join(root, 'content', 'lawtables.json'), 'utf8').catch(() => '{}'));
const files = (await readdir(lawDir)).filter((f) => f.endsWith('.json')).sort();

const client = new pg.Client({ connectionString: process.env.DATABASE_URL, ssl: { rejectUnauthorized: true } });
await client.connect();
await moveCasebook(client);

try {
  await client.query('begin');
  await client.query(schemaSql);

  for (const file of files) {
    const law = JSON.parse(await readFile(path.join(lawDir, file), 'utf8'));

    // 관리자 화면에서 올린 규정은 덮어쓰지 않습니다
    const exist = await client.query('select source_file from laws where id = $1', [law.id]);
    if (exist.rows[0]?.source_file?.startsWith('upload:')) { console.log(`${law.id}: 올려서 만든 규정이라 건너뜀`); continue; }

    // 관리자가 같은 이름의 규정을 이미 올려 두었으면 두 번 넣지 않습니다
    const same = exist.rows[0] ? null : (await client.query("select id from laws where id <> $1 and regexp_replace(name, '[[:space:]·ㆍ]', '', 'g') = regexp_replace($2, '[[:space:]·ㆍ]', '', 'g')", [law.id, law.name])).rows[0];
    if (same) { console.log(`${law.id}: 같은 이름의 규정(${same.id})이 있어 건너뜀`); continue; }

    await client.query(
      `insert into laws (id, name, short, kind, enforced, number, dept, source_file, updated_at)
       values ($1, $2, $3, $4, $5, $6, $7, $8, now())
       on conflict (id) do update set
         name = excluded.name, short = excluded.short, kind = excluded.kind,
         enforced = excluded.enforced, number = excluded.number, dept = excluded.dept,
         source_file = excluded.source_file, updated_at = now()`,
      [law.id, law.name, law.short ?? null, law.kind ?? null, law.enforced ?? null,
       law.number ?? null, law.dept ?? null, file]
    );

    // 조문은 법령 단위로 통째로 다시 넣습니다 (단순하고 안전한 방식)
    await client.query('delete from articles where law_id = $1', [law.id]);

    // 조문을 한 번에 넣습니다 (조문이 많아도 빠르게)
    const extra = new Map((tables[law.id] ?? []).map((a) => [a.slug, a]));
    const arts = law.articles.map((a) => { const s = a.slug ?? makeSlug(a.no), x = extra.get(s); extra.delete(s); return x ?? a; });
    arts.push(...extra.values());
    if (arts.length) {
      await client.query(
        `insert into articles (law_id, slug, no, title, chapter, body, note, sort_order)
         select $1, * from unnest($2::text[], $3::text[], $4::text[], $5::text[], $6::text[], $7::text[], $8::int[])`,
        [law.id, arts.map((a) => a.slug ?? makeSlug(a.no)), arts.map((a) => a.no), arts.map((a) => a.title ?? null),
         arts.map((a) => a.chapter ?? null), arts.map((a) => (a.text ?? []).join('\n')), arts.map((a) => a.note ?? null),
         arts.map((_, i) => i + 1)]
      );
    }
    console.log(`${law.id} (${law.short}): 조문 ${arts.length}개 저장`);
  }

  // CLIP에서 뺀 규정: 의료원 직제규정, 예전 복무규칙(지금은 「교직원 복무규칙」)
  await client.query("delete from laws where id = any($1) and coalesce(source_file, '') not like 'upload:%'", [GONE]);

  await client.query('commit');
  console.log('완료');
} catch (err) {
  await client.query('rollback');
  console.error('실패하여 되돌렸습니다:', err.message);
  process.exitCode = 1;
} finally {
  await client.end();
}
