'use server';
// 공개 팁의 첨부 자료를 신뢰 자료로 표시·해제 (맡은 관리자만)
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/auth';
import { can, logAdmin } from '@/lib/usersdb';
import { getTip } from '@/lib/tipsdb';
import { setTrusted } from '@/lib/trusted';

export async function trustAction({ tip, f, on } = {}) {
  const me = await currentUser().catch(() => null);
  if (!me || !(await can(me.email, 'trust').catch(() => false))) return { error: '신뢰 표시를 맡은 관리자만 할 수 있어요.' };
  const t = await getTip(String(tip || '')).catch(() => null), file = t?.visibility === 'pub' ? t.files[Number(f)] : null;
  if (!file) return { error: '공개 팁의 첨부 파일이 아니에요. 화면을 새로고침해 주세요.' };
  try {
    await setTrusted(file, Boolean(on), me.email);
    await logAdmin(me.email, `신뢰 자료 ${on ? '표시' : '해제'}: ${file.n}`).catch(() => {});
  } catch (e) { return { error: e?.message || '저장하지 못했어요.' }; }
  revalidatePath('/tips');
  return { ok: true };
}
