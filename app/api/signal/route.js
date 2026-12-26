// 검색 기록 주고받기 (CLIP ↔ 연구비 포켓북)
// POST: 검색어와 열어 본 조문을 남김. 포켓북이 질문({t:'ask', q})을 보내면 관리자가 확정한 조문을, 찾는 문장({t:'find', q, ty, tops})을 보내면 A.I.의 답과 근거 조문, 뜻이 맞는 포켓북 항목을 돌려줌. GET: 두 사이트에서 많이 찾은 검색어
import { record, hotTerms, pocketArts } from '@/lib/signal';

import { pocketFind } from '@/lib/pocketfind';

export const maxDuration = 60;
export const dynamic = 'force-dynamic';
const POCKET = (process.env.POCKET_ORIGIN || 'https://ajou-iacf-support-code.github.io').replace(/\/$/, '');

// 한 곳에서 너무 많이 보내면 받지 않음 (서버 메모리에만 잠깐 두고 저장하지 않음)
const seen = new Map();
function tooMany(ip, most = 60) {
  const now = Date.now();
  if (seen.size > 5000) seen.clear();
  const s = seen.get(ip);
  if (!s || now - s.at > 60_000) { seen.set(ip, { at: now, n: 1 }); return false; }
  return ++s.n > most;
}

export async function POST(req) {
  const from = req.headers.get('origin') || '', host = req.headers.get('x-forwarded-host') || req.headers.get('host');
  let same = false;
  try { same = new URL(from).host === host; } catch { /* 주소가 없거나 잘못됨 */ }
  const src = from === POCKET ? 'pocket' : same ? 'clip' : '';
  const headers = src === 'pocket' ? { 'access-control-allow-origin': POCKET, vary: 'origin' } : {};
  if (!src) return new Response(null, { status: 403 });
  if (tooMany((req.headers.get('x-forwarded-for') || '').split(',')[0])) return new Response(null, { status: 429, headers });
  try {
    const text = await req.text();
    if (text.length > 2000) return new Response(null, { status: 413, headers });
    const b = JSON.parse(text);
    if (b?.t === 'ask') return Response.json({ arts: src === 'pocket' ? await pocketArts(b.q) : [] }, { headers: { ...headers, 'cache-control': 'no-store' } });
    if (b?.t === 'find') {
      const off = src !== 'pocket' || tooMany(`find ${(req.headers.get('x-forwarded-for') || '').split(',')[0]}`, 12);
      const r = off ? { state: 'off' } : await pocketFind(b.q, b.ty, b.tops, b.book === 1).catch((e) => { console.error('포켓북 답 찾기 실패', e?.message); return { state: 'off' }; });
      return Response.json(r, { headers: { ...headers, 'cache-control': 'no-store' } });
    }
    await record(src, b);
  } catch (e) { if (!(e instanceof SyntaxError)) console.error('검색 기록 실패', e?.message); }
  return new Response(null, { status: 204, headers });
}

export async function GET() {
  let terms = [];
  try { terms = await hotTerms(); } catch (e) { console.error('많이 찾는 검색어 실패', e?.message); }
  return Response.json({ terms }, { headers: { 'access-control-allow-origin': POCKET, 'cache-control': 'public, s-maxage=1800, stale-while-revalidate=86400' } });
}
