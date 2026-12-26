// 신뢰 자료: 공개 팁의 첨부 파일 가운데 관리자가 믿을 만하다고 표시한 것. 사례집처럼 통합검색·길찾기·A.I.의 근거로 씁니다. (서버에서만 씀)
// 사용자가 직접 쓴 팁 글은 넣지 않습니다. 파일을 빼거나 팁을 '나만 보기'로 바꾸면 표시도 함께 지워집니다.
import { query } from '@/lib/db';
import { getBlob } from '@/lib/blobstore';
import { fileLines, ensureTexts } from '@/lib/filetext';
import { pdfLines } from '@/lib/lawparse';
import { hwpLines } from '@/lib/hwp5';
import { extOf } from '@/lib/tipfiles';
import { fits } from '@/lib/ask';
import { meanings, flatText } from '@/lib/cases';
import { snippet } from '@/lib/clause';

const MAX_TEXT = 1_000_000; // 자료 하나에서 읽는 글자 수
const PAGE = '\f';

let ready = null;
function ensure() {
  ready ||= (async () => {
    await ensureTexts();
    await query(`create table if not exists tip_trust (
      path text primary key, body text not null, by_email text not null default '', at timestamptz not null default now())`);
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

// 파일 → 쪽마다 나눈 글. PDF만 쪽 번호가 있음
async function read(buf, name) {
  const ext = extOf(name);
  const raw = ext === 'pdf' ? await pdfLines(buf, PAGE) : ext === 'hwp' ? hwpLines(Buffer.from(buf)) : await fileLines(buf, name);
  // 줄 끝의 빈칸은 남겨 둠 (PDF에서 낱말이 이어지는 줄인지 알 수 있음)
  return raw.map((l) => (l === PAGE ? l : l.replace(/[\0\f]/g, '').replace(/\s+/g, ' ').replace(/^ /, ''))).filter((l) => l === PAGE || l.trim()).join('\n').slice(0, MAX_TEXT);
}

// 켜기·끄기. 켤 때 파일의 글을 읽어 둠
export async function setTrusted(file, on, by) {
  await ensure();
  if (!on) { await query('delete from tip_trust where path = $1', [file.p]); at = 0; return; }
  const b = await getBlob(file.p);
  if (!b || b.statusCode !== 200) throw new Error('파일을 읽지 못했어요. 잠시 뒤 다시 해 주세요.');
  let body = '';
  try { body = await read(await new Response(b.stream).arrayBuffer(), file.n); } catch (e) { console.warn('신뢰 자료 글자 뽑기 실패', file.n, e?.message); }
  if (body.replace(/\s/g, '').length < 100) throw new Error('글자를 읽을 수 없는 파일이에요. (그림으로 된 PDF, 사진, 압축 파일 등) 한글·PDF·워드·엑셀 원본으로 올려 주세요.');
  await query('insert into tip_trust (path, body, by_email) values ($1, $2, $3) on conflict (path) do update set body = excluded.body, by_email = excluded.by_email, at = now()', [file.p, body, by]);
  at = 0;
}
export async function trustedPaths(paths) {
  if (!paths.length) return new Set();
  await ensure();
  return new Set((await query('select path from tip_trust where path = any($1::text[])', [paths])).rows.map((r) => r.path));
}

// ── 글 → 문단 ── 물음(Q1.)·조문·제목에서 나누고, 너무 짧으면 이어 붙임
const HEAD = /^(Q\s*\d+|문\s*\d+|제\s*\d+\s*(조|장|절)|[□■◆▶❏]|<[^>]{2,40}>|\[[^\]]{2,40}\])/;
const PART = /^([○●◦▪❍※①-⑳]|\d{1,2}[.)]\s|[가-하][.)]\s|\(\d+\)|[-·•]\s|A\s*[.:]|답\s*[.:])/;
const LEADER = /(?:[·.…‥․∙・ㆍ_‧⋅=*-]\s*){5,}/;
const NOISE = /^[-–—]?\s*\d{1,4}\s*[-–—]?$/;
const NEED = 0.6;
export function chunksOf(body) {
  const out = [];
  let page = 1, head = '', cur = null;
  const paged = body.includes(PAGE);
  const flush = () => { if (cur && cur.t.replace(/\s/g, '').length >= 15) out.push(cur); cur = null; };
  for (const raw of body.split('\n')) {
    if (raw === PAGE) { page++; continue; }
    const l = raw.trim();
    if (!l || NOISE.test(l) || LEADER.test(l)) continue; // 쪽 번호·목차 줄
    const isHead = HEAD.test(l), long = cur ? cur.t.length : 0, max = cur && /^Q\s*\d/.test(cur.t) ? 900 : 480;
    if (cur && ((isHead && long >= 40) || (PART.test(l) && long >= 260) || long + l.length > max)) flush();
    if (isHead) head = l.slice(0, 70);
    if (!cur) cur = { p: paged ? page : 0, h: isHead ? '' : head, t: '', gap: '' };
    cur.t += `${cur.gap}${l}`;
    // 줄이 낱말 중간에서 끊겼으면 붙이고, 아니면 띄움
    cur.gap = / $/.test(raw) || /[.?!다:)\]>]$/.test(l) || !paged ? ' ' : '';
  }
  flush();
  return out.map(({ p, h, t }) => ({ p, h, t, n: flatText(`${h} ${t}`), hn: flatText(/^Q\s*\d/.test(t) ? t.slice(0, 90) : h || t.slice(0, 50)) }));
}

