// 한글(hwpx)·PDF 규정 파일 → 조문 나누기 (서버에서만 씁니다)
import { tableCells } from './clause.js';
import { unzipSync, strFromU8 } from 'fflate';

const ENT = { lt: '<', gt: '>', amp: '&', quot: '"', apos: "'" };
export const decode = (s) =>
  s.replace(/&(#x[0-9a-f]+|#\d+|[a-z]+);/gi, (m, e) => {
    if (e[0] === '#') {
      const n = e[1].toLowerCase() === 'x' ? parseInt(e.slice(2), 16) : parseInt(e.slice(1), 10);
      return Number.isFinite(n) ? String.fromCodePoint(n) : m;
    }
    return ENT[e.toLowerCase()] ?? m;
  });

const extOf = (name) => (String(name).match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();

// ── 표 ─────────────────────────────────────────────────────────
// 표는 '| 칸 | 칸 |' 한 줄씩으로 저장합니다. 칸 안의 줄바꿈은 ↵, 위 칸과 합쳐진 곳은 ^, 왼쪽 칸과 합쳐진 곳은 <
const cellText = (xml) => xml.split('</hp:p>').map((p) => decode([...p.matchAll(/<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>/g)].map((m) => m[1]).join('').replace(/<hp:tab[^>]*\/>/g, ' ').replace(/<[^>]+>/g, '')).replace(/\s+/g, ' ').trim())
  .filter(Boolean).join('↵').replace(/\|/g, '｜');
function tableRows(tbl) {
  const g = {}; let H = 0, W = 0;
  for (const m of tbl.matchAll(/<hp:tc[\s>][\s\S]*?<\/hp:tc>/g)) {
    const a = m[0].match(/<hp:cellAddr[^>]*>/)?.[0] || '', s = m[0].match(/<hp:cellSpan[^>]*>/)?.[0] || '';
    const num = (t, k, d) => Number(t.match(new RegExp(`${k}="(\\d+)"`))?.[1] ?? d);
    const x = num(a, 'colAddr', 0), y = num(a, 'rowAddr', 0), cs = num(s, 'colSpan', 1), rs = num(s, 'rowSpan', 1);
    for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) g[`${y + i},${x + j}`] = i ? '^' : j ? '<' : cellText(m[0]);
    H = Math.max(H, y + rs); W = Math.max(W, x + cs);
  }
  const out = [];
  for (let y = 0; y < H; y++) {
    const row = Array.from({ length: W }, (_, x) => g[`${y},${x}`] ?? '');
    if (row.some((c) => c && c !== '^' && c !== '<')) out.push(`| ${row.join(' | ')} |`);
  }
  // 한 칸짜리 표(제목 상자 등)는 그냥 글로
  return W * H <= 1 ? out.map((l) => l.replace(/^\| | \|$/g, '')).flatMap((l) => l.split('↵')) : out;
}
const enc = (s) => s.replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');
// 표를 (안쪽 표부터) 줄 글로 바꿔 넣기. 표 안의 표는 칸 글로 펴집니다
function flatTables(xml) {
  const inner = /<hp:tbl[\s>](?:(?!<hp:tbl[\s>])[\s\S])*?<\/hp:tbl>/;
  for (let i = 0; i < 2000; i++) {
    const m = inner.exec(xml);
    if (!m) break;
    const before = xml.slice(0, m.index);
    const nested = before.lastIndexOf('<hp:tbl') > before.lastIndexOf('</hp:tbl>');
    let rows = tableRows(m[0]);
    if (nested) { // 칸 속의 작은 표는 '총장/부총장: 25,000'처럼 한 줄씩 (합쳐진 칸은 위 값을 채움)
      const g = tableCells(rows);
      rows = g.map((r, y) => {
        r.forEach((c, x) => { if (c === '^') r[x] = (y && g[y - 1][x]) || ''; else if (c === '<') r[x] = ''; });
        const v = r.map((c) => c.replace(/↵/g, ' ').trim()).filter(Boolean);
        return v[0] + (v.length > 1 ? `: ${v.slice(1).join(' / ')}` : '');
      });
    }
    // 표가 들어 있던 문단을 닫고, 줄마다 문단으로
    const body = rows.map((r) => `<hp:t>${enc(r)}</hp:t></hp:p>`).join('<hp:p>');
    xml = before + (nested ? `</hp:p><hp:p><hp:t>${enc(rows.join('↵'))}</hp:t></hp:p><hp:p>` : `</hp:p><hp:p>${body}<hp:p>`) + xml.slice(m.index + m[0].length);
  }
  return xml;
}

