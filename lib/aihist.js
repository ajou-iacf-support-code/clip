// 지난 질문: AI에게 한 질문과 답을 계정별로 저장 (사람마다 최근 100개)
import { query } from '@/lib/db';

const KEEP = 100;
let ready = null;
function ensure() {
  if (!ready) {
    ready = query(`do $$ begin
      create table if not exists ai_history (
        id bigserial primary key,
        email text not null,
        q text not null,
        a text not null,
        sources jsonb not null default '[]'::jsonb,
        created_at timestamptz not null default now()
      );
      create index if not exists ai_history_email_idx on ai_history (email, id desc);
    end $$`).catch((e) => { ready = null; throw e; });
  }
  return ready;
}

const toTurn = (r) => ({ id: String(r.id), q: r.q, a: r.a, sources: r.sources || [], at: new Date(r.created_at).getTime() });

export async function saveTurn(email, q, a, sources) {
  await ensure();
  await query('insert into ai_history (email, q, a, sources) values ($1, $2, $3, $4::jsonb)', [email, q, a, JSON.stringify(sources || [])]);
  await query(
    `delete from ai_history where email = $1 and id not in
     (select id from ai_history where email = $1 order by id desc limit ${KEEP})`, [email]);
}

export async function listTurns(email) {
  await ensure();
  const { rows } = await query('select * from ai_history where email = $1 order by id desc limit $2', [email, KEEP]);
  return rows.map(toTurn);
}

export async function getTurn(email, id) {
  if (!/^\d+$/.test(String(id))) return null;
  await ensure();
  const { rows } = await query('select * from ai_history where email = $1 and id = $2', [email, id]);
  return rows[0] ? toTurn(rows[0]) : null;
}

export async function deleteTurn(email, id) {
  if (!/^\d+$/.test(String(id))) return;
  await ensure();
  await query('delete from ai_history where email = $1 and id = $2', [email, id]);
}

export async function clearTurns(email) {
  await ensure();
  await query('delete from ai_history where email = $1', [email]);
}
