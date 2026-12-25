// 공개 법령 자료(legalize-kr)의 글 파일 → 조문 (글만 다루는 함수들. 접속은 lawsite.js)
import { decode } from '@/lib/lawparse';
import { dotDate } from '@/lib/rulepage';

const CIRC = (n) => (n >= 1 && n <= 20 ? String.fromCharCode(0x2460 + n - 1) : n <= 35 ? String.fromCharCode(0x3251 + n - 21) : n <= 50 ? String.fromCharCode(0x32b1 + n - 36) : `<${n}>`);
const unq = (s) => decode(String(s || '').trim().replace(/^(['"])([\s\S]*)\1$/, '$2')).trim();
const dots = (d) => `${+d[0]}. ${+d[1]}. ${+d[2]}.`;

// 맨 위의 정보 (---로 둘러싼 부분)
function front(md) {
  const m = /^---\r?\n([\s\S]*?)\r?\n---\r?\n?/.exec(md);
  if (!m) throw new Error('법령 자료의 모양이 바뀌어 읽지 못했어요.');
  const o = {}, files = []; let list = '', f = null;
  for (const l of m[1].split(/\r?\n/)) {
    let x;
    if ((x = /^([^\s:-][^:]*):\s*(.*)$/.exec(l))) { list = x[1]; if (x[2]) o[x[1]] = unq(x[2]); }
    else if (list === '첨부파일' && (x = /^\s*-\s+([^:]+):\s*(.*)$/.exec(l))) files.push(f = { [x[1]]: unq(x[2]) });
    else if (list === '첨부파일' && f && (x = /^\s+([^:]+):\s*(.*)$/.exec(l))) f[x[1]] = unq(x[2]);
    else if ((x = /^\s*-\s+(.*)$/.exec(l))) o[list] = [o[list], unq(x[1])].filter((v) => v && v !== '[]').join(', ');
  }
  return { o, files, body: md.slice(m[0].length) };
}

export function parseLawMd(md) {
  const { o, files, body } = front(md);
  const name = o['행정규칙명'] || o['제목'] || '', date = o['시행일자'] || '', given = o['발령일자'] || o['공포일자'] || '';
  const no = (o['발령번호'] || o['공포번호'] || '').replace(/^0+(?=\d)/, ''), type = o['행정규칙종류'] || o['법령구분'] || '', dept = o['소관부처명'] || o['소관부처'] || '';
  if (!name || !/^\d{4}-\d\d-\d\d$/.test(date)) throw new Error('법령 자료에서 이름이나 시행일을 읽지 못했어요.');
  const articles = [], used = new Set(); let chap = '', chapter = '', cur = null, adds = null, img = false;
  const push = (l) => { if (adds) adds.push(l); else if (cur) cur.text.push(l); };
  for (const raw of body.split(/\r?\n/)) {
    let l = raw.replace(/\\([\\`*_{}[\]()#+\-.!<>|~])/g, '$1').replace(/\*\*/g, '').trim();
    if (!l) continue;
    // 그림(계산식 등)은 글로 옮길 수 없음. 그림 안에 상자로 그린 글이 있으면 그 글을 씀
    if (/<img\b/i.test(l)) { img = !/<\/img>/i.test(l) && !/\/>\s*$/.test(l); l = l.replace(/<img\b[^>]*>(\s*<\/img>)?/gi, '<그림>'); }
    if (/^<\/img>$/i.test(l)) { img = false; continue; }
    if (img && /^[┌└├─┐┘┤\s]+$/.test(l)) continue;
    if (img) l = l.replace(/^│\s*|\s*│$/g, '');
    const h = /^(#+)\s*(.*)$/.exec(l);
    if (h) l = h[2].trim();
    if (h && h[1].length === 1) continue; // 법령 이름
    if (h && /^부\s*칙/.test(l)) { adds = []; continue; }
    l = decode(l).replace(/[\s\u00a0\u3000]+/g, ' ').trim();
    if (!adds && h) {
      let m = /^제\s*(\d+)\s*(편|장|절|관)(?:의\s*(\d+))?\s*(.*)$/.exec(l);
      if (m) {
        const label = `제${m[1]}${m[2]}${m[3] ? `의${m[3]}` : ''} ${m[4]}`.trim();
        if (/편|장/.test(m[2])) { chap = label; chapter = label; } else chapter = chap ? `${chap} ${label}` : label;
        cur = null; continue;
      }
      m = /^제\s*(\d+)\s*조(?:\s*의\s*(\d+))?\s*(?:\((.*)\))?\s*(.*)$/.exec(l);
      if (m) {
        let slug = m[2] ? `${m[1]}-${m[2]}` : m[1];
        while (used.has(slug)) slug += 'b';
        used.add(slug);
        cur = { no: `제${m[1]}조${m[2] ? `의${m[2]}` : ''}`, title: (m[3] || '').trim(), chapter, text: m[4] ? [m[4]] : [], slug };
        articles.push(cur); continue;
      }
    }
    l = l.replace(/^<(\d{1,2})>\s*/, (_, n) => `${CIRC(+n)} `);
    push(l.replace(/(\d{4})\.(\d{1,2})\.(\d{1,2})(?!\d)/g, (_, ...d) => dots(d)));
  }
  if (adds?.length) articles.push({ no: '부칙', title: '', chapter: '부칙', text: adds, slug: 'addenda' });
  if (!articles.some((a) => /^\d/.test(a.slug))) throw new Error('법령 자료에서 조문을 찾지 못했어요.');
  const rev = o['제개정구분'] || '';
  return {
    name, date, given, dept, rev, url: /^https:\/\/www\.law\.go\.kr\//.test(o['출처'] || '') ? o['출처'] : '',
    no: no && (o['행정규칙명'] ? `${dept.split(',')[0]}${type} 제${no}호` : `${type} 제${no}호`),
    number: [no && (o['행정규칙명'] ? `${dept.split(',')[0]}${type} 제${no}호` : `${type} 제${no}호`), dotDate(given), rev].filter(Boolean).join(', '),
    off: (o['상태'] && o['상태'] !== '시행') || o['현행여부'] === 'N',
    files: files.map((f) => ({
      kind: f['별표구분'] || '별표', n: `${+f['별표번호'] || 1}${+f['별표가지번호'] ? `의${+f['별표가지번호']}` : ''}`, title: f['제목'] || '',
      url: /^https:\/\/www\.law\.go\.kr\//.test(f['파일링크'] || '') ? f['파일링크'] : ''
    })),
    articles
  };
}