// ── 파일 → 줄 목록 ─────────────────────────────────────────────
export function hwpxLines(buf) {
  const u8 = new Uint8Array(buf);
  if (u8[0] === 0xd0 && u8[1] === 0xcf) throw new Error('옛 .hwp 형식이에요. 한글에서 "다른 이름으로 저장 → hwpx"로 저장해서 올려 주세요.');
  if (u8[0] !== 0x50 || u8[1] !== 0x4b) throw new Error('hwpx 파일이 아니에요. 한글에서 hwpx로 저장했는지 확인해 주세요.');
  let files;
  try { files = unzipSync(u8, { filter: (f) => /^Contents\/section\d+\.xml$/.test(f.name) }); }
  catch { throw new Error('파일을 열지 못했어요. 파일이 깨졌거나 암호가 걸려 있을 수 있어요.'); }
  const names = Object.keys(files).sort((a, b) => parseInt(a.match(/\d+/)[0]) - parseInt(b.match(/\d+/)[0]));
  const lines = [];
  for (const n of names) {
    const xml = flatTables(strFromU8(files[n]));
    for (const para of xml.split('</hp:p>')) {
      const parts = [...para.matchAll(/<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>/g)].map((m) => m[1]);
      if (!parts.length) continue;
      const s = decode(parts.join('').replace(/<hp:tab[^>]*\/>/g, ' ').replace(/<[^>]+>/g, ''));
      for (const l of s.split(/\r?\n/)) lines.push(l);
    }
  }
  return lines;
}

// mark: 쪽이 바뀌는 곳에 넣을 표시 (비우면 넣지 않음)
export async function pdfLines(buf, mark = '') {
  const { getDocumentProxy } = await import('unpdf');
  let pdf;
  try { pdf = await getDocumentProxy(new Uint8Array(buf)); }
  catch { throw new Error('PDF를 열지 못했어요. 암호가 걸려 있거나 파일이 깨졌을 수 있어요.'); }
  const out = [];
  for (let p = 1; p <= pdf.numPages; p++) {
    const page = await pdf.getPage(p);
    const tc = await page.getTextContent();
    const rows = [];
    for (const it of tc.items) {
      if (!('str' in it)) continue;
      const y = Math.round(it.transform[5]);
      const x = it.transform[4];
      let row = rows.find((r) => Math.abs(r.y - y) <= 2);
      if (!row) { row = { y, parts: [] }; rows.push(row); }
      row.parts.push({ x, str: it.str });
    }
    rows.sort((a, b) => b.y - a.y);
    for (const r of rows) {
      r.parts.sort((a, b) => a.x - b.x);
      out.push(r.parts.map((q) => q.str).join(''));
    }
    if (mark) out.push(mark);
  }
  return out;
}

