'use server';
// CLIP 일머리 사전 고치기 (관리자와, 일머리 사전을 맡은 부관리자)
import { currentUser } from '@/auth';
import { can, logAdmin } from '@/lib/usersdb';
import { saveWord, deleteWord } from '@/lib/saywords';

async function admin() {
  const u = await currentUser();
  return u && (await can(u.email, 'words')) ? u : null;
}

export async function saveWordAction(input) {
  const me = await admin();
  if (!me) return { error: '이 일을 할 권한이 없어요.' };
  try {
    const id = Number(input?.id) || 0;
    const { before, ...r } = await saveWord({ ...input, id }, me.email);
    const line = (w) => `${w.say.join(', ')} → ${w.mean.join(', ')}`;
    await logAdmin(me.email, `일머리 사전 ${r.word.id}번 ${id ? `고침: ${before ? `${line(before)} ⇒ ` : ''}` : '추가: '}${line(r.word)}`);
    return r;
  }
  catch (e) { return { error: e.message || '저장하지 못했어요.' }; }
}

export async function deleteWordAction(id) {
  const me = await admin();
  if (!me) return { error: '이 일을 할 권한이 없어요.' };
  try {
    const w = await deleteWord(Number(id));
    if (w) await logAdmin(me.email, `일머리 사전 ${w.id}번 삭제: ${w.say.join(', ')} → ${w.mean.join(', ')}`);
    return { ok: true };
  } catch { return { error: '지우지 못했어요. 잠시 뒤 다시 해 주세요.' }; }
}
