// AI 답변용 조문 찾기: 질문 문장에서 핵심 단어를 뽑아, 관련 있는 조문을 점수 순으로 고릅니다.
// (통합검색은 "모든 단어가 들어간 조문"만 찾지만, 질문 문장에는 그 방식이 맞지 않습니다)
import { query } from '@/lib/db';

// 단어 끝에 붙는 조사·어미 (긴 것부터 지웁니다)
const TAILS = ['으로부터', '에서는', '에서도', '으로는', '이라도', '하려면', '하려고', '해야하나', '해야해', '해야', '하는지', '되는지', '인지', '인가', '할까', '하나요', '되나요', '인가요', '나요', '까요',
  '에서', '에게', '으로', '부터', '까지', '처럼', '보다', '하고', '이랑', '하면', '되면', '이면', '라면', '인데', '는데', '했어', '해요', '돼요',
  '은', '는', '이', '가', '을', '를', '에', '의', '로', '와', '과', '도', '만', '요', '야', '나', '지', '면'];
const STOP = new Set(['어떻게', '얼마', '얼마까지', '얼마나', '무엇', '뭐야', '뭐', '언제', '어디', '누가', '왜', '있어', '있나', '있는', '있을', '없어', '없나', '되나', '되는', '하는', '하면', '해야', '경우', '관련', '대해', '대한', '알려줘', '알려', '주세요', '수', '것', '그', '이', '저', '좀', '가능', '가능해', '가능한가', '정도', '어느', '같은', '그리고', '또는', '쓸', '쓸수', '할', '될', '돼', '해', '가면', '오면', '하나', '달라', '다른', '다르', '해야', '가요', '해도', '되요', '맞아', '맞나']);

// 같은 뜻으로 함께 찾을 말
const SYN = { 'r&d': ['연구개발'], 'rnd': ['연구개발'], '해외출장': ['국외출장', '국외여비'], '출장비': ['여비'], '숙박비': ['숙박'], '인건비': ['인건비'], '간접비': ['간접비'], '알바': ['단시간근로'], '야근': ['초과근무', '시간외'] };

// 조사를 뗀 낱말만 (같은 뜻 말은 빼고)
export const synonyms = (w) => Object.entries(SYN).filter(([k]) => w.includes(k)).flatMap(([, v]) => v);
export function baseWords(text) {
  const out = new Set();
  for (let w of String(text).split(/[\s,.?!·…"'“”‘’()\[\]{}<>/]+/)) {
    w = w.trim();
    if (!w) continue;
    for (let i = 0; i < 2; i++) { // 조사를 두 번까지 떼어 냅니다 ("교내연구비로는" → "교내연구비")
      const t = TAILS.find((x) => w.length - x.length >= 2 && w.endsWith(x));
      if (t) w = w.slice(0, -t.length);
    }
    w = w.toLowerCase();
    if (w.length >= 2 && !STOP.has(w)) out.add(w);
  }
  return [...out].slice(0, 12);
}

export function keywords(text) {
  return [...new Set(baseWords(text).flatMap((w) => [w, ...synonyms(w)]))].slice(0, 12);
}

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// 질문과 관련 있는 조문 상위 limit개 (본문 포함)
export async function findArticles(text, limit = 16) {
  const terms = keywords(text);
  if (!terms.length) return [];
  const params = terms.map((t) => `%${t.replace(/[\\%_]/g, '\\$&')}%`);
  const hay = `lower(regexp_replace(concat_ws(' ', l.name, l.short, a.title, a.body), '\\s+', '', 'g'))`;
  const { rows } = await query(
    `select l.id as law, l.name, l.short, l.kind, a.slug, a.no, a.title, a.body
     from articles a join laws l on l.id = a.law_id
     where ${params.map((_, i) => `${hay} like $${i + 1}`).join(' or ')}
     limit 1500`,
    params
  );
  // 드문 단어일수록 점수를 크게 (흔한 단어 하나로 순위가 정해지지 않도록)
  const df = Object.fromEntries(terms.map((t) => [t, rows.filter((r) => norm(r.name + r.short + r.title + r.body).includes(t)).length || 1]));
  const scored = rows.map((r) => {
    const body = norm(r.body), title = norm(r.title), name = norm(r.name + r.short);
    let score = 0, hit = 0;
    for (const t of terms) {
      const w = Math.log(1 + rows.length / df[t]);
      let s = 0;
      if (title.includes(t)) s += 3;
      if (name.includes(t)) s += 2;
      if (body.includes(t)) s += 1 + Math.min(2, (body.split(t).length - 2) * 0.3);
      if (s) hit++;
      score += s * w;
    }
    score *= 1 + hit / terms.length; // 여러 단어가 함께 들어 있을수록 가산
    if (r.slug === 'addenda') score *= 0.3; // 부칙은 뒤로
    return { ...r, score };
  });
  return scored.sort((a, b) => b.score - a.score).slice(0, limit)
    .map(({ score, ...r }) => ({ ...r, body: r.body.length > 1800 ? r.body.slice(0, 1800) + ' …(이하 생략)' : r.body }));
}