// 지금 쓰는 자료들: 1분마다 목록을 보고, 새 자료만 글을 읽음
let docs = [], at = 0, busy = null;
const memo = new Map();
async function load() {
  if (Date.now() - at < 60_000) return docs;
  busy ||= (async () => {
    await ensure();
    const { rows } = await query(`select t.id::text as tip, (f.i - 1)::int as f, f.x->>'n' as name, f.x->>'p' as path, extract(epoch from r.at)::text as at
      from my_tips t, jsonb_array_elements(t.files) with ordinality as f(x, i) join tip_trust r on r.path = f.x->>'p' where t.visibility = 'pub' order by r.at desc limit 60`);
    const need = rows.filter((r) => memo.get(r.path)?.at !== r.at).map((r) => r.path);
    for (const p of need) {
      const { rows: [x] } = await query('select body, extract(epoch from at)::text as at from tip_trust where path = $1', [p]);
      if (x) memo.set(p, { at: x.at, list: chunksOf(x.body) });
    }
    for (const p of memo.keys()) if (!rows.some((r) => r.path === p)) memo.delete(p);
    docs = rows.filter((r) => memo.has(r.path)).map((r) => ({ tip: r.tip, f: r.f, doc: r.name.replace(/\.[a-z0-9]+$/i, ''), list: memo.get(r.path).list }));
    at = Date.now();
  })().finally(() => { busy = null; });
  await busy;
  return docs;
}

