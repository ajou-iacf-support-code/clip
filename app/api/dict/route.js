import { getDictCards } from '@/lib/dict';

// 용어 카드 내용: 화면에 보이는 단어들만 받아 갑니다 (한 번에 최대 80개)
export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const terms = (Array.isArray(body.terms) ? body.terms : []).map(String).filter(Boolean).slice(0, 80);
  if (!terms.length) return Response.json({ cards: {} });
  return Response.json({ cards: await getDictCards(terms) });
}
