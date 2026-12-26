// 정부연구비 사용 Q&A 사례집(2026. 6., 한국연구재단·전국대학연구산학협력관리자협회)의 질문과 답. 포켓북 '찾기'의 A.I.가 근거로 씁니다. (서버에서만 씀)
// 남의 저작물이므로 원문은 GitHub에 두지 않고 DB(casebook)에만 둡니다. 이 파일에 원문을 다시 넣지 마세요.
// 법령·교내 규정이 아니라 안내 자료이므로, 조문과 다르면 조문이 먼저입니다. 새 사례집으로 바꾸면 lib/pocketfind.js의 RULE을 올리세요.
// n 번호, t 제목, q 자세한 질문, a 답, r 답에 적힌 조문
import { query } from '@/lib/db';

export const CASEBOOK = '정부연구비 사용 Q&A 사례집(2026. 6.)';

// ── 질문과 비슷한 사례 고르기 ── 두 글자씩 겹치는 정도. 드문 말일수록 크게 봄
const norm = (s) => String(s || '').toLowerCase().replace(/[^가-힣a-z0-9]+/g, ' ').trim();
const grams = (s) => { const o = new Set(); for (const w of norm(s).split(' ')) for (let i = 0; i < w.length - 1; i++) o.add(w.slice(i, i + 2)); return o; };
let book = [], df = new Map(), at = 0;
async function load() {
  if (Date.now() - at < (book.length ? 3600_000 : 60_000)) return;
  try {
    const { rows } = await query('select n, t, q, a, r from casebook order by n');
    const next = rows.map((c) => ({ c, q: grams(`${c.t} ${c.q}`), a: grams(c.a) })), cnt = new Map();
    for (const b of next) for (const g of new Set([...b.q, ...b.a])) cnt.set(g, (cnt.get(g) || 0) + 1);
    book = next; df = cnt;
  } catch (e) { console.error('사례집 읽기 실패', e?.message); } // 못 읽으면 앞서 읽은 것, 없으면 조문만으로 답함
  at = Date.now();
}
// 점수까지 함께: [{ c, s }]
export async function rankCases(q, more = '', n = 5) {
  await load();
  const main = grams(q), side = grams(more), top = Math.log(book.length + 1);
  const wt = (g) => Math.log((book.length + 1) / (df.get(g) || book.length + 1)) / top;
  return book.map(({ c, q: x, a }) => {
    let s = 0;
    for (const g of main) s += wt(g) * (x.has(g) ? 1 : a.has(g) ? 0.5 : 0);
    for (const g of side) if (!main.has(g)) s += wt(g) * (x.has(g) ? 0.3 : a.has(g) ? 0.15 : 0);
    return { c, s: s / Math.sqrt(12 + x.size) };
  }).filter((x) => x.s > 0.12).sort((x, y) => y.s - x.s).slice(0, n);
}
export const findCases = async (q, more = '', n = 5) => (await rankCases(q, more, n)).map((x) => x.c);
export async function caseOf(n) { await load(); return book.find((b) => b.c.n === Number(n))?.c || null; }
