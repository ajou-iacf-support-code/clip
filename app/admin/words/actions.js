'use server';
// CLIP 일머리 사전 고치기 (관리자만)
import { currentUser } from '@/auth';
import { isAdmin } from '@/lib/usersdb';
import { saveWord, deleteWord } from '@/lib/saywords';

async function admin() {
  const u = await currentUser();
  return u && isAdmin(u.email) ? u : null;
}

export async function saveWordAction(input) {
  const me = await admin();
  if (!me) return { error: '관리자만 할 수 있어요.' };
  try { return await saveWord({ ...input, id: Number(input?.id) || 0 }, me.email); }
  catch (e) { return { error: e.message || '저장하지 못했어요.' }; }
}

export async function deleteWordAction(id) {
  if (!(await admin())) return { error: '관리자만 할 수 있어요.' };
  try { await deleteWord(Number(id)); return { ok: true }; } catch { return { error: '지우지 못했어요. 잠시 뒤 다시 해 주세요.' }; }
}
