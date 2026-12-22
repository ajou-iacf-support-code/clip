// AI 질문 횟수 제한: 한 사람당 하루 AI_DAILY_LIMIT 회 (기본 30회)
import { query } from '@/lib/db';

let ready = null;
const ensure = () => (ready ??= query(`create table if not exists ai_usage (
  email text not null, day date not null, n int not null default 0, primary key (email, day))`).catch((e) => { ready = null; throw e; }));

export const dailyLimit = () => Math.max(1, Number(process.env.AI_DAILY_LIMIT) || 30);
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10); // 한국 날짜

export async function remaining(email) {
  await ensure();
  const { rows } = await query('select n from ai_usage where email = $1 and day = $2', [email, today()]);
  return Math.max(0, dailyLimit() - (rows[0]?.n ?? 0));
}

// AI가 실패했을 때 쓴 횟수 돌려주기
export async function giveBack(email) {
  await query('update ai_usage set n = greatest(0, n - 1) where email = $1 and day = $2', [email, today()]);
}

// 한 번 쓰기: 남은 횟수가 있으면 1 늘리고 남은 횟수를, 없으면 -1을 돌려줍니다
export async function useOne(email) {
  await ensure();
  const { rows } = await query(
    `insert into ai_usage (email, day, n) values ($1, $2, 1)
     on conflict (email, day) do update set n = ai_usage.n + 1 where ai_usage.n < $3
     returning n`,
    [email, today(), dailyLimit()]
  );
  return rows.length ? dailyLimit() - rows[0].n : -1;
}