// ── 줄 목록 → 조문 ─────────────────────────────────────────────
const ART = /^제\s*(\d+)\s*조(?:\s*의\s*(\d+))?\s*(?:\(([^)]*)\)|(삭제))\s*(.*)$/;
const CHAP = /^제\s*(\d+)\s*(장|절)(?=\s|$)\s*(.*)$/;
const ADD = /^부\s*칙(?=\s|<|$)/;
const NOISE = [/^[-–—]?\s*\d{1,4}\s*[-–—]?$/, /^-\s*\/\s*-$/, /^법제처(\s+\d+\s+국가법령정보센터)?$/, /^국가법령정보센터$/];
const DEPT = /^([가-힣·]{2,20}(?:\s*\([가-힣·,\s]{2,30}\))?)\s*(?:\d{2,4}-\d{3,4}-\d{4})?$/;
const STARTS_ITEM = /^(제\s*\d+\s*(조|장|절)|[①-⑳㉑-㉟㊱-㊿]|\d+\.|\d+\)|[가-힣]\.|[가-힣]\)|[\[<「(]|부\s*칙|별표|서식)/;

const squeeze = (s) => s.replace(/[\u00a0\u3000]/g, ' ').replace(/\s+/g, ' ').trim();
const tidyTitle = (s) => {
  const t = s.trim();
  return /^(\S\s+)+\S$/.test(t) ? t.replace(/\s+/g, '') : squeeze(t); // "총  칙" → "총칙"
};
const ymd = (y, m, d) => `${y}. ${Number(m)}. ${Number(d)}.`;
const slugOf = (n, sub) => (sub ? `${n}-${sub}` : String(n));

// 부칙 뒤에 붙은 별표·별지·서식을 따로 떼어 냄 (그래야 찾을 수 있음)
const ANNEX = /^[\[<(【〈]?\s*(별\s*표|별\s*지|서\s*식)\s*(?:제\s*)?(\d+(?:\s*-\s*\d+)*)?\s*호?\s*(?:서\s*식)?\s*([\]>)】〉.]*)\s*(.*)$/;
function annexHead(line, bracketOnly) {
  if (line.length > 170 || /다\.?$/.test(line.replace(/<[^<>]*>/g, '').trim())) return null;
  if (bracketOnly && !/^[\[<(【〈]/.test(line)) return null;
  const m = ANNEX.exec(line);
  if (!m || /^(에|의|를|을|은|는|과|와|및|중|제\d)/.test(m[4])) return null;
  if (!m[2] && !m[3]) return null;
  const table = /표/.test(m[1]);
  const title = m[4].replace(/<[^<>]*(개정|신설|삭제)[^<>]*>?/g, '').replace(/[>▣]/g, '').replace(/\s+/g, ' ').trim();
  return { table, n: (m[2] || '1').replace(/\s/g, ''), title: title.length > 60 ? '' : title, rest: title.length > 60 ? m[4] : '' };
}
export function splitAnnex(articles) {
  const out = [], extra = [], used = new Set(articles.map((a) => a.slug));
  for (const a of articles) {
    if (/^(annex|form)-/.test(a.slug)) { out.push(a); continue; }
    const keep = []; let cur = null;
    for (const line of a.text) {
      const h = annexHead(line, a.slug !== 'addenda');
      if (h) {
        let slug = `${h.table ? 'annex' : 'form'}-${h.n}`;
        while (used.has(slug)) slug += 'b';
        used.add(slug);
        cur = { no: `${h.table ? '별표' : '별지'} ${h.n}`, title: h.title, chapter: '별표·서식', text: h.rest ? [h.rest] : [], slug };
        extra.push(cur);
      } else if (cur && ADD.test(line)) { cur = null; keep.push(line); }
      else (cur ? cur.text : keep).push(line);
    }
    out.push({ ...a, text: keep });
  }
  for (const e of extra) {
    if (!e.title) { const t = e.text.find((l) => l.length > 2 && l.length <= 45 && !/^[|(<※]/.test(l)); if (t) e.title = t.replace(/<[^<>]*>/g, '').trim(); }
  }
  return [...out, ...extra.filter((e) => e.text.length || !/삭제/.test(e.title))];
}

export function splitLaw(rawLines, { pdf = false } = {}) {
  let lines = rawLines.map((l) => (pdf ? squeeze(l).replace(/제\s+(\d+)\s+(조|장|절|항|호)/g, '제$1$2') : l.replace(/[\u00a0\u3000]/g, ' ').trim())).filter(Boolean);
  lines = lines.filter((l) => !NOISE.some((re) => re.test(l)));
  const name = lines.find((l) => l.length <= 60 && !/^[\[<]/.test(l)) || '';
  if (pdf) lines = lines.filter((l, i) => !(i > 0 && l === name)); // 쪽마다 반복되는 제목 줄

  const articles = [];
  const chapters = new Set();
  const used = new Set();
  let chapter = '', chapBase = '', cur = null, addenda = null, header = [];
  const push = (target, text) => {
    if (!text) return;
    if (pdf && target.text.length && !STARTS_ITEM.test(text)) target.text[target.text.length - 1] += ' ' + text; // PDF 줄바꿈 이어 붙이기
    else target.text.push(text);
  };

  for (const line of lines) {
    if (addenda) { push(addenda, line); continue; }
    if (ADD.test(line)) { addenda = { no: '부칙', title: '', chapter: '부칙', text: [], slug: 'addenda' }; push(addenda, line.replace(ADD, '').trim() || line); addenda.text[0] = line; continue; }
    const c = CHAP.exec(line);
    if (c && line.length <= 70) {
      const label = `제${c[1]}${c[2]} ${tidyTitle(c[3].replace(/<[^>]*>/g, ''))}`.trim();
      if (c[2] === '장') { chapBase = label; chapter = label; chapters.add(label); }
      else chapter = chapBase ? `${chapBase} ${label}` : label;
      continue;
    }
    const a = ART.exec(line);
    if (a) {
      let slug = slugOf(a[1], a[2]);
      while (used.has(slug)) slug += 'b';
      used.add(slug);
      cur = { no: `제${a[1]}조${a[2] ? '의' + a[2] : ''}`, title: (a[3] ?? a[4] ?? '').trim(), chapter, text: [], slug };
      articles.push(cur);
      push(cur, a[5].trim());
      continue;
    }
    if (cur) push(cur, line);
    else header.push(line);
  }
  if (addenda) articles.push(addenda);
  const all = splitAnnex(articles);
  articles.splice(0, articles.length, ...all);
  return { name, header, articles, chapterCount: chapters.size, hasAddenda: Boolean(addenda), lines };
}

// ── 이름·시행일 등 자동으로 읽기 ────────────────────────────────
export function readMeta({ name, header, articles, lines }, filename) {
  const head = lines.slice(0, 20);
  const all = lines.join('\n');
  const out = { name: name.replace(/[「」]/g, '').trim(), short: '', enforced: '', number: '', revision: '', dept: '' };
  // "OO법 ( 약칭: OO )" → 이름과 짧은 이름으로 나누기
  const abbr = out.name.match(/\(\s*약칭\s*[:：]\s*([^)]+?)\s*\)/);
  if (abbr) out.name = out.name.replace(abbr[0], '').trim();

  // 시행일: [시행 2025. 2. 7.] → 파일 이름의 날짜 → 가장 늦은 개정일
  let m = head.join('\n').match(/\[시행\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?\]/);
  if (m) out.enforced = ymd(m[1], m[2], m[3]);
  if (!out.enforced && (m = String(filename).match(/(\d{4})[-._](\d{1,2})[-._](\d{1,2})/))) out.enforced = ymd(m[1], m[2], m[3]);
  if (!out.enforced) {
    let best = '';
    for (const t of all.matchAll(/<(?:개정|신설|전문개정)[^>]*>/g)) {
      for (const d of t[0].matchAll(/(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/g)) {
        const key = d[1] + d[2].padStart(2, '0') + d[3].padStart(2, '0');
        if (key > best) { best = key; out.enforced = ymd(d[1], d[2], d[3]); }
      }
    }
  }

  // 공포번호·개정 구분
  m = head.join('\n').match(/\[[^\]]*?제\s*\d+호[^\]]*\]/);
  if (m) out.number = m[0].replace(/^\[|\]$/g, '');
  if (!out.number && (m = all.match(/부\s*칙\s*<([^<>:：]+?)호?\s*[:：]\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})\.?\s*>/))) {
    out.number = `${squeeze(m[1])}, ${ymd(m[2], m[3], m[4])}`;
  }
  m = head.join('\n').match(/(폐지제정|전부개정|일부개정|타법개정|제정)/);
  if (m) out.revision = m[1];

  // 소관 부서: 앞쪽의 짧은 한 줄 (예: 기획팀)
  // 소관 부서: 앞쪽 줄 중 "행정안전부(정보공개정책과) 044-…" 또는 "기획팀" 같은 줄
  const firstBody = lines.findIndex((l) => CHAP.test(l) || ART.test(l));
  const top = lines.slice(0, firstBody > 0 ? firstBody : 20).filter((l) => l !== name);
  for (const l of top) {
    const d = l.match(DEPT);
    if (d && /(팀|처|실|과|원|부|청|센터|단|위원회)(\s*\(.*\))?$/.test(d[1]) && !/^(아주대학교|학교법인)/.test(d[1])) { out.dept = squeeze(d[1]); break; }
  }

  out.short = abbr ? squeeze(abbr[1]) : out.name.replace(/^(아주대학교|학교법인\s*대우학원)\s*/, '').trim() || out.name;
  return out;
}

// 파일 하나 읽기: { meta, articles, ... } 또는 오류를 던집니다
export async function parseLawFile(buf, filename) {
  const ext = extOf(filename);
  if (ext !== 'hwpx' && ext !== 'pdf') throw new Error('hwpx 또는 PDF 파일만 올릴 수 있어요.');
  const raw = ext === 'hwpx' ? hwpxLines(buf) : await pdfLines(buf);
  if (raw.join('').replace(/\s/g, '').length < 30) {
    throw new Error(ext === 'pdf'
      ? '글자를 읽지 못했어요. 스캔한 그림 PDF이면 읽을 수 없어요. 한글 원본으로 올려 주세요.'
      : '글자를 읽지 못했어요. 배포용(보호) 문서이면 읽을 수 없어요.');
  }
  const split = splitLaw(raw, { pdf: ext === 'pdf' });
  const body = split.articles.filter((a) => a.slug !== 'addenda' && !/^(annex|form)-/.test(a.slug));
  if (!body.length) throw new Error('조문(제1조, 제2조…)을 찾지 못했어요. 규정 본문이 들어 있는 파일인지 확인해 주세요.');
  const warnings = [];
  if (ext === 'pdf') warnings.push('PDF는 줄바꿈과 표가 어긋날 수 있어요. 미리보기를 꼭 확인하세요.');
  return { meta: readMeta(split, filename), articles: split.articles, chapterCount: split.chapterCount, articleCount: body.length, hasAddenda: split.hasAddenda, warnings };
}
