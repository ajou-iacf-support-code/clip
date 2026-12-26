// 길찾기 '다시 추천': 버린 경로에 나온 조문·팁을 빼고 규정과 공개 팁에서 다시 찾음 (AI를 쓰지 않음)
import { currentUser } from '@/auth';
import { matchLaws } from '@/lib/navimatch';
import { findLink } from '@/lib/asklink';
import { routeKeys, cleanSkip } from '@/lib/navi';

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const q = String(body.q || '').trim().slice(0, 200);
  if (!q) return Response.json({ error: '상황을 적어 주세요.' }, { status: 400 });
  try {
    const user = await currentUser().catch(() => null);
    const { link } = await findLink(q).catch(() => ({ link: null }));
    const r = await matchLaws(q, { files: Boolean(user), skip: cleanSkip(body.skip), pins: link?.arts });
    const by = Object.fromEntries((r.items || []).map((i) => [i.key, i]));
    const paths = r.paths.map((p) => ({ ...p, name: p.id === 'law' ? '새로 짠 법령·규정 경로' : p.name, items: [...new Set(routeKeys(p.route))].map((k) => by[k]).filter(Boolean) }));
    return Response.json({ paths, n: r.n });
  } catch (e) {
    console.error('다시 추천 실패', e?.message);
    return Response.json({ error: '경로를 다시 찾지 못했어요. 잠시 후 다시 해 주세요.' }, { status: 500 });
  }
}
