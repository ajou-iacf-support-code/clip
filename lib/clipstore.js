// 이 브라우저에만 저장되는 개인 기록 (찾아본 업무, 최근 본 조문, 메모, 보기 설정)
export const KEYS = { hist: 'clip:history', arts: 'clip:recentArts', memo: 'clip:memo', theme: 'clip:theme', fs: 'clip:fs', copies: 'clip:copies' };

export function load(key, fallback) {
  try {
    const v = localStorage.getItem(key);
    return v ? JSON.parse(v) : fallback;
  } catch {
    return fallback;
  }
}

export function save(key, value) {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {}
  try {
    window.dispatchEvent(new Event('clip:store'));
  } catch {}
}

// 검색 한 번 = 기록 하나. 같은 검색어는 맨 위로 올리고 별표는 유지합니다. 최대 100개.
export function saveHistory(entry) {
  const list = load(KEYS.hist, []);
  const old = list.find((x) => x.q === entry.q);
  save(KEYS.hist, [{ ...entry, fav: old?.fav || false, at: Date.now() }, ...list.filter((x) => x.q !== entry.q)].slice(0, 100));
}

// 최근 본 조문 5개
export function addRecentArt(a) {
  const list = load(KEYS.arts, []);
  save(KEYS.arts, [a, ...list.filter((x) => x.href !== a.href)].slice(0, 5));
}

// 복사 모음: 종류(sum 요약 / art 조문 / link 링크)마다 최근 10개
export function kindOf(text) {
  const t = String(text || '').trim();
  if (/^https?:\/\/\S+$/.test(t)) return 'link';
  if (/제\s*\d+\s*조/.test(t)) return 'art';
  return 'sum';
}
export function addCopy(text, kind, from = '') {
  const t = String(text || '').trim();
  if (!t) return;
  const k = kind || kindOf(t);
  const all = load(KEYS.copies, { sum: [], art: [], link: [] });
  const list = (all[k] || []).filter((x) => x.text !== t);
  save(KEYS.copies, { ...all, [k]: [{ text: t.slice(0, 4000), from, at: Date.now() }, ...list].slice(0, 10) });
}
