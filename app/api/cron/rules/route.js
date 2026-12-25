// 일주일에 한 번(월요일 아침) Vercel이 부르는 주소: 규정 사이트의 목록만 확인합니다. CLIP의 규정은 바꾸지 않아요.
import { checkSite, lastCheck } from '@/lib/rulesite';

export const dynamic = 'force-dynamic';
export const maxDuration = 60;

export async function GET(req) {
  const key = process.env.CRON_SECRET;
  if (key && req.headers.get('authorization') !== `Bearer ${key}`) return new Response('no', { status: 401 });
  try {
    const { ok } = await lastCheck();
    // 누가 이 주소를 여러 번 열어도 규정 사이트에 자주 가지 않게
    if (Date.now() - ok < 20 * 3600_000) return Response.json({ ok: true, skip: true });
    return Response.json({ ok: true, count: await checkSite() });
  } catch (e) { console.error('규정 확인 실패', e?.message); return Response.json({ ok: false }, { status: 500 }); }
}
