// 통합검색·길찾기의 업무팁 칸에 보여 줄 정부연구비 Q&A 사례집의 답 (로그인한 사람에게만. 원문은 DB에 있음)
import { findCase, OUT } from '@/lib/cases';
import { CASEBOOK, rankCases, caseOf } from '@/lib/pocketcases';

const item = (c, only = false) => ({ kind: 'case', key: `case:${c.n}`, title: `Q${c.n}. ${c.t.replace(/\?+$/, '?')}`, by: CASEBOOK, href: `/cases/${c.n}`, line: c.a.replace(/\s+/g, ' '), only, s: 1 });

// 질문에 맞는 사례: 뜻이 같은 질문으로 정리해 둔 사례 먼저, 그다음 글이 많이 겹치는 사례
export async function casesFor(q, max = 2, min = 0.42) {
  if (OUT.test(q)) return []; // 교내연구비·산업체 과제는 기준이 달라 쓰지 않음
  const hit = findCase(q)?.c, one = hit && await caseOf(hit.n), out = one ? [{ c: one, only: Boolean(hit.only) }] : [];
  for (const { c, s } of await rankCases(q, '', max)) if (s >= min && out.length < max && c.n !== one?.n) out.push({ c, only: false });
  return out;
}

export async function caseTips(q, skip = new Set()) {
  try {
    return (await casesFor(q)).map((x) => item(x.c, x.only)).filter((x) => !skip.has(x.key));
  } catch (e) { console.error('사례집 찾기 실패', e?.message); return []; }
}
