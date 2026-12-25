// 일주일에 한 번(월요일 아침) Vercel이 부르는 주소: 바뀐 규정과 법령이 있는지만 확인합니다. CLIP의 내용은 바꾸지 않아요.
import { checkSite, lastCheck } from '@/lib/rulesite';
import { cleanLogs } from '@/lib/signal';
import { checkLaws, lastLawCheck } from '@/lib/lawsite';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req) {
  const key = process.env.CRON_SECRET;
  if (key && req.headers.get('authorization') !== `Bearer ${key}`) return new Response('no', { status: 401 });
  // 누가 이 주소를 여러 번 열어도 자주 가지 않게. 한쪽이 실패해도 다른 쪽은 확인
  const one = async (last, check, label) => {
    try { return Date.now() - (await last()).ok < 20 * 3600_000 ? 'skip' : await check(); }
    catch (e) { console.error(`${label} 확인 실패`, e?.message); return 'fail'; }
  };
  const [rules, laws] = await Promise.all([one(lastCheck, checkSite, '교내 규정'), one(lastLawCheck, checkLaws, '법령')]);
  await cleanLogs().catch(() => {});
  return Response.json({ rules, laws }, { status: rules === 'fail' || laws === 'fail' ? 500 : 200 });
}
