'use server';
// 못 찾은 질문 확인하기 (관리자와, 이 일을 맡은 부관리자)
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/auth';
import { can, logAdmin } from '@/lib/usersdb';
import { setStatus, saveArts, candidates, learn, linkById } from '@/lib/asklink';

async function run(job) {
  const u = await currentUser().catch(() => null);
  if (!u || !(await can(u.email, 'asks').catch(() => false))) return { error: '이 일을 할 권한이 없어요.' };
  try { return (await job((what) => logAdmin(u.email, `못 찾은 질문 ${what}`))) || { ok: true }; } catch (e) { return { error: e.message || '저장하지 못했어요.' }; }
}
const fresh = () => revalidatePath('/admin/asks');
const NAME = { ok: '확정', found: '확정 되돌림', drop: '버림' };
const get = async (id) => { const l = await linkById(Number(id)); if (!l) throw new Error('이미 지워진 질문이에요. 화면을 새로 열어 주세요.'); return l; };

export const statusAction = async (id, status) => run(async (log) => { const l = await get(id); await setStatus(l.id, status); await log(`${NAME[status]}: ${l.q}`); fresh(); });
export const artsAction = async (id, say, keys) => run(async (log) => { const l = await get(id); await saveArts(l.id, say, keys); await log(`조문 바꿔 확정: ${l.q}`); fresh(); });
export const findAction = async (say) => run(async () => ({ list: await candidates(say) }));
export const againAction = async (id) => run(async () => {
  const l = await get(id);
  const r = await learn(l.key, { force: true });
  fresh();
  return r.state === 'found' ? { msg: 'A.I.가 답을 찾았어요. 맞는지 확인해 주세요.' } : r.state === 'need' ? { msg: '이번에도 맞는 조문이 없어요. 규정이나 업무팁이 필요합니다.' } : { error: r.error || '지금은 다시 찾지 못했어요. 잠시 뒤 다시 해 주세요.' };
});
