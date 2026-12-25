// 아주대 규정 사이트(rules.ajou.ac.kr) 화면 → 목록·조문 (글만 다루는 함수들. 접속은 rulesite.js)
import { decode } from '@/lib/lawparse';
import { gridRows } from '@/lib/hwp5';

export const SITE = 'https://rules.ajou.ac.kr';
const NB = { nbsp: ' ', middot: '·', hellip: '…', lsquo: '‘', rsquo: '’', ldquo: '“', rdquo: '”', ndash: '–', mdash: '—', times: '×', divide: '÷' };
const strip = (h) => decode(h.replace(/&(nbsp|middot|hellip|[lr][sd]quo|[nm]dash|times|divide);/g, (_, k) => NB[k])
  .replace(/<!--[\s\S]*?-->/g, '').replace(/<br\s*\/?>/gi, '\n').replace(/<\/?[a-z][^>]*>/gi, ''));
const one = (h) => strip(h).replace(/[\s\u00a0\u3000]+/g, ' ').trim();

// 이름 비교용: '아주대학교 산학협력단 직제규정'과 '산단 직제규정' 같은 띄어쓰기·머리말 차이는 무시
export const nameKey = (s) => String(s || '').replace(/[\s·ㆍ・･‧,.()「」\u00a0]/g, '').replace(/^(학교법인대우학원|아주대학교)(?=.)/, '').toLowerCase();
// 의료원·병원 규정은 넣지 않음 (의과대학·간호대학 학사 규정은 넣음)
export const isHospital = (r) => /의료원|병원/.test(`${r.name} ${r.field}`);
export const kindOfRule = (name, type) => (/정관$/.test(name) ? '정관' : /(규정|학칙)$/.test(name) ? '교내규정' : /규칙$/.test(name) ? '교내규칙' : type === '정관' ? '정관' : type === '규정' || type === '학칙' ? '교내규정' : type === '규칙' ? '교내규칙' : '교내기준');
export const dotDate = (d) => { const m = /^(\d{4})-(\d{1,2})-(\d{1,2})/.exec(d || ''); return m ? `${m[1]}. ${+m[2]}. ${+m[3]}.` : ''; };
export const dashDate = (d) => { const m = /(\d{4})\D+(\d{1,2})\D+(\d{1,2})/.exec(d || ''); return m ? `${m[1]}-${m[2].padStart(2, '0')}-${m[3].padStart(2, '0')}` : ''; };

