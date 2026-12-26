// 사전 첫 화면: 자주 찾는 단어 순서대로 관련 용어 묶음 (서버와 화면이 같이 씀)
const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// 단어와 관련된 용어: 똑같은 것 → 그 단어로 시작 → 정의 있는 것 순
export function relatedOf(word, terms) {
  const w = norm(word);
  if (!w) return [];
  const score = (t) => { const n = norm(t.term); return (n === w ? 0 : n.startsWith(w) ? 1 : 2) * 2 + (t.type === 'def' ? 0 : 1); };
  return terms.filter((t) => norm(t.term).includes(w) || w.includes(norm(t.term))).sort((a, b) => score(a) - score(b));
}

// [{ word, rank, list }] — 관련 용어가 없는 단어는 뺌, 같은 용어는 한 번만
export function hotGroups(hot, terms, per = 4) {
  const seen = new Set(), out = [];
  hot.forEach((h, i) => {
    const w = norm(h.term);
    const all = relatedOf(h.term, terms);
    const near = all.filter((t) => norm(t.term).includes(w));   // 이 단어가 들어간 용어 (학생인건비 → 학생인건비통합관리)
    // 문장으로 찾은 경우엔 그 안에 든 용어. 더 긴 용어의 조각은 뺌 (연구활동비 → '활동' 제외)
    const parts = near.some((t) => norm(t.term) === w) ? [] : all.filter((t) => !near.includes(t))
      .sort((a, b) => norm(b.term).length - norm(a.term).length)
      .filter((t, j, arr) => !arr.slice(0, j).some((o) => norm(o.term).includes(norm(t.term))));
    const list = [...near, ...parts].filter((t) => !seen.has(t.term)).slice(0, per);
    if (!list.length) return;
    list.forEach((t) => seen.add(t.term));
    out.push({ word: h.term, rank: h.n ? i + 1 : 0, list });
  });
  return out;
}

// 단어(용어)가 아니라 문장으로 물었는지. 사전에 있는 용어면 길어도 단어로 봄
const ENDS = /(나요|까요|가요|는지|은지|인지|한지|니까|습니까|습니다|어요|아요|해요|돼요|되요|하나|되나|있나|없나|할까|될까|주세요|려면|으면|하면|때는?|방법은|뭐야|뭔가)$/;
export function isSentence(text, terms = []) {
  const t = String(text || '').trim().replace(/\s+/g, ' ');
  if (!t || terms.some((x) => norm(x.term) === norm(t))) return false;
  const n = t.split(' ').length;
  return /[?？]/.test(t) || n >= 4 || t.length > 20 || (n >= 2 && ENDS.test(t)) || (t.length >= 8 && ENDS.test(t));
}
