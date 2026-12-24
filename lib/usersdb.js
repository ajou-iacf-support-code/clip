// 로그인 허용 목록 (DB의 clip_users 표). 표가 없으면 처음 쓸 때 자동으로 만듭니다.
// 관리자는 Vercel 환경 변수 CLIP_ADMIN(이메일, 여러 명이면 쉼표로)에 적힌 사람입니다.
import { query } from '@/lib/db';
import { PERMS } from '@/lib/perms';

let ready = null;
function ensure() {
  if (!ready) ready = query(`create table if not exists clip_users (
    email text primary key,
    name text not null default '',
    added_by text not null default '',
    added_at timestamptz not null default now(),
    last_login timestamptz
  )`).then(() => query(`alter table clip_users add column if not exists perms text[] not null default '{}'`))
    .then(() => query(`create table if not exists clip_admin_log (
      id bigserial primary key, at timestamptz not null default now(), email text not null, what text not null)`)).catch((e) => { ready = null; throw e; });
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
  const r = await query('select last_login, perms from clip_users where email = $1', [e]);
  // 로그인해서 쓰고 있는데 로그인 시각이 비어 있으면 지금 시각으로 채움 (예전에 기록이 안 남은 사람)
  if (r.rows[0] && !r.rows[0].last_login) await touchLogin(e).catch(() => {});
  allowMemo.set(e, { ok: r.rows.length > 0, at: Date.now(), perms: r.rows[0]?.perms || [] });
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
    email: x.email, name: x.name, perms: x.perms || [], addedBy: x.added_by,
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

// ── 부관리자 권한 ──
const ALL = PERMS.map((p) => p.key);
const only = (list) => ALL.filter((k) => (list || []).includes(k));

// 이 사람이 맡은 일 (관리자는 전부). 화면에 메뉴를 보여 줄 때 씀
export async function permsOf(email) {
  const e = normEmail(email);
  if (isAdmin(e)) return ALL;
  if (!(await isAllowed(e))) return [];
  return only(allowMemo.get(e)?.perms);
}

// 이 일을 해도 되는지. 권한을 거두면 바로 막히도록 매번 DB에서 확인
export async function can(email, perm) {
  const e = normEmail(email);
  if (!e || !ALL.includes(perm)) return false;
  if (isAdmin(e)) return true;
  await ensure();
  const { rows } = await query('select perms from clip_users where email = $1', [e]);
  return Boolean(rows[0]?.perms?.includes(perm));
}

export async function setPerms(email, list) {
  await ensure();
  const p = only(list);
  const { rows } = await query('update clip_users set perms = $2::text[] where email = $1 returning name', [normEmail(email), p]);
  if (!rows[0]) throw new Error('등록된 사용자가 아니에요. 화면을 새로 열어 주세요.');
  forgetAllowed(email);
  return p;
}

// ── 관리 기록 ── (누가 무엇을 바꿨는지. 기록에 실패해도 하던 일은 그대로 진행)
export async function logAdmin(email, what) {
  try { await ensure(); await query('insert into clip_admin_log (email, what) values ($1, $2)', [normEmail(email), String(what).slice(0, 400)]); }
  catch (e) { console.error('관리 기록 실패', e?.message); }
}
export async function adminLog(limit = 30) {
  await ensure();
  const { rows } = await query(
    `select g.id, g.at, g.email, g.what, u.name from clip_admin_log g left join clip_users u on u.email = g.email order by g.id desc limit $1`, [limit]);
  return rows.map((r) => ({ id: String(r.id), at: new Date(r.at).getTime(), email: r.email, name: r.name || '', what: r.what }));
}
