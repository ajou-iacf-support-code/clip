// 길찾기: 검색어를 법령·규정(항·호까지), 공개 팁, 공개 팁의 첨부 파일과 맞춰 경로를 만듭니다. AI를 쓰지 않습니다.
import { query } from '@/lib/db';
import { baseWords, synonyms } from '@/lib/aisearch';
import { categoryOf } from '@/lib/lawkinds';
import { publicTips } from '@/lib/tipsdb';
import { ensureTexts } from '@/lib/filetext';
import { splitBody, usable, snippet, plain } from '@/lib/clause';

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// 어디에나 나오는 말: 다른 말이 있으면 빼고 찾음
const COMMON = new Set(['방법', '절차', '기준', '업무', '처리', '신청', '확인', '관리', '사용', '문의', '내용', '사항', '규정', '법령', '조문', '필요', '진행', '작성', '제출', '자료', '서류', '학교', '대학', '교내', '우리', '직원', '담당자', '일반', '종류', '집행', '지급', '구입', '구매', '비용', '금액']);
// 문장으로 적었을 때의 서술어 (규정에 없어도 괜찮은 말)
const VERB = /(와서|해서|어서|아서|면서|하고|려고|는데|한다|했다|된다|있다|없다|싶다|합니다|습니다|입니다|니까|해야|할지|받은|받을|하는|했을|때문|때|중에|전에|후에|갔다|왔다|다녀온|다녀왔)$/;

// 조문 전체를 서버 메모리에 두고 씀 (1분마다 바뀌었는지 확인)
let corpus = null, sig = '', seen = 0, loading = null;
async function articles() {
  if (corpus && Date.now() - seen < 60_000) return corpus;
  loading ||= (async () => {
    const s = (await query('select count(*) as n, max(id) as i, sum(length(body)) as b from articles')).rows[0];
    const now = `${s.n}/${s.i}/${s.b}`;
    if (!corpus || now !== sig) {
      const { rows } = await query(
        `select l.id as law, l.name, l.short, l.kind, l.category, a.slug, a.no, a.title, a.body, a.sort_order as so
         from articles a join laws l on l.id = a.law_id where a.slug <> 'addenda'`);
      corpus = rows.map((r) => ({ ...r, short: r.short || r.name, rule: (r.category || categoryOf(r.kind)) === '학교',
        nt: norm(r.title), nn: norm(r.name + (r.short || '')), nb: norm(r.body) }));
      sig = now;
    }
    seen = Date.now();
    return corpus;
  })().finally(() => { loading = null; });
  return loading;
}

// 검색어 → 꼭 있어야 할 말들 [{ w, alts }]
function wordsOf(q) {
  const all = baseWords(q).filter((w) => !VERB.test(w));
  const main = all.filter((w) => !COMMON.has(w));
  return (main.length ? main : all).map((w) => ({ w, alts: [w, ...synonyms(w)] }));
}

