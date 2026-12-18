// 법령 원문 읽기 (content/laws 폴더의 JSON 파일)
// 새 법령은 content/laws/<id>.json 으로 넣고 아래 목록에 한 줄 추가합니다.
import audit from '@/content/laws/audit.json';
import info from '@/content/laws/info.json';
import travel from '@/content/laws/travel.json';

export const LAWS = [audit, info, travel];

export const getLaw = (id) => LAWS.find((l) => l.id === id);

export const artLabel = (law, slug) => {
  const a = law?.articles.find((x) => x.slug === slug);
  return a ? `${law.short} ${a.no}` : '';
};

const norm = (s) => s.replace(/\s+/g, '').toLowerCase();

export function searchLaws(q, limit = 80) {
  const terms = q.trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];
  const hits = [];
  for (const l of LAWS) {
    for (const a of l.articles) {
      const body = a.text.join(' ');
      const hay = norm(l.name + l.short + a.no + a.title + body);
      if (!terms.every((t) => hay.includes(norm(t)))) continue;
      const score = terms.reduce((n, t) =>
        n + (norm(a.title).includes(norm(t)) ? 10 : 0) + (norm(l.name + l.short).includes(norm(t)) ? 3 : 0), 0);
      const i = body.indexOf(terms[0]);
      const s = Math.max(0, i - 40);
      const snippet = i < 0
        ? body.slice(0, 110) + (body.length > 110 ? '…' : '')
        : (s > 0 ? '…' : '') + body.slice(s, i + 80) + (i + 80 < body.length ? '…' : '');
      hits.push({ law: l.id, short: l.short, slug: a.slug, no: a.no, title: a.title, snippet, score });
    }
  }
  return hits.sort((x, y) => y.score - x.score).slice(0, limit);
}
