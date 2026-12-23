// 한글(hwpx)·PDF 규정 파일 → 조문 나누기 (서버에서만 씁니다)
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
    const xml = strFromU8(files[n]);
    for (const para of xml.split('</hp:p>')) {
      const parts = [...para.matchAll(/<hp:t(?:\s[^>]*)?>([\s\S]*?)<\/hp:t>/g)].map((m) => m[1]);
      if (!parts.length) continue;
      const s = decode(parts.join('').replace(/<hp:tab[^>]*\/>/g, ' ').replace(/<[^>]+>/g, ''));
      for (const l of s.split(/\r?\n/)) lines.push(l);
    }
  }
  return lines;
}

export async function pdfLines(buf) {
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
  const body = split.articles.filter((a) => a.slug !== 'addenda');
  if (!body.length) throw new Error('조문(제1조, 제2조…)을 찾지 못했어요. 규정 본문이 들어 있는 파일인지 확인해 주세요.');
  const warnings = [];
  if (ext === 'pdf') warnings.push('PDF는 줄바꿈과 표가 어긋날 수 있어요. 미리보기를 꼭 확인하세요.');
  return { meta: readMeta(split, filename), articles: split.articles, chapterCount: split.chapterCount, articleCount: body.length, hasAddenda: split.hasAddenda, warnings };
}
