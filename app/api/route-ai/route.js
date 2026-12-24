// 길찾기 A.I. 추천: 저장된 경로가 있으면 바로, 없으면 AI로 새로 짬
import { after } from 'next/server';
import { currentUser } from '@/auth';
import { aiEnabled } from '@/lib/aikey';
import { useOne, giveBack } from '@/lib/aiusage';
import { aiErrorText } from '@/lib/aicall';
import { can } from '@/lib/usersdb';
import { buildRefs } from '@/lib/refs';
import { savedRoute, makeRoute, dropRoute, routeKeys, cleanSkip, cleanAvoid } from '@/lib/navi';

export const maxDuration = 60;

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const q = String(body.q || '').trim().slice(0, 200);
  const alt = body.alt === true;   // 두 번째 추천(다른 관점)
  if (!q) return Response.json({ error: '상황을 적어 주세요.' }, { status: 400 });
  try {
    const skip = cleanSkip(body.skip), avoid = cleanAvoid(body.avoid);   // 버린 경로가 있으면 저장된 경로를 쓰지 않고 새로 짬
    let route = skip.length || avoid.length ? null : await savedRoute(q, alt);
    if (!route) {
      const user = await currentUser().catch(() => null);
      if (!user) return Response.json({ error: 'login' }, { status: 401 });
      if (!aiEnabled()) return Response.json({ error: 'A.I. 추천은 준비 중이에요.' }, { status: 503 });
      if (await useOne(user.email) < 0) return Response.json({ error: '오늘 AI 사용 횟수를 모두 썼어요. 내일 다시 써 주세요.' }, { status: 429 });
      try { route = await makeRoute(q, (p) => after(() => p), alt, { skip, avoid }); } catch (e) {
        console.error('경로 추천 실패', e?.message);
        await giveBack(user.email).catch(() => {}); // 실패하면 횟수를 돌려줌
        return Response.json({ error: aiErrorText(e) }, { status: 502 });
      }
      if (!route) return Response.json({ none: true });
    }
    const { items } = await buildRefs(routeKeys(route), [], route.notes);
    return Response.json({ route: { ...route, notes: undefined }, items });
  } catch (e) {
    console.error('길찾기 오류', e?.message);
    return Response.json({ error: '경로를 찾지 못했어요. 잠시 후 다시 해 주세요.' }, { status: 500 });
  }
}

// 관리자: 저장된 경로 지우기 (다시 짜기)
export async function DELETE(req) {
  const user = await currentUser().catch(() => null);
  if (!user || !(await can(user.email, 'ai'))) return Response.json({ error: '이 일을 할 권한이 없어요.' }, { status: 403 });
  const { q, alt } = await req.json().catch(() => ({}));
  await dropRoute(q, alt === true);
  return Response.json({ ok: true });
}
