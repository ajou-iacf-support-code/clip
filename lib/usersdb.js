// 로그인 허용 목록 (DB의 clip_users 표). 표가 없으면 처음 쓸 때 자동으로 만듭니다.
// 관리자는 Vercel 환경 변수 CLIP_ADMIN(이메일, 여러 명이면 쉼표로)에 적힌 사람입니다.
import { query } from '@/lib/db';

let ready = null;
function ensure() {
  if (!ready) ready = query(`create table if not exists clip_users (
    email text primary key,
    name text not null default '',
    added_by text not null default '',
    added_at timestamptz not null default now(),
    last_login timestamptz
  )`).catch((e) => { ready = null; throw e; });
  return ready;
}

export const adminEmails = () =>
  String(process.env.CLIP_ADMIN || '').split(',').map((s) => s.trim().toLowerCase()).filter(Boolean);
export const isAdmin = (email) => adminEmails().includes(String(email || '').toLowerCase());

export const normEmail = (s) => String(s || '').trim().toLowerCase();
export const validEmail = (s) => /^[a-z0-9._%+-]+@ajou\.ac\.kr$/.test(s);

const allowMemo = new Map();
export const forgetAllowed = (email) => allowMemo.delete(normEmail(email));

// 로그인해도 되는 사람인지 (관리자이거나 목록에 있으면 true)
export async function isAllowed(email) {
  const e = normEmail(email);
  if (!e) return false;
  if (isAdmin(e)) return true;
  // 화면을 열 때마다 DB에 묻지 않도록 1분 동안 기억 (목록에서 지우면 1분 안에 반영)
  const hit = allowMemo.get(e);
  if (hit && Date.now() - hit.at < 60_000) return hit.ok;
  await ensure();
  const r = await query('select last_login from clip_users where email = $1', [e]);
  // 로그인해서 쓰고 있는데 로그인 시각이 비어 있으면 지금 시각으로 채움 (예전에 기록이 안 남은 사람)
  if (r.rows[0] && !r.rows[0].last_login) await touchLogin(e).catch(() => {});
  allowMemo.set(e, { ok: r.rows.length > 0, at: Date.now() });
  return r.rows.length > 0;
}

export async function touchLogin(email) {
  await ensure();
  await query('update clip_users set last_login = now() where email = $1', [normEmail(email)]);
}

export async function listUsers() {
  await ensure();
  const r = await query('select * from clip_users order by added_at desc');
  return r.rows.map((x) => ({
    email: x.email, name: x.name, addedBy: x.added_by,
    addedAt: new Date(x.added_at).getTime(), lastLogin: x.last_login ? new Date(x.last_login).getTime() : null
  }));
}

export async function addUser(by, email, name) {
  await ensure();
  await query(
    `insert into clip_users (email, name, added_by) values ($1, $2, $3)
     on conflict (email) do update set name = excluded.name`,
    [normEmail(email), String(name || '').trim().slice(0, 40), normEmail(by)]
  );
}

export async function removeUser(email) {
  await ensure();
  await query('delete from clip_users where email = $1', [normEmail(email)]);
  forgetAllowed(email);
}
