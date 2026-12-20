// 팁 쓰기에서 '조문 찾아 연결'할 때 쓰는 조문 검색
import { searchLaws } from '@/lib/laws';

export async function GET(req) {
  const q = (new URL(req.url).searchParams.get('q') || '').trim().slice(0, 40);
  if (!q) return Response.json([]);
  const hits = await searchLaws(q, 12);
  return Response.json(hits.map((h) => ({ key: `${h.law}/${h.slug}`, label: `${h.short} ${h.no}`, title: h.title })));
}
