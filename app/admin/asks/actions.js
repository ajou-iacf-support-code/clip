'use server';
// 못 찾은 질문 확인하기 (관리자만)
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/auth';
import { isAdmin } from '@/lib/usersdb';
import { setStatus, saveArts, candidates, learn, linkById } from '@/lib/asklink';

async function run(job) {
  const u = await currentUser().catch(() => null);
  if (!u || !isAdmin(u.email)) return { error: '관리자만 할 수 있어요.' };
  try { return (await job()) || { ok: true }; } catch (e) { return { error: e.message || '저장하지 못했어요.' }; }
}
const fresh = () => revalidatePath('/admin/asks');

export const statusAction = async (id, status) => run(async () => { await setStatus(Number(id), status); fresh(); });
export const artsAction = async (id, say, keys) => run(async () => { await saveArts(Number(id), say, keys); fresh(); });
export const findAction = async (say) => run(async () => ({ list: await candidates(say) }));
export const againAction = async (id) => run(async () => {
  const l = await linkById(Number(id));
  if (!l) return { error: '이미 지워진 질문이에요.' };
  const r = await learn(l.key, { force: true });
  fresh();
  return r.state === 'found' ? { msg: 'A.I.가 답을 찾았어요. 맞는지 확인해 주세요.' } : r.state === 'need' ? { msg: '이번에도 맞는 조문이 없어요. 규정이나 업무팁이 필요합니다.' } : { error: r.error || '지금은 다시 찾지 못했어요. 잠시 뒤 다시 해 주세요.' };
});