// skip: 버린 경로에 나온 조문('travel/16')과 팁은 빼고 찾음
export async function matchLaws(q, { files = false, skip = [] } = {}) {
  const drop = new Set(skip);
  const empty = { ok: false, paths: [], n: { law: 0, tip: 0, file: 0 } };
  let words = wordsOf(q);
  if (!words.length) return empty;
  const [arts, tips] = await Promise.all([articles(), tipSources(files)]);
  const inLaw = (w) => arts.some((a) => a.nb.includes(w) || a.nt.includes(w) || a.nn.includes(w));
  const known = (w) => inLaw(w) || tips.some((t) => t.hay.includes(w));

  // 붙여 쓴 말은 흔한 말을 떼어 봄 ("회의비집행" → 회의비). 아무 데서나 자르면 "그래픽카드"가 '그래픽'에 맞아 버림
  words = words.flatMap((x) => {
    if (x.alts.some(known) || x.w.length < 4) return [x];
    for (let i = x.w.length - 2; i >= 2; i--) {
      const a = x.w.slice(0, i), b = x.w.slice(i);
      if (COMMON.has(b) && known(a)) return [{ w: a, alts: [a] }];
    }
    return [x];
  });
  // 규정에도 팁에도 없는 말이 있으면 맞는 경로가 없는 것 → A.I. 추천
  if (!words.length || !words.every((x) => x.alts.some(known))) return empty;

  const has = (hay, x) => x.alts.some((w) => hay.includes(w));
  const df = new Map(words.map((x) => [x, arts.filter((a) => has(a.nb, x) || has(a.nt, x)).length || 1]));
  const wt = (x) => Math.log(1 + arts.length / df.get(x));
  const need = Math.ceil(words.length / 2);
  const show = words.flatMap((x) => x.alts);

  // 조문 점수: 제목·본문에 맞은 말. 그다음 그 조문 안에서 맞은 항·호 고르기
  // (규정에는 없고 팁에만 있는 말이 섞였으면, 나머지 말만 맞은 조문은 엉뚱하므로 쓰지 않음)
  let hits = [];
  if (words.every((x) => x.alts.some(inLaw))) for (const a of arts) {
    const got = words.filter((x) => has(a.nt, x) || has(a.nb, x) || has(a.nn, x));
    if (got.length < need || !words.some((x) => has(a.nt, x) || has(a.nb, x))) continue;
    const base = words.reduce((s, x) => s + wt(x) * ((has(a.nt, x) ? 1.5 : 0) + (has(a.nn, x) ? 2 : 0) + (has(a.nb, x) ? 1 : 0)), 0) * (got.length / words.length);
    hits.push({ a, base, all: got.length === words.length });
  }
  // 찾는 말이 모두 든 조문이 있으면 그것만
  if (hits.some((h) => h.all)) hits = hits.filter((h) => h.all);
  hits = hits.filter(({ a }) => !drop.has(`${a.law}/${a.slug}`));
  hits.sort((x, y) => y.base - x.base);
  const cl = [];
  for (const { a, base } of hits.slice(0, 60)) {
    const parts = splitBody(a.body);
    const scored = parts.map((p, i) => {
      const n = norm(p.t);
      const got = words.filter((x) => has(n, x));
      // 그 말로 시작하는 항·호("3. 회의비: …")는 바로 그 내용이므로 가산
      const lead = words.some((x) => x.alts.some((w) => norm(plain(p.t)).startsWith(w))) ? 2 : 0;
      return { a, i, at: p.at, t: p.t, hit: got.length, s: base + got.reduce((s, x) => s + wt(x) * 2, 0) * got.length + lead };
    }).filter((p) => p.hit && usable(p.t));
    // 제목만 맞은 조문은 첫 줄을 씀
    if (!scored.length && words.some((x) => has(a.nt, x)) && parts[0] && usable(parts[0].t)) scored.push({ a, i: 0, at: parts[0].at, t: parts[0].t, hit: 0, s: base });
    cl.push(...scored.sort((x, y) => y.s - x.s).slice(0, 3));
  }
  // 그 말을 여러 번 다루는 규정일수록 앞으로 (한 번 스치듯 나온 규정이 먼저 오지 않게)
  const per = new Map();
  for (const c of cl) per.set(c.a.law, (per.get(c.a.law) || 0) + 1);
  for (const c of cl) c.s *= 1 + Math.log(per.get(c.a.law)) * 0.45;
  cl.sort((x, y) => y.s - x.s);

  const tipHits = tips.filter((t) => !drop.has(t.key)).map((t) => {
    const got = words.filter((x) => has(t.hay, x));
    if (got.length < Math.max(need, Math.ceil(words.length * 0.6))) return null;
    const lines = t.lines.map((l) => ({ l, n: words.filter((x) => has(norm(l), x)).length })).sort((x, y) => y.n - x.n);
    return { ...t, line: lines[0]?.n ? lines[0].l : t.lines[0] || '', s: got.length };
  }).filter(Boolean).sort((x, y) => y.s - x.s).slice(0, 4);

  const n = { law: cl.length ? hits.length : 0, tip: tipHits.filter((t) => t.kind === 'tip').length, file: tipHits.filter((t) => t.kind === 'file').length };
  if (!cl.length && !tipHits.length) return empty;

  // ── 경로 만들기 ──
  const items = {};
  const refOf = (c) => {
    const key = `${c.a.law}/${c.a.slug}#${c.i}`;
    items[key] ??= { key, group: c.a.rule ? 'rule' : 'law', title: `${c.a.short} ${c.a.no}${c.at ? ` ${c.at}` : ''}`,
      sub: `${c.a.title ? `(${c.a.title}) ` : ''}${snippet(c.t, show, 170)}`, href: `/laws/${c.a.law}/${c.a.slug}` };
    return key;
  };
  const refTip = (t) => {
    items[t.key] ??= { key: t.key, group: 'tip', file: t.kind === 'file', title: t.title, sub: `${snippet(t.line, show, 170)}${t.by ? ` · ${t.by}` : ''}`, href: t.href };
    return t.key;
  };
  const lawStep = (list, one) => {
    const a = list[0].a;
    const its = [...list].sort((x, y) => x.a.so - y.a.so || x.i - y.i)
      .map((c) => ({ x: [one ? '' : c.a.no.replace(/\.$/, ''), c.at].filter(Boolean).join(' ') + `${one && !c.at ? '' : ': '}${snippet(c.t, show)}`, refs: [refOf(c)] }))
      .filter((x, i, all) => all.findIndex((y) => y.x === x.x) === i);
    return { t: one ? `${a.short} ${a.no}${a.title ? ` ${a.title}` : ''}` : `${a.short}에서 확인하기`, items: its, refs: its.flatMap((i) => i.refs) };
  };
  const tipStep = (list, t) => {
    const its = list.map((x) => ({ x: `${x.title}${x.line ? `: ${snippet(x.line, show, 60)}` : ''}`, refs: [refTip(x)] }));
    return { t, items: its, refs: its.flatMap((i) => i.refs) };
  };
  // 규정별로 묶되, 규정이 하나뿐이면 조문별로
  const build = (list, max) => {
    const group = (key) => {
      const m = new Map();
      for (const c of list) { const k = key(c); if (!m.has(k)) m.set(k, []); if (m.get(k).length < 3) m.get(k).push(c); }
      return [...m.values()];
    };
    const byLaw = group((c) => c.a.law);
    const one = byLaw.length === 1;
    return (one ? group((c) => `${c.a.law}/${c.a.slug}`) : byLaw).slice(0, max).map((g) => lawStep(g, one));
  };
  const path = (id, name, desc, checks) => ({ id, name, desc, route: { title: q, checks, arrive: { t: '확인한 근거 조문과 증빙을 함께 남겨 처리합니다', refs: [...new Set(checks.map((c) => c.refs[0]))].slice(0, 3) } } });

  const paths = [];
  if (cl.length) {
    const first = build(cl, 3);
    if (tipHits.length) first.push(tipStep(tipHits.slice(0, 2), '동료가 올린 팁에서 확인하기'));
    paths.push(path('law', '법령·규정 경로', '가장 많이 맞는 규정 순서로', first));
    // 다른 규정 중심: 앞 경로에 나오지 않은 규정부터, 교내 규정과 법령의 순서를 바꿔서
    const used = new Set(first.flatMap((c) => c.refs));
    const usedLaw = new Set(cl.filter((c) => used.has(`${c.a.law}/${c.a.slug}#${c.i}`)).map((c) => c.a.law));
    const left = cl.filter((c) => !used.has(`${c.a.law}/${c.a.slug}#${c.i}`));
    const top = cl[0].a.rule;
    left.sort((x, y) => (usedLaw.has(x.a.law) - usedLaw.has(y.a.law)) || ((x.a.rule === top) - (y.a.rule === top)) || y.s - x.s);
    if (left.length) paths.push(path('law2', '다른 규정 중심 경로', top ? '법령과 나머지 규정부터 보기' : '교내 규정과 나머지 법령부터 보기', build(left, 3)));
  }
  if (tipHits.length) {
    const t = tipHits.filter((x) => x.kind === 'tip'), f = tipHits.filter((x) => x.kind === 'file');
    const steps = [t.length && tipStep(t, '공개 팁부터 보기'), f.length && tipStep(f, '첨부 파일에서 확인하기'), ...build(cl, 1)].filter(Boolean);
    const p = path('tip', '공개 팁 중심 경로', '동료가 올린 팁과 첨부 파일로', steps);
    if (paths.length) paths.push(p); else paths.push({ ...p, id: 'law' });
  }
  return { ok: true, paths, items: Object.values(items), n };
}

