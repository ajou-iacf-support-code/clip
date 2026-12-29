// 조문 본문을 항·호·목으로 나누기 (화면과 서버가 같이 씀)
import { unitIn, unitOfHead, cellUnits } from '@/lib/units';

const C = '①②③④⑤⑥⑦⑧⑨⑩⑪⑫⑬⑭⑮⑯⑰⑱⑲⑳';
const MID = new RegExp(`(?<=[.\\s\\]>)])([${C}])`, 'g'); // 한 줄에 이어 붙은 항도 나눔

// 표 줄 → 칸 [[글, …], …]. merged: 합쳐진 칸(^, <)을 그대로 둠
export const tableCells = (rows) => rows.map((r) => r.replace(/^\| | \|$/g, '').split(' | ').map((c) => c.trim()));

// 표를 찾기 좋은 문장으로: "일비: 60 · 숙박비: 352", 긴 칸은 "회의비 › 다. 1인당 최대 …"처럼 나눔
// unit: 표 위에 적힌 단위. 숫자에 단위를 붙인 글이 원문과 다르면 v에 따로 담음 (A.I.에 보내고 답의 숫자를 견줄 때만 씀)
function tableUnits(rows, cap, unit = '') {
  const pre = cap ? `${cap} › ` : '', preV = cap && unitIn(cap) ? '' : pre;
  const g = tableCells(rows);
  // 제목이 여러 줄인 표: "전결권자" 아래 "단장 | 부단장 | 팀장"처럼 나뉜 칸의 이름을 합침
  let tall = 1;
  // 제목의 둘째 줄: 위 칸에서 내려왔거나(^), 옆으로 합쳐진 제목 바로 아래에 있는 칸뿐인 줄
  const under = (r) => r.includes('^') && (r.filter((c) => c === '^').length * 2 >= r.length || r.every((c, x) => c === '^' || g[0][x] === '<' || g[0][x + 1] === '<'));
  if (g[0].includes('<')) while (tall < g.length - 1 && tall < 4 && under(g[tall]) && g[tall].every((c) => c.length <= 20)) tall++;
  const names = tall > 1 ? g[0].map((_, x) => {
    const top = g[0][x] === '<' ? g[0].slice(0, x).findLast((c) => c !== '<') : g[0][x];
    const sub = g.slice(1, tall).map((r) => r[x]).filter((c) => c && c !== '^' && c !== '<').join('/');
    return [top, sub].map((c) => (c || '').replace(/↵/g, ' ').trim()).filter(Boolean).join(': ');
  }) : null;
  g.forEach((r, y) => r.forEach((c, x) => { if (c === '^') r[x] = (y && g[y - 1][x]) || ''; else if (c === '<') r[x] = ''; }));
  const flat = (c) => c.replace(/↵/g, ' ').trim();
  const head = names || (g.length > 1 && g[0].every((c) => flat(c).length <= 30) && g[0].filter(Boolean).length > 1 ? g[0].map(flat) : null);
  // 동그라미만 있는 칸은 그 칸의 이름이 답 (예: "전결권자: 단장 ○")
  const cell = (c, x) => (names?.[x] && /^[○◯●]$/.test(flat(c)) ? `${names[x]} ${flat(c)}` : '');
  const out = [], add = (t, v) => out.push(v === t ? { at: '', t, table: true } : { at: '', t, v, table: true });
  g.slice(head ? tall : 0).forEach((r) => {
    const label = [...new Set(r.slice(0, 2).map(flat).filter((c) => c && c.length <= 25))].join(' ');
    const total = r.join('').length, cu = r.map((c, x) => cellUnits(c, unitOfHead(head?.[x]) || unit));
    if (total <= 240) {
      const line = (cs) => cs.map((c, x) => (flat(c) ? cell(c, x) || (head?.[x] && head[x] !== flat(c) ? `${head[x]}: ${c.replace(/↵/g, ' / ')}` : c.replace(/↵/g, ' / ')) : '')).filter(Boolean).join(' · ');
      const t = line(r);
      if (t) add(pre + t, preV + line(cu));
      return;
    }
    r.forEach((c, x) => {
      if (!c || flat(c) === label || (x < 2 && flat(c).length <= 25)) return;
      const col = head?.[x] && x > 1 && !/해설|기준|내용/.test(head[x]) ? `(${head[x]}) ` : '';
      let buf = '', bufU = '';
      const whole = (b, p = pre) => `${p}${label ? `${label} › ` : ''}${col}${b.trim()}`;
      const push = () => { if (buf.trim()) add(whole(buf), whole(bufU, preV)); buf = bufU = ''; };
      const withU = cu[x].split('↵');
      for (const [k, p] of c.split('↵').entries()) {
        if (buf && (/^([가-하]|\d{1,2})[.)]/.test(p) || buf.length + p.length > 260)) push();
        buf += ` ${p}`; bufU += ` ${withU[k]}`;
      }
      push();
    });
  });
  return out;
}

