// 검색 결과를 나누는 갈래: 연구비(교내·교외), 지역(국내·국외), 출처(교내 규정·법령)
// 넓게 찾은 뒤 사람이 골라서 좁혀 가도록 씁니다 (화면과 서버가 같이 씀)
export const FACETS = [
  { key: 'fund', name: '연구비', vals: [['in', '교내연구비'], ['out', '교외연구비']] },
  { key: 'place', name: '지역', vals: [['home', '국내'], ['abroad', '국외']] },
  { key: 'src', name: '출처', vals: [['rule', '교내 규정'], ['law', '법령']] }
];
export const scopeName = (f, v) => FACETS.find((x) => x.key === f)?.vals.find((x) => x[0] === v)?.[1] || '';

// 규정 이름으로 어느 연구비 기준인지 (둘 다에 쓰는 규정은 빈칸)
const OUT = /교외|산단\s*구매관재|산단\s*학생연구자|국가연구개발|연구개발혁신법|혁신법|이공계|과학기술분야 연구개발사업|연구시설 장비비 통합관리/;
export const fundOf = (name) => (/교내연구비/.test(name) ? 'in' : OUT.test(name) ? 'out' : '');
// 조문 글로 국내·국외 (둘 다 말하면 둘 다)
export function placeOf(text) {
  const s = String(text).replace(/국\s*내ㆍ외|국\s*내외|국\s*내·외/g, '국내 국외');
  return [/국내|시내|시외|근무지/.test(s) && 'home', /국외|해외|외국/.test(s) && 'abroad'].filter(Boolean);
}
export const inScope = (x, f, v) => (f === 'place' ? x.place?.includes(v) : x[f] === v);

// 골고루: 가장 맞는 것부터, 빠진 갈래의 가장 맞는 것을 끼워 넣어 n개
export function spread(list, n) {
  const out = list.slice(0, 1);
  for (const { key, vals } of FACETS) {
    const has = vals.filter(([v]) => list.some((x) => inScope(x, key, v)));
    if (has.length < 2) continue;
    for (const [v] of has) if (!out.some((x) => inScope(x, key, v))) out.push(list.find((x) => inScope(x, key, v)));
  }
  for (const x of list) if (out.length < n && !out.includes(x)) out.push(x);
  return out.slice(0, n);
}
