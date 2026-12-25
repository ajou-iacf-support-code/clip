'use server';
// 규정 최신화 (관리자와, 규정 최신화를 맡은 부관리자)
import { revalidatePath } from 'next/cache';
import { currentUser } from '@/auth';
import { can, logAdmin } from '@/lib/usersdb';
import { clearDict } from '@/lib/dict';
import { clearRoutes } from '@/lib/navi';
import { checkSite, compareRule, applyRule, skipRule } from '@/lib/rulesite';
import { checkLaws, compareLaw, applyLaw } from '@/lib/lawsite';

const NO = { error: '이 일을 할 권한이 없어요.' };
async function admin() {
  const u = await currentUser();
  return u && (await can(u.email, 'rules')) ? u : null;
}
const run = async (job) => {
  const me = await admin();
  if (!me) return NO;
  try { return await job(me); } catch (e) { return { error: e.message || '하지 못했어요. 잠시 뒤 다시 해 주세요.' }; }
};

export const checkAction = async () => run(async () => ({ total: await checkSite() }));
export const compareAction = async (sid) => run(() => compareRule(sid));
export const applyAction = async (sid) => run(async (me) => {
  const r = await applyRule(sid);
  await logAdmin(me.email, `규정 최신화 ${r.replaced ? '반영' : '추가'}: ${r.name} (시행 ${r.enforced})`);
  await clearRoutes();
  revalidatePath('/', 'layout'); // 법령 원문·검색에 바로 반영
  return { name: r.name, warn: r.warn };
});
// 여러 건을 반영한 뒤 한 번만: 용어 사전 다시 만들기
export const finishAction = async () => run(async () => { await clearDict(); return {}; });
export const skipAction = async (sid, on) => run(async (me) => {
  const name = await skipRule(sid, Boolean(on), me.email);
  await logAdmin(me.email, `규정 최신화 ${on ? '빼 두기' : '빼 둔 것 되돌리기'}: ${name}`);
  await clearRoutes();
  revalidatePath('/', 'layout');
  return { name };
});

// ── 법령 ──
export const checkLawAction = async () => run(async () => ({ total: await checkLaws() }));
export const compareLawAction = async (id) => run(() => compareLaw(id));
export const applyLawAction = async (id) => run(async (me) => {
  const r = await applyLaw(id);
  await logAdmin(me.email, `법령 최신화 반영: ${r.name} (시행 ${r.enforced})`);
  await clearRoutes();
  revalidatePath('/', 'layout');
  return { name: r.name, warn: r.warn };
});
