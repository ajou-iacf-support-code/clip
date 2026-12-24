'use server';
// 사용자 관리 (관리자와, 사용자 등록을 맡은 부관리자). 권한 지정은 관리자만
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/auth';
import { isAdmin, can, addUser, removeUser, setPerms, permsOf, logAdmin, normEmail, validEmail } from '@/lib/usersdb';
import { permName } from '@/lib/perms';

async function manager() {
  const u = await currentUser();
  return u && (await can(u.email, 'users')) ? u : null;
}

export async function addUserAction(prev, formData) {
  const me = await manager();
  if (!me) return { error: '이 일을 할 권한이 없어요.' };
  const email = normEmail(formData.get('email'));
  const name = String(formData.get('name') || '');
  if (!validEmail(email)) return { error: '아주대 이메일 주소(…@ajou.ac.kr)를 정확히 입력하세요.', email, name };
  if (isAdmin(email)) return { error: '관리자는 따로 등록하지 않아도 로그인할 수 있어요.' };
  try { await addUser(me.email, email, name); } catch (e) { return { error: e.message || '등록하지 못했어요.', email, name }; }
  await logAdmin(me.email, `사용자 등록: ${name ? `${name} ` : ''}${email}`);
  revalidatePath('/admin');
  return { ok: `${name ? name + ' (' + email + ')' : email} 님을 등록했어요.` };
}

export async function removeUserAction(formData) {
  const me = await manager();
  const email = normEmail(formData.get('email'));
  if (!me || !email) return;
  // 부관리자는 관리자만 지울 수 있음
  if (!isAdmin(me.email) && (await permsOf(email)).length) return;
  await removeUser(email);
  await logAdmin(me.email, `사용자 삭제: ${email}`);
  revalidatePath('/admin');
}

export async function setPermsAction(email, list) {
  const me = await currentUser();
  if (!me || !isAdmin(me.email)) return { error: '권한은 관리자만 지정할 수 있어요.' };
  try {
    const perms = await setPerms(email, Array.isArray(list) ? list.map(String) : []);
    await logAdmin(me.email, `권한 지정: ${normEmail(email)} → ${perms.length ? perms.map(permName).join(', ') : '없음 (일반 사용자)'}`);
    revalidatePath('/admin');
    return { perms };
  } catch (e) { return { error: e.message || '저장하지 못했어요.' }; }
}
