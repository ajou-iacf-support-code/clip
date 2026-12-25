// 규정 비교: 지금 CLIP의 조문과 규정 사이트의 조문에서 달라진 줄만 뽑습니다
const show = (l) => (l.startsWith('|') ? l.replace(/^\| | \|$/g, '').split(' | ').filter((c) => c && c !== '^' && c !== '<').join(' · ').replace(/↵/g, ' ') : l).trim();
// 개정 표시·띄어쓰기·문장부호 차이는 바뀐 것으로 보지 않음
const key = (l) => show(l).replace(/<그림>/g, '').replace(/[<\[(〈][^<>()\[\]〈〉]*(개정|신설|삭\s*제|전문)[^<>()\[\]〈〉]*[>\])〉]/g, (m) => (/삭\s*제/.test(m) ? '삭제' : '')).replace(/[\s.,·ㆍ․‧;:"'“”‘’「」『』()\-–]/g, '');

// 가장 긴 공통 부분 (너무 길면 앞뒤 같은 곳만 맞춤)
function align(a, b, eq) {
  let s = 0, e = 0; const out = [];
  while (s < a.length && s < b.length && eq(a[s], b[s])) s++;
  while (e < a.length - s && e < b.length - s && eq(a[a.length - 1 - e], b[b.length - 1 - e])) e++;
  const A = a.slice(s, a.length - e), B = b.slice(s, b.length - e), n = A.length, m = B.length;
  for (let i = 0; i < s; i++) out.push(['=', a[i], b[i]]);
  if (n * m > 2_000_000) { A.forEach((x) => out.push(['-', x])); B.forEach((x) => out.push(['+', null, x])); }
  else {
    const W = m + 1, L = new Uint16Array((n + 1) * W);
    for (let i = n - 1; i >= 0; i--) for (let j = m - 1; j >= 0; j--) L[i * W + j] = eq(A[i], B[j]) ? L[(i + 1) * W + j + 1] + 1 : Math.max(L[(i + 1) * W + j], L[i * W + j + 1]);
    let i = 0, j = 0;
    while (i < n || j < m) {
      if (i < n && j < m && eq(A[i], B[j])) out.push(['=', A[i++], B[j++]]);
      else if (i < n && (j >= m || L[(i + 1) * W + j] >= L[i * W + j + 1])) out.push(['-', A[i++]]);
      else out.push(['+', null, B[j++]]);
    }
  }
  for (let i = e; i > 0; i--) out.push(['=', a[a.length - i], b[b.length - i]]);
  return out;
}
const toks = (s) => s.match(/\d[\d,.]*|[가-힣A-Za-z]+|\s+|./g) || [];
// 한 줄 안에서 달라진 말: [[0 같음 | 1 다름, 글], …]
function words(x, y) {
  const a = [], b = [], add = (r, d, t) => { const l = r[r.length - 1]; if (l && l[0] === d) l[1] += t; else r.push([d, t]); };
  for (const [o, p, q] of align(toks(x), toks(y), (m, n) => m === n)) { if (o === '=') { add(a, 0, p); add(b, 0, q); } else if (o === '-') add(a, 1, p); else add(b, 1, q); }
  return [a, b];
}
const cut = (s) => (s.length > 500 ? `${s.slice(0, 500)}…` : s);

export function diffArticles(old, now) {
  const by = new Map(old.map((a) => [a.slug, a])), left = new Set(by.keys()), list = [];
  const n = { mod: 0, add: 0, del: 0 };
  const whole = (a, side) => ({ no: a.no, title: a.title, rows: a.text.slice(0, 6).map((l) => [side ? [] : [[1, cut(show(l))]], side ? [[1, cut(show(l))]] : []]), more: Math.max(0, a.text.length - 6) });
  for (const b of now) {
    const a = by.get(b.slug);
    if (!a) { n.add++; list.push({ st: 'add', ...whole(b, 1) }); continue; }
    left.delete(b.slug);
    // 부칙은 덧붙은 줄이 많고 뜻이 적으므로 비교하지 않음
    if (b.slug === 'addenda') continue;
    const A = a.text.map((l) => ({ l, k: key(l) })).filter((x) => x.k && x.k !== key(a.title)), B = b.text.map((l) => ({ l, k: key(l) })).filter((x) => x.k && x.k !== key(b.title));
    if (A.map((x) => x.k).join('') === B.map((x) => x.k).join('') && key(a.title) === key(b.title)) continue;
    // 예전 별표가 표 모양 없이 글로만 들어 있으면 줄끼리 견줄 수 없음
    const grid = (t) => t.filter((l) => l.startsWith('|')).length;
    if (grid(b.text) > 3 && !grid(a.text)) { n.mod++; list.push({ st: 'mod', no: b.no, title: b.title, rows: [], more: 0, memo: '지금 CLIP에는 표가 글로만 들어 있어 줄마다 견줄 수 없어요. 반영하면 표 모양으로 바뀝니다.' }); continue; }
    const rows = []; let m = [], p = [];
    const flush = () => { for (let i = 0; i < Math.max(m.length, p.length); i++) rows.push([m[i], p[i]]); m = []; p = []; };
    if (key(a.title) !== key(b.title)) rows.push([`(${a.title})`, `(${b.title})`]);
    for (const [o, x, y] of align(A, B, (u, v) => u.k === v.k)) { if (o === '=') flush(); else if (o === '-') m.push(show(x.l)); else p.push(show(y.l)); }
    flush();
    n.mod++;
    list.push({ st: 'mod', no: b.no, title: b.title, more: Math.max(0, rows.length - 8), rows: rows.slice(0, 8).map(([x, y]) => (x && y ? words(cut(x), cut(y)) : [x ? [[1, cut(x)]] : [], y ? [[1, cut(y)]] : []])) });
  }
  for (const s of left) { const a = by.get(s); if (s === 'addenda') continue; n.del++; list.push({ st: 'del', ...whole(a, 0) }); }
  return { n, list };
}
