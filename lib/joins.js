// CLIP 사용 등록 신청 (승인하거나 거절하면 신청 정보는 바로 지움)
import { query } from '@/lib/db';
import { isAdmin, isAllowed, normEmail, validEmail, addUser, forgetAllowed } from '@/lib/usersdb';

let ready = null;
function ensure() {
  ready ||= query(`create table if not exists clip_joins (
    email text primary key, name text not null, dept text not null,
    created_at timestamptz not null default now())`).catch((e) => { ready = null; throw e; });
  return ready;
}
const cut = (s, n) => String(s ?? '').replace(/[<>]/g, '').replace(/\s+/g, ' ').trim().slice(0, n);
const PER_DAY = 100, KEEP = 90; // 하루에 받는 신청 수, 답하지 않은 신청을 두는 날 수

// → { ok } | { error } | { already: true }
export async function requestJoin({ id, name, dept }) {
  // '@ajou.ac.kr'까지 적어도 되고, 다른 학교·회사 주소는 받지 않음
  const raw = normEmail(id);
  const email = raw.includes('@') ? raw : `${raw}@ajou.ac.kr`;
  if (!validEmail(email)) return { error: '아주대 계정(@ajou.ac.kr)만 신청할 수 있어요. 이메일을 다시 확인해 주세요.', at: 'id' };
  const n = cut(name, 20), d = cut(dept, 18);
  if (n.length < 2) return { error: '이름을 적어 주세요.', at: 'name' };
  if (d.length < 2) return { error: '소속 부서를 적어 주세요.', at: 'dept' };
  if (isAdmin(email) || (await isAllowed(email))) return { already: true };
  await ensure();
  await clean();
  const { rows } = await query("select count(*)::int as n from clip_joins where created_at > now() - interval '1 day' and email <> $1", [email]);
  if (rows[0].n >= PER_DAY) return { error: '오늘은 신청이 많아 더 받지 못해요. 내일 다시 신청해 주세요.' };
  await query(`insert into clip_joins (email, name, dept) values ($1, $2, $3)
    on conflict (email) do update set name = excluded.name, dept = excluded.dept, created_at = now()`, [email, n, d]);
  return { ok: email };
}

// 오래 답하지 않은 신청 지우기
const clean = () => query(`delete from clip_joins where created_at < now() - interval '${KEEP} days'`);

export async function listJoins() {
  await ensure();
  await clean();
  const { rows } = await query('select * from clip_joins order by created_at limit 200');
  return rows.map((r) => ({ email: r.email, name: r.name, dept: r.dept, at: new Date(r.created_at).getTime() }));
}
export async function countJoins() {
  await ensure();
  return (await query('select count(*)::int as n from clip_joins')).rows[0].n;
}
// 신청을 꺼내면서 지움 (두 사람이 동시에 눌러도 한 번만 처리)
async function take(email) {
  await ensure();
  return (await query('delete from clip_joins where email = $1 returning *', [normEmail(email)])).rows[0] || null;
}
export async function acceptJoin(by, email) {
  await ensure();
  const r = (await query('select * from clip_joins where email = $1', [normEmail(email)])).rows[0];
  if (!r) return null;
  await addUser(by, r.email, `${r.name} (${r.dept})`);
  await take(r.email);
  forgetAllowed(r.email);
  return r;
}
export const refuseJoin = take;
