// 검색어 기록 (자주 찾는 단어 순위용). 검색어만 저장하고 사용자 정보는 저장하지 않습니다.
import { query } from '@/lib/db';

let ready = false;
async function ensure() {
  if (ready) return;
  await query(`create table if not exists search_log (
    id bigserial primary key,
    term text not null,
    created_at timestamptz not null default now()
  )`);
  await query("alter table search_log add column if not exists src text not null default 'clip'"); // clip | pocket(연구비 포켓북)
  ready = true;
}

export async function logSearch(q, src = 'clip') {
  const term = String(q ?? '').trim().slice(0, 40);
  if (!term) return ensure(); // 표만 만들어 둠
  try { await ensure(); await query('insert into search_log (term, src) values ($1, $2)', [term, src]); }
  catch { /* 기록 실패는 화면에 영향을 주지 않습니다 */ }
}

// 최근 90일 동안 많이 찾은 검색어
export async function topTerms(limit = 9) {
  try {
    await ensure();
    const { rows } = await query(
      `select term, count(*)::int as n from search_log
       where created_at > now() - interval '90 days'
       group by term order by n desc, max(created_at) desc limit $1`, [limit]);
    return rows;
  } catch { return []; }
}