// 공개 팁과 (로그인한 사람에게만) 그 첨부 파일
async function tipSources(files) {
  try {
    const tips = await publicTips(300);
    const out = tips.map((t) => ({ kind: 'tip', key: `utip:${t.id}`, title: t.title, by: t.ownerName, href: `/tips?tab=pub#tip-${t.id}`,
      hay: norm([t.title, t.body, ...t.tags].join(' ')), lines: t.body.split('\n').map((l) => l.trim()).filter(Boolean) }));
    if (!files) return out;
    const all = tips.flatMap((t) => t.files.map((f, i) => ({ t, f, i })));
    if (!all.length) return out;
    await ensureTexts();
    const { rows } = await query('select path, body from tip_file_texts where path = any($1::text[])', [all.map((x) => x.f.p)]);
    const body = new Map(rows.map((r) => [r.path, r.body]));
    for (const { t, f, i } of all) {
      const b = body.get(f.p) || '';
      out.push({ kind: 'file', key: `file:${t.id}:${i}`, title: f.n, by: `‘${t.title}’ 팁의 첨부`, href: `/tips?tab=pub#tip-${t.id}`,
        hay: norm(f.n + ' ' + b), lines: b.split('\n').filter((l) => l.length > 3) });
    }
    return out;
  } catch (e) { console.error('팁 찾기 실패', e?.message); return []; }
}