// 목록 한 쪽
export function parseList(html) {
  const out = [];
  for (const m of html.matchAll(/<tr[^>]*onclick="[^"]*fnDetail\((\d+)[^"]*"[^>]*>([\s\S]*?)<\/tr>/g)) {
    const td = [...m[2].matchAll(/<td[^>]*>([\s\S]*?)<\/td>/g)].map((x) => x[1]);
    if (td.length < 7) continue;
    const name = one(td[2].match(/<div[^>]*>([\s\S]*?)<\/div>/)?.[1] || td[2]);
    if (name) out.push({ sid: Number(m[1]), kind: one(td[0]), field: one(td[1]), name, number: one(td[3]), date: one(td[4]), rev: one(td[5]), dept: one(td[6]) });
  }
  return out;
}

function htmlTable(h) {
  const cells = [], used = new Set();
  [...h.matchAll(/<tr[^>]*>([\s\S]*?)<\/tr>/g)].forEach((tr, y) => {
    let x = 0;
    for (const m of tr[1].matchAll(/<t[dh]([^>]*)>([\s\S]*?)<\/t[dh]>/g)) {
      const n = (k) => Math.min(60, Number(m[1].match(new RegExp(`\\b${k}="?(\\d+)`, 'i'))?.[1]) || 1);
      const cs = n('colspan'), rs = n('rowspan');
      while (used.has(`${y},${x}`)) x++;
      for (let i = 0; i < rs; i++) for (let j = 0; j < cs; j++) used.add(`${y + i},${x + j}`);
      const t = m[2].split(/<\/(?:div|p)>|<br\s*\/?>/i).map(one).filter(Boolean).join('↵').replace(/\|/g, '｜');
      cells.push({ x, y, cs, rs, t }); x += cs;
    }
  });
  return gridRows(cells);
}

// 규정 한 건: 제목·시행일·조문·부칙과 별표 목록
export function parseRule(html) {
  const s0 = html.indexOf('class="policy-detail"');
  if (s0 < 0) throw new Error('규정 사이트의 화면 모양이 바뀌어 읽지 못했어요.');
  let h = html.slice(html.lastIndexOf('<', s0));
  const name = one(h.match(/<strong class="tit">([\s\S]*?)<\/strong>/)?.[1] || '');
  const txt = one(h.match(/<p class="txt">([\s\S]*?)<\/p>/)?.[1] || '');
  const dept = one(h.match(/<span class="f-r mt30">([\s\S]*?)<\/span>/)?.[1] || '');
  const enf = txt.match(/시행\s*(\d{4}-\d{1,2}-\d{1,2})/)?.[1] || '';
  const no = (txt.match(/\]\s*\[([^\]]*)\]/)?.[1] || '').replace(/^\S+\s+/, '');
  const revision = no.match(/(\S*(?:제정|개정|폐지))\s*$/)?.[1] || '';

  // 별표·서식 목록
  const files = [...h.matchAll(/<li id="byl(\d+)"[\s\S]*?togglePdfDiv\([^>]*>([\s\S]*?)<\/a>/g)].map((m) => ({ id: Number(m[1]), title: one(m[2]) }));
  // 부칙
  const adds = [...h.matchAll(/<li class="mb-2" id="ar[^"]*"[^>]*>([\s\S]*?)<\/li>/g)].map((m) => strip(m[1]))
    .join('\n').split('\n').map((l) => l.replace(/[\s\u00a0\u3000]+/g, ' ').trim().replace(/^부\s+칙/, '부칙')).filter(Boolean);
  const end = h.search(/class="flex-shrink-0 p-3|<footer|System Message/);
  if (end > 0) h = h.slice(0, h.lastIndexOf('<', end));

  const articles = [], used = new Set(); let chap = '', chapter = '', cur = null;
  for (const c of h.split(/(?=<div class="(?:text-start cs-law|[^"]*\bPART\b))/).slice(1)) {
    if (/^<div class="[^"]*\bPART\b/.test(c)) {
      const t = one(c).replace(/<[^>]*>/g, '').trim();
      const m = /^(제\s*\d+\s*(?:편|장|절|관)(?:의\s*\d+)?)\s*(.*)$/.exec(t);
      const label = m ? `${m[1].replace(/\s/g, '')} ${/^(\S\s+)+\S$/.test(m[2]) ? m[2].replace(/\s+/g, '') : m[2]}`.trim() : t;
      if (/^제\d+(편|장)/.test(label)) { chap = label; chapter = label; } else chapter = chap ? `${chap} ${label}` : label;
      continue;
    }
    const id = c.match(/^<div class="[^"]*cs-law-sec1[^"]*"\s+id="jo(\d{4})(\d{2})"/);
    const body = c.replace(/^<div[^>]*>/, '').replace(/<a class=['"]lawico['"][\s\S]*?<\/a>/g, '');
    if (id) {
      const head = one(body.match(/<span class="fw-bold">([\s\S]*?)<\/span>/)?.[1] || '');
      const m = /^제\s*(\d+)\s*조(?:\s*의\s*(\d+))?\s*(?:\((.*)\))?\s*(.*)$/.exec(head);
      const n = Number(id[1]), sub = Number(id[2]);
      let slug = sub ? `${n}-${sub}` : String(n);
      while (used.has(slug)) slug += 'b';
      used.add(slug);
      cur = { no: `제${n}조${sub ? `의${sub}` : ''}`, title: (m?.[3] || '').trim(), chapter, text: [], slug };
      articles.push(cur);
      const rest = strip(body.replace(/<span class="fw-bold">[\s\S]*?<\/span>/, '')).split('\n');
      for (const l of [m?.[4] || '', ...rest]) { const t = l.replace(/[\s\u00a0\u3000]+/g, ' ').trim(); if (t) cur.text.push(t); }
      continue;
    }
    if (!cur) { const t = one(body); if (t) { cur = { no: '전문', title: '', chapter, text: [t], slug: 'preamble' }; used.add('preamble'); articles.push(cur); } continue; }
    if (/<table/.test(body)) cur.text.push(...htmlTable(body));
    else for (const l of strip(body).split('\n')) { const t = l.replace(/[\s\u00a0\u3000]+/g, ' ').trim(); if (t) cur.text.push(t); }
  }
  if (adds.length) articles.push({ no: '부칙', title: '', chapter: '부칙', text: adds, slug: 'addenda' });
  return { name, enforced: dotDate(enf), dept, revision, articles, files };
}

// 별표·서식 파일의 글 → 조문 하나
export function annexArticle({ title }, lines, used) {
  if (/^\[[^\]]*\]\s*삭제/.test(title)) return null;
  const m = /^\[\s*(별표|별지|서식)\s*(\d+)?\s*(?:의\s*(\d+))?[^\]]*\]\s*(.*)$/.exec(title);
  const table = m?.[1] === '별표', n = `${m?.[2] || 1}${m?.[3] ? `-${m[3]}` : ''}`;
  let slug = `${table ? 'annex' : 'form'}-${n}`;
  while (used.has(slug)) slug += 'b';
  used.add(slug);
  const flat = (x) => x.replace(/<[^<>]*>/g, '').replace(/[^0-9a-z가-힣]/gi, '');
  const text = lines.filter((l) => flat(l) !== flat(title)).filter((l, i) => !(i < 3 && /^[\[<(〈【]?\s*(별\s*표|별\s*지|서\s*식)[\s\d의제호\-]*(서식)?\s*[\]>)〉】]?\s*(<[^>]*>)?$/.test(l)));
  return { no: `${m?.[1] || '서식'} ${n}`, title: (m?.[4] || title).replace(/<[^<>]*(개정|신설)[^<>]*>/g, '').trim(), chapter: '별표·서식', text, slug };
}