// → [{ at: '제2항 제3호', t: '원문' }]  (항·호가 없는 줄은 at: '')
export function splitBody(body) {
  const out = [];
  let hang = '', ho = '';
  let rows = [], cap = '', unit = ''; // cap: 표 바로 앞의 짧은 제목 (예: 국외여비 정액표)
  const table = () => { if (rows.length) { out.push(...tableUnits(rows, cap, unit)); unit = ''; } rows = []; };
  for (const line of String(body ?? '').split('\n')) {
   if (line.startsWith('| ')) {
    // 칸 수가 달라지면 다른 표
    if (rows.length && line.split(' | ').length !== rows[0].split(' | ').length) { const u = unit; table(); unit = u; }
    rows.push(line); continue;
   }
   if (rows.length || line.trim()) { table(); cap = line.trim().length <= 40 && !/[.다]$/.test(line.trim()) ? plain(line).replace(/^[<\[(]|[>\])]$/g, '').trim() : ''; }
   unit = unitIn(line) || unit;
   for (const raw of line.replace(MID, '\n$1').split('\n')) {
    const l = raw.trim();
    if (!l) continue;
    let m, mok = '';
    const c = C.indexOf(l[0]);
    if (c >= 0) { hang = `제${c + 1}항`; ho = ''; }
    else if ((m = l.match(/^(\d{1,2})(?:의(\d+))?\.\s*(?!\d)/))) ho = `제${m[1]}호${m[2] ? `의${m[2]}` : ''}`;
    else if ((m = l.match(/^([가-하])\.\s/))) mok = `${m[1]}목`;
    out.push({ at: [hang, ho, mok].filter(Boolean).join(' '), t: l });
   }
  }
  table();
  return out;
}

// 표가 글자로 풀린 줄, 삭제된 항, 너무 짧은 줄은 안내에 쓰지 않음
export const usable = (t) => t.length >= 12 && (t.match(/[○●□■◯]/g) || []).length < 4 && !/^\S{0,4}\s*삭제/.test(t);

// 앞 번호와 개정 표시를 뗀 문장
export const plain = (t) => String(t).replace(new RegExp(`^([${C}]|\\d{1,2}(의\\d+)?\\.|[가-하]\\.)\\s*`), '')
  .replace(/<[^<>]*(개정|신설)[^<>]*>|\((개정|신설|전문개정)[^()]*\)|\[(본조신설|전문개정|제목개정)[^\]]*\]/g, '').replace(/↵/g, ' ').replace(/\s+/g, ' ').trim();

// 찾는 말이 보이도록 잘라서 보여 주기
export function snippet(t, words, max = 80) {
  const s = plain(t);
  if (s.length <= max) return s;
  const low = s.toLowerCase();
  const at = Math.min(...words.map((w) => low.indexOf(w)).filter((i) => i >= 0), Infinity);
  if (!Number.isFinite(at) || at < max * 0.6) return s.slice(0, max).trim() + '…';
  const from = Math.max(0, at - 25);
  return '…' + s.slice(from, from + max).trim() + (from + max < s.length ? '…' : '');
}