// 질문의 뜻(같은 뜻의 말 포함)이 거의 다 모인 문단을 찾음. 가장 중요한 말은 꼭 들어 있어야 함
// words: 일머리 사전으로 넓힌 말 [{ w, alts, say }]
export async function findTrusted(q, words, intent, max = 2) {
  const all = (await load()).flatMap((d) => d.list.map((c, i) => ({ d, c, i })));
  if (!all.length) return [];
  const ms = meanings(q).map((m) => {
    if (m.re) return { ...m, has: (s) => m.re.test(s) };
    // 뜻 목록에 없는 낱말은 일머리 사전의 말까지
    const alts = [m.say, ...words.filter((x) => flatText(x.w).startsWith(m.say)).flatMap((x) => x.alts.map(flatText))].filter((x) => x.length > 1);
    return { ...m, has: (s) => alts.some((x) => s.includes(x)) };
  });
  // '연구생활장려금'처럼 긴 이름은 뜻 목록에서 빠져도 꼭 함께 봄
  for (const x of words) {
    const w = flatText(x.w);
    if (w.length < 4 || ms.some((m) => (m.re ? m.re.test(w) : w.startsWith(m.say)))) continue;
    const alts = [w, ...x.alts.map(flatText)].filter((t) => t.length > 1);
    const has = (s) => alts.some((t) => s.includes(t)), df = all.filter(({ c }) => has(c.n)).length;
    if (!df && intent.sent) continue;
    // 그 이름을 두루 다루는 자료(세 문단 이상)면 문단마다 이름이 적혀 있지 않아도 그 이야기로 봄
    const about = new Set(docs.filter((d) => d.list.reduce((n, c) => n + (has(c.n) ? 1 : 0), 0) >= 3));
    ms.push({ k: `=${w}`, w: 3, say: w, has, about });
  }
  if (!ms.length) return [];
  // 자료에 드문 말일수록 무겁게. 문장으로 물었을 때 어디에도 없는 낱말은 말버릇일 수 있어 가볍게 봄
  const big = Math.log(all.length + 50);
  for (const x of ms) { const df = all.filter(({ c }) => x.has(c.n)).length; x.df = df; x.v = x.w * (df ? Math.log((all.length + 50) / (df + 1)) / big : x.re || !intent.sent ? 1 : 0.5); }
  const sum = ms.reduce((n, x) => n + x.v, 0), core = ms.reduce((m, x) => (x.v > m.v ? x : m));
  if (!core.df) return []; // 가장 중요한 말이 자료에 없음
  const hits = [];
  for (const { d, c, i } of all) {
    const ok = (x) => x.has(c.n) || Boolean(x.about?.has(d));
    if (!ok(core) || !ms.every((x) => !x.about || ok(x)) || !ms.some((x) => x.has(c.n))) continue;
    const got = ms.filter(ok), cov = got.reduce((n, x) => n + x.v, 0) / sum;
    if (cov < NEED || (got.length < 2 && ms.length > 1)) continue;
    const top = ms.filter((x) => !x.about?.has(d) && x.has(c.hn)).reduce((n, x) => n + x.v, 0) / sum; // 물음·제목에 든 만큼
    // 말 하나만 찾을 때는 제목에 있는 문단만
    if (ms.length === 1 && !top) continue;
    hits.push({ d, c, i, s: cov + top * 0.8 + 0.15 * Math.min(1, fits(intent, c.t)) });
  }
  hits.sort((x, y) => y.s - x.s);
  const show = [...words.flatMap((x) => x.alts), ...ms.map((m) => m.say || (q.replace(/\s+/g, '').match(m.re) || [])[0])].filter((x) => x && x.length > 1);
  return hits.filter((x) => x.s >= hits[0].s * 0.85).slice(0, max).map(({ d, c, i, s }) => ({ kind: 'trust', key: `trust:${d.tip}:${d.f}:${i}`, file: `file:${d.tip}:${d.f}`, s,
    title: `${d.doc}${c.p ? ` ${c.p}쪽` : ''}`, doc: d.doc, page: c.p, by: '관리자가 신뢰로 표시한 자료', href: `/files/${d.tip}/${d.f}?c=${i}`,
    line: `${c.h && !c.t.startsWith(c.h) ? `${c.h} › ` : ''}${snippet(c.t, show, 170)}`,
    // A.I.에게는 문단 전체와, 짧으면 다음 문단까지
    full: [c.h, c.t, c.t.length < 400 ? d.list[i + 1]?.t : ''].filter(Boolean).join('\n').slice(0, 1200) }));
}

// 자료 화면용: 찾은 문단과 그 앞뒤
export async function trustedPart(tip, f, i) {
  const d = (await load()).find((x) => x.tip === String(tip) && x.f === Number(f));
  if (!d) return null;
  const n = Math.max(0, Math.min(d.list.length - 1, Number(i) || 0));
  return { doc: d.doc, n, total: d.list.length, parts: d.list.slice(Math.max(0, n - 1), n + 2).map((c) => ({ p: c.p, h: c.h, t: c.t, on: c === d.list[n] })) };
}
