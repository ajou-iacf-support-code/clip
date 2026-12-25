// 한글(.hwp) 파일에서 글과 표를 읽습니다. 규정 사이트의 별표·서식이 이 형식이에요. (서버에서만 씀)
import { inflateSync } from 'fflate';

// ── 복합 문서(OLE) 열기: 이름 → 내용 ──
function openOle(u8) {
  const dv = new DataView(u8.buffer, u8.byteOffset, u8.byteLength);
  if (u8.length < 512 || dv.getUint32(0, true) !== 0xe011cfd0) throw new Error('한글(.hwp) 파일이 아니에요.');
  const SS = 1 << dv.getUint16(30, true), MS = 1 << dv.getUint16(32, true), CUT = dv.getUint32(56, true);
  const at = (s) => (s + 1) * SS, PER = SS / 4, END = 0xfffffffa;
  const fatSecs = [];
  for (let i = 0; i < 109; i++) { const s = dv.getUint32(76 + i * 4, true); if (s < END) fatSecs.push(s); }
  for (let s = dv.getUint32(68, true), n = 0; s < END && n < 9999; n++) {
    for (let i = 0; i < PER - 1; i++) { const x = dv.getUint32(at(s) + i * 4, true); if (x < END) fatSecs.push(x); }
    s = dv.getUint32(at(s) + SS - 4, true);
  }
  const next = (s) => dv.getUint32(at(fatSecs[Math.floor(s / PER)]) + (s % PER) * 4, true);
  const chain = (s) => {
    const out = [], max = u8.length / SS + 2;
    while (s < END && out.length < max) { out.push(u8.subarray(at(s), at(s) + SS)); s = next(s); }
    const r = new Uint8Array(out.length * SS); let o = 0;
    for (const b of out) { r.set(b, o); o += SS; }
    return r;
  };
  const dir = chain(dv.getUint32(48, true)), dd = new DataView(dir.buffer);
  const list = [];
  for (let p = 0; p + 128 <= dir.length; p += 128) {
    const n = dd.getUint16(p + 64, true); let name = '';
    for (let i = 0; i + 2 < n; i += 2) name += String.fromCharCode(dd.getUint16(p + i, true));
    list.push({ name, type: dir[p + 66], l: dd.getUint32(p + 68, true), r: dd.getUint32(p + 72, true), c: dd.getUint32(p + 76, true), s: dd.getUint32(p + 116, true), size: dd.getUint32(p + 120, true) });
  }
  const mini = chain(list[0].s), mfat = chain(dv.getUint32(60, true)), md = new DataView(mfat.buffer);
  const read = (e) => {
    if (e.size >= CUT) return chain(e.s).subarray(0, e.size);
    const r = new Uint8Array(e.size); let o = 0, s = e.s;
    while (s < END && o < e.size && s * 4 + 4 <= mfat.length) { r.set(mini.subarray(s * MS, s * MS + Math.min(MS, e.size - o)), o); o += MS; s = md.getUint32(s * 4, true); }
    return r;
  };
  const files = {}, seen = new Set();
  const walk = (i, pre) => {
    if (i >= list.length || seen.has(i)) return;
    seen.add(i);
    const e = list[i];
    walk(e.l, pre);
    if (e.type === 2) files[pre + e.name] = () => read(e); else if (e.type === 1) walk(e.c, `${pre}${e.name}/`);
    walk(e.r, pre);
  };
  walk(list[0].c, '');
  return files;
}

// ── 기록(record) 나무 ──
const PARA = 66, TEXT = 67, CTRL = 71, LIST = 72;
function tree(buf) {
  const dv = new DataView(buf.buffer, buf.byteOffset, buf.byteLength);
  const root = { lv: -1, kids: [] }, st = [root];
  for (let p = 0; p + 4 <= buf.length;) {
    const h = dv.getUint32(p, true); p += 4;
    let size = h >>> 20; const lv = (h >>> 10) & 0x3ff;
    if (size === 0xfff) { size = dv.getUint32(p, true); p += 4; }
    const n = { tag: h & 0x3ff, lv, d: buf.subarray(p, p + size), kids: [] };
    p += size;
    while (st[st.length - 1].lv >= lv) st.pop();
    st[st.length - 1].kids.push(n); st.push(n);
  }
  return root;
}
const u16 = (d, o) => (o + 1 < d.length ? d[o] | (d[o + 1] << 8) : 0);
const ctrlId = (d) => String.fromCharCode(d[3], d[2], d[1], d[0]);

