'use server';
// my TIP 저장·삭제, 로그인·로그아웃 (서버에서만 실행)
import { after } from 'next/server';
import { redirect } from 'next/navigation';
import { revalidatePath } from 'next/cache';
import { signIn, signOut, currentUser } from '@/auth';
import { createTip, updateTip, deleteTip } from '@/lib/tipsdb';
import { isAdmin, permsOf } from '@/lib/usersdb';
import { countChanged } from '@/lib/rulesite';
import { countLawChanged } from '@/lib/lawsite';
import { countJoins } from '@/lib/joins';
import { ownerKey, delBlobs } from '@/lib/blobstore';
import { validPath } from '@/lib/tipfiles';
import { indexFiles } from '@/lib/filetext';

export async function loginAction(formData) {
  const next = String(formData.get('next') || '/tips');
  await signIn('google', { redirectTo: next.startsWith('/') ? next : '/tips' });
}

export async function logoutAction() {
  await signOut({ redirectTo: '/' });
}
// 활동이 없거나 브라우저를 닫았다 열었을 때 (SessionGuard가 부름)
export async function autoLogoutAction() {
  await signOut({ redirect: false });
  return true;
}

export async function saveTipAction(input) {
  const user = await currentUser();
  if (!user) return { error: '로그인이 필요합니다. 다시 로그인해 주세요.' };
  try {
    if (input.id) {
      const ok = await updateTip(user, input.id, input);
      if (!ok) return { error: '내가 쓴 팁만 고칠 수 있어요.' };
    } else {
      await createTip(user, input);
    }
  } catch (e) {
    return { error: e.message || '저장하지 못했어요.' };
  }
  // 공개 팁의 첨부 파일은 길찾기에서 찾을 수 있게 글자를 뽑아 둡니다 (저장을 기다리게 하지 않음)
  after(() => indexFiles(5));
  revalidatePath('/tips');
  redirect('/tips');
}

export async function deleteTipAction(formData) {
  const user = await currentUser();
  if (!user) redirect('/login?next=/tips');
  await deleteTip(user, String(formData.get('id')));
  revalidatePath('/tips');
  redirect('/tips');
}

// 위쪽 이름표용 (화면에서 로그인 여부 확인)
export async function whoAmI() {
  const u = await currentUser();
  if (!u) return null;
  const perms = await permsOf(u.email).catch(() => []);
  // 사용자 등록을 맡은 사람에게는 기다리는 등록 신청 수도 알려 줌
  return { name: u.name, email: u.email, admin: isAdmin(u.email), perms, joins: perms.includes('users') ? await countJoins().catch(() => 0) : 0, rules: perms.includes('rules') ? await Promise.all([countChanged().catch(() => 0), countLawChanged().catch(() => 0)]).then(([a, b]) => a + b) : 0 };
}

// 저장하기 전에 뺀 새 첨부 파일은 바로 지웁니다 (내 폴더 것만)
export async function discardUploadAction(pathname) {
  const user = await currentUser();
  if (!user || !validPath(ownerKey(user.email), pathname)) return;
  await delBlobs([pathname]);
}
