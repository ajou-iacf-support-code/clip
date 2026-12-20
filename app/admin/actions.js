'use server';
// 사용자 관리 (관리자만)
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/auth';
import { isAdmin, addUser, removeUser, normEmail, validEmail } from '@/lib/usersdb';

async function admin() {
  const u = await currentUser();
  return u && isAdmin(u.email) ? u : null;
}

export async function addUserAction(prev, formData) {
  const me = await admin();
  if (!me) return { error: '관리자만 할 수 있어요.' };
  const email = normEmail(formData.get('email'));
  const name = String(formData.get('name') || '');
  if (!validEmail(email)) return { error: '아주대 이메일 주소(…@ajou.ac.kr)를 정확히 입력하세요.', email, name };
  if (isAdmin(email)) return { error: '관리자는 따로 등록하지 않아도 로그인할 수 있어요.' };
  try { await addUser(me.email, email, name); } catch (e) { return { error: e.message || '등록하지 못했어요.', email, name }; }
  revalidatePath('/admin');
  return { ok: `${name ? name + ' (' + email + ')' : email} 님을 등록했어요.` };
}

export async function removeUserAction(formData) {
  if (!(await admin())) return;
  await removeUser(String(formData.get('email')));
  revalidatePath('/admin');
}