// 문단 하나 → 글 조각과 끼어 있는 개체. MARK 자리에 개체가 들어갑니다
const MARK = '\u0001';
function paraText(d) {
  let s = '';
  for (let i = 0; i + 1 < d.length; i += 2) {
    const c = u16(d, i);
    if (c >= 32) { if (c < 0xe000 || c > 0xf8ff) s += String.fromCharCode(c); continue; }
    if (c === 10) s += '\n';
    else if (c === 30 || c === 31) s += ' ';
    else if (c === 0 || c === 13 || c >= 24) continue;
    else { if (c === 9) s += ' '; else if (![4, 5, 6, 7, 8, 19, 20].includes(c)) s += MARK; i += 14; }
  }
  return s;
}

const tidy = (s) => s.replace(/[\u00a0\u3000]/g, ' ').replace(/\s+/g, ' ').trim();

// 표 → '| 칸 | 칸 |' 줄 (lawparse의 표 적는 법과 같음)
export function gridRows(cells) {
  const g = {}; let H = 0, W = 0;
  for (const { x, y, cs, rs, t } of cells) {
    for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) g[`${y + i},${x + j}`] = i ? '^' : j ? '<' : t;
    H = Math.max(H, y + rs); W = Math.max(W, x + cs);
  }
  if (W * H <= 1) return (g['0,0'] || '').split('↵').filter(Boolean);
  const out = [];
  for (let y = 0; y < H; y++) {
    const row = Array.from({ length: W }, (_, x) => g[`${y},${x}`] ?? '');
    if (row.some((c) => c && c !== '^' && c !== '<')) out.push(`| ${row.join(' | ')} |`);
  }
  return out;
}
// 칸 속의 작은 표는 '총장: 25,000'처럼 한 줄씩
function nestedRows(cells) {
  const by = {};
  for (const c of cells) for (let i = 0; i < c.rs; i++) ((by[c.y + i] ??= [])[c.x] = c.t.replace(/↵/g, ' ').trim());
  return Object.values(by).map((r) => r.filter(Boolean)).filter((r) => r.length).map((r) => r[0] + (r.length > 1 ? `: ${r.slice(1).join(' / ')}` : ''));
}

function linesOf(paras, inTable) {
  const out = [];
  for (const p of paras) {
    if (p.tag !== PARA) continue;
    const ctrls = p.kids.filter((k) => k.tag === CTRL);
    const parts = paraText(p.kids.find((k) => k.tag === TEXT)?.d || new Uint8Array()).split(MARK);
    let buf = '';
    const flush = () => { for (const l of buf.split('\n')) { const t = tidy(l); if (t) out.push(t); } buf = ''; };
    parts.forEach((s, i) => {
      buf += s;
      const c = ctrls[i];
      if (!c || i === parts.length - 1) return;
      const id = ctrlId(c.d);
      if (id === 'tbl ') { flush(); out.push(...table(c, inTable)); }
      else if (id === 'gso ') { const t = boxText(c, inTable); if (t.length) { flush(); out.push(...t); } }
    });
    flush();
  }
  return out;
}
// 그리기 개체(글상자) 안의 글
function boxText(n, inTable) {
  const out = [];
  if (n.kids.some((k) => k.tag === PARA)) out.push(...linesOf(n.kids, inTable));
  for (const k of n.kids) if (k.tag !== PARA) out.push(...boxText(k, inTable));
  return out;
}
function table(c, inTable) {
  const cells = [], cap = []; let cur = null, inCells = false;
  for (const k of c.kids) {
    if (k.tag === 77) { inCells = true; cur = null; }
    else if (k.tag === LIST) {
      cur = { kids: [...k.kids] };
      if (inCells) { Object.assign(cur, { x: u16(k.d, 8), y: u16(k.d, 10), cs: u16(k.d, 12) || 1, rs: u16(k.d, 14) || 1 }); cells.push(cur); } else cap.push(cur);
    } else if (cur) cur.kids.push(k);
  }
  for (const x of cells) x.t = linesOf(x.kids, true).join('↵').replace(/\|/g, '｜');
  return [...cap.flatMap((x) => linesOf(x.kids, inTable)), ...(inTable ? nestedRows(cells) : gridRows(cells))];
}

export function hwpLines(buf) {
  const files = openOle(new Uint8Array(buf));
  const flags = files.FileHeader ? files.FileHeader()[36] : 1;
  if (flags & 2) throw new Error('암호가 걸린 한글 파일이에요.');
  if (flags & 4) throw new Error('배포용 한글 파일이라 읽을 수 없어요.');
  const secs = Object.keys(files).filter((n) => /^BodyText\/Section\d+$/.test(n)).sort((a, b) => parseInt(a.match(/\d+$/)[0]) - parseInt(b.match(/\d+$/)[0]));
  return secs.flatMap((n) => { const raw = files[n](); return linesOf(tree(flags & 1 ? inflateSync(raw) : raw).kids, false); });
}
