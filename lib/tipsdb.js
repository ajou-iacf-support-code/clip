// my TIP 저장소 (DB의 my_tips 표 — 예전 설계의 tips 표와 따로). 표가 없으면 처음 쓸 때 자동으로 만듭니다.
import { query } from '@/lib/db';
import { ownerKey, delBlobs } from '@/lib/blobstore';
import { cleanFiles } from '@/lib/tipfiles';
import { dropTexts } from '@/lib/filetext';

// 표 만들기는 한 번만: 동시에 여러 요청이 와도 같은 작업을 기다립니다
let ready = null;
function ensure() {
  if (!ready) ready = createTable().catch((e) => { ready = null; throw e; });
  return ready;
}
// 표 준비를 DB에 한 번만 물어서 끝냅니다 (예전엔 세 번)
async function createTable() {
  await query(`do $$ begin
    create table if not exists my_tips (
      id bigserial primary key,
      owner_email text not null,
      owner_name text not null,
      title text not null,
      body text not null default '',
      refs text[] not null default '{}',
      tags text[] not null default '{}',
      visibility text not null default 'me' check (visibility in ('me', 'pub')),
      created_at timestamptz not null default now(),
      updated_at timestamptz not null default now()
    );
    create index if not exists my_tips_owner_idx on my_tips (owner_email);
    -- 첨부 파일 목록 [{ p: 보관소 경로, n: 파일 이름, s: 크기 }]
    alter table my_tips add column if not exists files jsonb not null default '[]'::jsonb;
  end $$`);
}

const toTip = (r) => ({
  id: String(r.id), ownerEmail: r.owner_email, ownerName: r.owner_name, title: r.title, body: r.body,
  refs: r.refs || [], tags: r.tags || [], visibility: r.visibility, files: Array.isArray(r.files) ? r.files : [],
  createdAt: new Date(r.created_at).getTime(), updatedAt: new Date(r.updated_at).getTime()
});

const clean = (t) => ({
  title: String(t.title || '').trim().slice(0, 120),
  body: String(t.body || '').trim().slice(0, 4000),
  refs: [...new Set((t.refs || []).map(String).filter((k) => /^[\w-]+\/[\w-]+$/.test(k)))].slice(0, 10),
  tags: [...new Set((t.tags || []).map((x) => String(x).replace(/^#/, '').trim()).filter(Boolean))].slice(0, 8).map((x) => x.slice(0, 20)),
  visibility: t.visibility === 'pub' ? 'pub' : 'me'
});

export async function myTips(email) {
  await ensure();
  const { rows } = await query('select * from my_tips where owner_email = $1 order by updated_at desc', [email]);
  return rows.map(toTip);
}

export async function publicTips(limit = 200) {
  await ensure();
  const { rows } = await query("select * from my_tips where visibility = 'pub' order by updated_at desc limit $1", [limit]);
  return rows.map(toTip);
}

export async function getTip(id) {
  if (!/^\d+$/.test(String(id))) return null;
  await ensure();
  const { rows } = await query('select * from my_tips where id = $1', [id]);
  return rows[0] ? toTip(rows[0]) : null;
}

export async function createTip(user, input) {
  const t = clean(input);
  if (!t.title) throw new Error('제목을 입력하세요.');
  await ensure();
  const { rows } = await query(
    `insert into my_tips (owner_email, owner_name, title, body, refs, tags, visibility, files)
     values ($1, $2, $3, $4, $5, $6, $7, $8::jsonb) returning id`,
    [user.email, user.name, t.title, t.body, t.refs, t.tags, t.visibility, JSON.stringify(cleanFiles(ownerKey(user.email), input.files))]
  );
  return String(rows[0].id);
}

// 고치기·지우기는 쓴 사람만 할 수 있습니다 (owner_email 조건)
export async function updateTip(user, id, input) {
  const t = clean(input);
  if (!t.title) throw new Error('제목을 입력하세요.');
  await ensure();
  const old = await query('select files from my_tips where id = $1 and owner_email = $2', [id, user.email]);
  if (!old.rows[0]) return false;
  const files = cleanFiles(ownerKey(user.email), input.files);
  const { rowCount } = await query(
    `update my_tips set title = $3, body = $4, refs = $5, tags = $6, visibility = $7, owner_name = $8, files = $9::jsonb, updated_at = now()
     where id = $1 and owner_email = $2`,
    [id, user.email, t.title, t.body, t.refs, t.tags, t.visibility, user.name, JSON.stringify(files)]
  );
  // 뺀 첨부 파일은 보관소에서도 지웁니다
  const keep = new Set(files.map((f) => f.p));
  const gone = (old.rows[0].files || []).map((f) => f.p).filter((p) => !keep.has(p));
  await delBlobs(gone);
  // 뺀 파일과, '나만 보기'로 바꾼 팁의 파일에서 뽑아 둔 글자도 지웁니다
  await dropTexts(t.visibility === 'pub' ? gone : [...gone, ...keep]);
  return rowCount > 0;
}

export async function deleteTip(user, id) {
  await ensure();
  const { rows } = await query('delete from my_tips where id = $1 and owner_email = $2 returning files', [id, user.email]);
  if (rows[0]) {
    const paths = (rows[0].files || []).map((f) => f.p);
    await delBlobs(paths);
    await dropTexts(paths);
  }
  return rows.length > 0;
}

// 통합 검색용: 공개 팁 + (로그인했다면) 내 팁 중 검색어가 들어 있는 것
export async function searchTips(q, email, limit = 4) {
  const terms = String(q).trim().split(/\s+/).filter(Boolean).slice(0, 5);
  if (!terms.length) return [];
  try {
    await ensure();
    const params = terms.map((w) => `%${w.replace(/[\\%_]/g, '\\$&')}%`);
    const conds = params.map((_, i) =>
      `(title ilike $${i + 1} or body ilike $${i + 1} or array_to_string(tags, ' ') ilike $${i + 1})`);
    const who = `(visibility = 'pub' or owner_email = $${params.length + 1})`;
    const { rows } = await query(
      `select * from my_tips where ${who} and (${conds.join(' or ')}) order by updated_at desc limit ${Number(limit) || 4}`,
      [...params, email || '']
    );
    return rows.map(toTip);
  } catch {
    return []; // DB 문제가 있어도 검색 화면은 그대로
  }
}
