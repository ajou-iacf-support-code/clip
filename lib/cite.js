// A.I. 답변이 근거로 든 조문에서, 답변 문장과 가장 비슷한 항·호 찾기 (AI를 다시 부르지 않음)
import { splitBody, usable, snippet, plain } from '@/lib/clause';

const norm = (s) => String(s ?? '').replace(/퍼센트/g, '%').replace(/[\s*,.ㆍ·"'“”‘’()<>\[\]]+/g, '').toLowerCase();
const grams = (s) => { const o = new Set(); for (let i = 0; i < s.length - 1; i++) o.add(s.slice(i, i + 2)); return o; };
const nums = (s) => String(s).replace(/퍼센트/g, '%').replace(/,/g, '').match(/\d+(?:만|천|억)?(?:%|원|일|개월|년)?/g) || [];

// → [{ key, law, slug, short, no, title, kind, at, t }] (답변에 나온 순서, 많아야 6곳)
export function pinAnswer(answer, arts) {
  const text = String(answer).split('<<추가질문>>')[0];
  const out = new Map();
  const segs = [...text.matchAll(/([^\n]*?)((?:\s*\[\d+(?:\s*,\s*\d+)*\])+)/g)];
  for (const [, said, refs] of segs) {
    const g = grams(norm(said)), ns = new Set(nums(said));
    if (g.size < 4) continue;
    for (const n of new Set((refs.match(/\d+/g) || []).map(Number))) {
      const a = arts[n - 1];
      if (!a || a.slug === 'addenda') continue;
      let best = null;
      splitBody(a.full ?? a.body).forEach((p, i) => {
        if (!usable(p.t)) return;
        const h = grams(norm(p.t));
        let same = 0;
        for (const x of g) if (h.has(x)) same++;
        const s = same / Math.sqrt(g.size * Math.max(h.size, 12)) + nums(p.t).filter((x) => /\D/.test(x) && ns.has(x)).length * 0.12;
        if (!best || s > best.s) best = { s, i, p };
      });
      if (!best || best.s < 0.18) continue;
      const key = `${a.law}/${a.slug}#${best.i}`;
      // 답변이 여러 호를 함께 말했으면 (예: 학사·석사·박사 금액) 그 호들을 묶어서 보여 줌
      const hang = best.p.at.replace(/\s*제\d+호.*$/, '');
      const sib = /제\d+호/.test(best.p.at) ? splitBody(a.full ?? a.body).filter((p) => /제\d+호/.test(p.at) && p.at.replace(/\s*제\d+호.*$/, '') === hang && p.t.length <= 70) : [];
      const many = sib.length > 1 && sib.filter((p) => nums(p.t).some((x) => /\D/.test(x) && ns.has(x))).length > 1;
      if (!out.has(key)) out.set(key, { key, law: a.law, slug: a.slug, short: a.short, no: a.no, title: a.title || '', kind: a.kind, at: many ? hang : best.p.at, t: many ? sib.map((p) => plain(p.t)).join(' · ').slice(0, 200) : snippet(best.p.t, nums(said).filter((x) => /\D/.test(x)), 150) });
    }
  }
  return [...out.values()].slice(0, 6);
}
