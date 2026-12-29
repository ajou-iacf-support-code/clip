// 길찾기와 통합검색: 검색어를 법령·규정(항·호까지), 공개 팁, 공개 팁의 첨부 파일과 맞춰 경로를 만듭니다. AI를 쓰지 않습니다.
import { query } from '@/lib/db';
import { baseWords, synonyms, findArticles } from '@/lib/aisearch';
import { sayGroups, readyWords } from '@/lib/saywords';
import { EFFECT, withLabel } from '@/lib/effect';
import { fundOf, placeOf, spread } from '@/lib/scope';
import { categoryOf } from '@/lib/lawkinds';
import { publicTips, myTips } from '@/lib/tipsdb';
import { caseTips } from '@/lib/casetips';
import { findTrusted } from '@/lib/trusted';
import { ensureTexts } from '@/lib/filetext';
import { intentOf, fits, isFiller, isEmpty, fixTypo, isPlain } from '@/lib/ask';
import { courseWeight, plainCourse, isStudy } from '@/lib/course';
import { scopeWeight, dropAgency, offScope } from '@/lib/scopelaw';
import { splitBody, usable, snippet, plain } from '@/lib/clause';

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();
// 학교 규정 이름은 거의 다 '아주대학교 …'로 시작하므로 이름을 견줄 때는 뺌
const noAjou = (s) => s.replace(/^아주대(학교)?(?=.)/, '');

// 어디에나 나오는 말: 다른 말이 있으면 빼고 찾음
const COMMON = new Set(['방법', '절차', '기준', '업무', '처리', '신청', '확인', '관리', '사용', '문의', '내용', '사항', '규정', '법령', '조문', '필요', '진행', '작성', '제출', '자료', '서류', '학교', '대학', '교내', '우리', '직원', '담당자', '일반', '종류', '집행', '지급', '구입', '구매', '비용', '금액', '기준금액', '기준액']);
// 문장으로 적었을 때의 서술어 (규정에 없어도 괜찮은 말)
const VERB = /(와서|해서|어서|아서|면서|하고|려고|는데|한다|했다|된다|있다|없다|싶다|합니다|습니다|입니다|니까|해야|할지|받은|받을|하는|했을|때문|때|중에|전에|후에|갔다|왔다|다녀온|다녀왔)$/;

// 조문 전체를 서버 메모리에 두고 씀 (1분마다 바뀌었는지 확인)
let vocab = new Map();
let corpus = null, sig = '', seen = 0, loading = null;
async function articles() {
  if (corpus && Date.now() - seen < 60_000) return corpus;
  loading ||= (async () => {
    const s = (await query('select count(*) as n, max(id) as i, sum(length(body)) as b from articles')).rows[0];
    const now = `${s.n}/${s.i}/${s.b}`;
    if (!corpus || now !== sig) {
      const { rows } = await query(
        `select l.id as law, l.name, l.short, l.kind, l.category, a.slug, a.no, a.title, a.body, a.sort_order as so, ${EFFECT}
         from articles a join laws l on l.id = a.law_id where a.slug <> 'addenda'`);
      corpus = rows.map((r) => ({ ...r, raw: r.no, no: withLabel(r.no, r), short: r.short || r.name, rule: (r.category || categoryOf(r.kind)) === '학교', fund: fundOf(`${r.short || ''} ${r.name}`),
        nt: norm(r.title), nn: noAjou(norm(r.name + (r.short || ''))), nb: norm(r.body),
        // 별표·서식은 온갖 말이 다 들어 있으므로 줄마다 따로 맞춰 봄
        rows: /^(annex|form)-/.test(r.slug) ? splitBody(r.body).map((p) => (usable(p.t) ? norm(p.t) : '')) : null }));
      link(corpus);
      vocab = words4(corpus);
      sig = now;
    }
    seen = Date.now();
    return corpus;
  })().finally(() => { loading = null; });
  return loading;
}

// 조문을 항·호로 나누고, 그 항이 가리키는 다른 항의 글(ctx)을 붙여 둠
// 예) 제10항 "제4항 각 호에서 정한 금액의 10% 이상" → 제4항의 "학위과정별 학생인건비"로도 찾을 수 있게
function link(list) {
  const byNo = new Map(list.map((a) => [`${a.law}|${norm(a.raw)}`, a]).reverse());
  for (const a of list) a.cs = splitBody(a.body).map((p) => ({ ...p, n: norm(p.t), ctx: '' }));
  const pick = (a, hang) => a.cs.filter((c) => c.at === hang || c.at.startsWith(hang + ' ')).map((c) => c.n).join(' ').slice(0, 900);
  for (const a of list) {
    if (a.rows) continue;
    a.follow = [];
    for (const c of a.cs) {
      const out = [];
      const head = c.at.match(/^(제\d+항) 제/);
      if (head) out.push(a.cs.find((x) => x.at === head[1])?.n || ''); // 호는 그 항의 첫머리와 함께
      for (const m of c.t.matchAll(/제(\d+)조(?:의(\d+))?(?:제(\d+)항)?|(?<![조\d])제(\d+)항/g)) {
        // "법 제12조", "「…법」 제3조"는 다른 법령
        if (m[1] && /(법|영|령|규칙|규정|」|훈령|고시)\s*$/.test(c.t.slice(0, m.index))) continue;
        const to = m[1] ? byNo.get(`${a.law}|제${m[1]}조${m[2] ? `의${m[2]}` : ''}`) : a;
        if (!to || to.rows || !to.cs) continue;
        const hang = m[3] || m[4];
        if (hang) { if (`제${hang}항` !== c.at.split(' ')[0] || to !== a) out.push(to.nt, pick(to, `제${hang}항`)); }
        else if (to !== a) {
          out.push(to.nt);
          // "제40조를 준용한다": 그 조문 전체가 적용됨
          if (/^\s*(의 규정)?(을|를)?\s*준용/.test(c.t.slice(m.index + m[0].length)) && c.t.length < 260) { out.push(to.nb.slice(0, 4000)); (to.used ||= []).push({ a, i: a.cs.indexOf(c) }); }
        }
      }
      c.ctx = out.join(' ').slice(0, 5000);
    }
    a.nc = a.cs.map((c) => c.ctx).join(' ');
    // 대학에는 따로 정한 조문이 있는 '정부출연기관 …', '영리기관 …' 조문은 뒤로 (대학이 준용하는 조문은 그대로)
    const m = (a.title || '').match(/^(정부출연기관|영리기관|국ㆍ공립연구기관|국공립연구기관|특정연구기관)(등)?\s+(.+)$/);
    if (m) {
      const uni = list.find((b) => b.law === a.law && norm(b.title) === norm(`대학 ${m[3]}`));
      if (m[1] === '영리기관' || (uni && !norm(uni.body).includes(`${norm(a.raw)}를준용`) && !norm(uni.body).includes(`${norm(a.raw)}을준용`))) a.other = m[1];
    }
  }
}
// 오타를 고칠 때 견줄 말: 규정에 세 번 넘게 나온 네 글자 이상의 말
function words4(list) {
  const m = new Map();
  for (const a of list) for (const w of baseWords5(`${a.title || ''} ${a.body}`)) m.set(w, (m.get(w) || 0) + 1);
  for (const [w, n] of m) if (n < 3) m.delete(w);
  return m;
}
const baseWords5 = (t) => (String(t).match(/[가-힣]{4,}/g) || []).map((w) => w.replace(/(에서|으로|에게|까지|부터|은|는|이|가|을|를|의|에|로|와|과|도)$/, '')).filter((w) => w.length >= 4);

// 목차의 점선
const LEADER = /(?:[·.…‥․∙・ㆍ_‧⋅=*-]\s*){5,}/;
const dots = (s) => String(s || '').replace(new RegExp(LEADER, 'g'), ' … ').trim();

const NUM = /\d\s*(원|만|천|억|일|년|개월|퍼센트|%)|\d,\d{3}|100분의|[일이삼사오육칠팔구십백]천?만\s*원|:\s*\d{2,}(?![.\d])/;

// "정산할", "구입하는"은 "정산", "구입"으로도 찾음
const stem = (w) => { const s = w.replace(/(하는|하기|할|한|함|된|될|됨|별)$/, ''); return s !== w && s.length >= 2 ? [s] : []; };

// 검색어 → 꼭 있어야 할 말들 [{ w, alts }]
function wordsOf(q) {
  // 평소 쓰는 말은 일머리 사전으로 규정의 말로 바꿈
  const { groups, rest } = sayGroups(q);
  const all = baseWords(rest).filter((w) => !VERB.test(w));
  const main = all.filter((w) => !COMMON.has(w));
  return [...groups.map((g) => ({ ...g, say: true })), ...(main.length || groups.length ? main : all).map((w) => ({ w, alts: [w, ...stem(w), ...synonyms(w)] }))];
}

// 관리자가 신뢰로 표시한 자료에서 찾기 (사용자가 쓴 팁 글은 넣지 않음)
export async function trustTips(q, max = 2, skip = new Set()) {
  try {
    await readyWords();
    const intent = intentOf(q), all = wordsOf(q), left = all.filter((x) => x.say || !(isFiller(x.w) || isEmpty(x.w)));
    return (await findTrusted(q, left.length ? left : all, intent, max)).filter((x) => !skip.has(x.key));
  } catch (e) { console.error('신뢰 자료 찾기 실패', e?.message); return []; }
}

// skip: 버린 경로에 나온 조문('travel/16')과 팁은 빼고 찾음
// email: 통합검색에서는 로그인한 사람의 '나만 보기' 팁도 함께 찾음 (길찾기는 공개 팁만)
async function evidence(asked, { files = false, skip = [], email = '' } = {}) {
  const q = dropAgency(plainCourse(asked)); // 로스쿨 → 법학전문대학원
  const drop = new Set(skip);
  const empty = null;
  await readyWords();
  let words = wordsOf(q);
  if (!words.length) return empty;
  const [arts, tips] = await Promise.all([articles(), tipSources(files, email)]);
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
  // 문장으로 물었을 때: 오타는 고치고, 규정에 없는 군더더기 말은 버림
  const fixed = [], intent = intentOf(q);
  let lost = 0;
  if (intent.sent) { const left = words.filter((x) => !isEmpty(x.w)); if (left.length) words = left; }
  if (words.some((x) => !known(x.w))) {
    words = words.flatMap((x) => {
      if (known(x.w) || x.say) return [x];
      if (!x.alts.some(known)) {
        if (isPlain(x.w)) return [];
        // '인정받아야' → 인정
        const noun = x.w.match(/^(.{2,}?)(받|되|하|시키)[가-힣]*$/)?.[1];
        if (noun && known(noun)) return [{ w: noun, alts: [noun, ...synonyms(noun)] }];
        if (isFiller(x.w)) { lost++; return []; }
      }
      const f = fixTypo(x.w, vocab);
      if (!f) return [x];
      fixed.push({ from: x.w, to: f });
      return [{ w: f, alts: [f, ...stem(f), ...synonyms(f)] }];
    });
  }
  // "학생인건비"가 규정에 있는 말이면, 그 일부인 "인건비"만 든 조문까지 넓히지 않음
  words = words.map((x) => (!x.say && x.w.length >= 4 && known(x.w) ? { ...x, alts: x.alts.filter((w) => w === x.w || !x.w.includes(w) || x.w.length - w.length === 1) } : x));
  // 학사 질문의 '대학원생·석사과정'은 대학원 규정이면 맞은 것으로 봄 (조문에는 '학생'으로만 적혀 있으므로)
  if (isStudy(q)) words = words.map((x) => (/^(대학원생?|석사|박사|석사과정|박사과정)$/.test(x.w) ? { ...x, alts: [...new Set([...x.alts, '대학원'])] } : /^(학부생?|학사과정)$/.test(x.w) ? { ...x, alts: [...new Set([...x.alts, '학사과정', '학칙'])] } : x));
  // 규정에도 팁에도 없는 말이 있으면 맞는 경로가 없는 것 → A.I. 추천
  if (!words.length || !words.every((x) => x.alts.some(known))) return empty;

  const has = (hay, x) => x.alts.some((w) => hay.includes(w));
  const df = new Map(words.map((x) => [x, arts.filter((a) => has(a.nb, x) || has(a.nt, x)).length || 1]));
  // 앞에 적은 말이 보통 찾는 대상이므로 조금 더 무겁게
  const wt = (x) => Math.log(1 + arts.length / df.get(x)) * (x === words[0] ? 1.25 : 1);
  // 얼마·며칠을 묻는 질문은 숫자가 적힌 줄을 앞으로
  const amount = /얼마|한도|상한|최대|단가|금액|비율|몇|며칠|일수|기간/.test(q);
  // 알아듣지 못한 말을 버리고 남은 말이 흔한 말뿐이면 엉뚱한 조문이 나오므로 A.I.에게 넘김
  if (lost && words.every((x) => df.get(x) > arts.length * 0.03)) return empty;
  const askPct = intent.kinds[0]?.k === 'pct'; // 몇 %인지 물으면 금액이 적힌 줄을 앞세우지 않음
  const need = Math.ceil(words.length / 2);
  const show = words.flatMap((x) => x.alts);

  // 조문 점수: 제목·본문에 맞은 말. 그다음 그 조문 안에서 맞은 항·호 고르기
  // (규정에는 없고 팁에만 있는 말이 섞였으면, 나머지 말만 맞은 조문은 엉뚱하므로 쓰지 않음)
  let hits = [];
  if (words.every((x) => x.alts.some(inLaw))) for (const a of arts) {
    let nb = a.nb;
    if (a.rows) { // 가장 많이 맞은 줄 하나로 점수를 매김
      if (!words.some((x) => has(nb, x))) continue;
      let top = 0; nb = '';
      for (const r of a.rows) { const s = r ? words.reduce((n, x) => n + (has(r, x) ? wt(x) : 0), 0) : 0; if (s > top) { top = s; nb = r; } }
    }
    // 다른 항·조를 가리키는 글에 있는 말도 맞은 것으로 봄 (무게는 절반)
    const via = a.nc ? words.filter((x) => !has(a.nt, x) && !has(nb, x) && !has(a.nn, x) && has(a.nc, x)) : [];
    const got = words.filter((x) => via.includes(x) || has(a.nt, x) || has(nb, x) || has(a.nn, x));
    if (got.length < need || !words.some((x) => has(a.nt, x) || has(nb, x))) continue;
    const base = words.reduce((s, x) => s + wt(x) * ((has(a.nt, x) ? 1.5 : 0) + (has(a.nn, x) ? 2 : 0) + (has(nb, x) ? 1 : 0) + (via.includes(x) ? 0.5 : 0)), 0) * (got.length / words.length) * (a.slug.startsWith('form-') ? 0.4 : a.no !== a.raw ? 0.6 : 1) * (a.other && !norm(q).includes(a.other) ? 0.6 : 1); // 서식과, 지금 시행 중이 아닌 조문은 뒤로
    hits.push({ a, base, all: got.length === words.length });
  }
  // 찾는 말이 모두 든 조문이 있으면 그것만
  // (다만 교내연구비와 교외연구비는 기준이 다르므로, 한쪽만 나오면 다른 쪽의 가까운 조문도 함께)
  if (hits.some((h) => h.all)) {
    const part = hits.filter((h) => !h.all).sort((x, y) => y.base - x.base);
    hits = hits.filter((h) => h.all);
    for (const f of ['in', 'out']) if (!hits.some((h) => h.a.fund === f)) hits.push(...part.filter((h) => h.a.fund === f).slice(0, 2));
  }
  hits = hits.filter(({ a }) => !drop.has(`${a.law}/${a.slug}`));
  const cw = new Map(), course = (a) => { if (!cw.has(a.law)) cw.set(a.law, courseWeight(a.name, q) * scopeWeight(a.name, asked)); return cw.get(a.law); };
  hits.sort((x, y) => y.base * course(y.a) - x.base * course(x.a));
  const cl = [];
  for (const { a, base } of hits.slice(0, 60)) {
    const parts = a.cs;
    const scored = parts.map((p, i) => {
      const n = p.n;
      // 별표의 줄은 제목(국내·국외 등)과 함께 봐야 뜻이 통함
      const got = words.filter((x) => has(n, x) || (a.rows && has(a.nt, x)));
      // 이 항에는 없지만 조문 제목이나 가리키는 항에 있는 말
      const far = a.rows ? [] : words.filter((x) => !got.includes(x) && (has(a.nt, x) || has(p.ctx, x)));
      const all = got.reduce((s, x) => s + wt(x), 0) + far.reduce((s, x) => s + wt(x) * 0.7, 0);
      const fit = fits(intent, p.t) * all * 1.8;
      // 정합성(%): 찾는 말이 얼마나 들었는지 + 묻는 것(금액·비율·기간)이 적혀 있는지
      const sum = words.reduce((s, x) => s + wt(x), 0) || 1;
      const cover = words.reduce((s, x) => s + wt(x) * (n.includes(x.w) || (x.say && got.includes(x)) ? 1 : got.includes(x) ? 0.97 : far.includes(x) || has(a.nn, x) ? 0.92 : 0), 0) / sum;
      const m = Math.round(100 * cover * (intent.kinds.length ? 0.8 + 0.2 * Math.min(1, fits(intent, p.t)) : 1));
      const inRow = !a.rows || got.some((x) => has(n, x));
      const s1 = got.reduce((s, x) => s + wt(x), 0) * (p.table ? 2.4 : 0.8);
      // 비슷한 말이 아니라 적은 말 그대로 든 줄이면 조금 더
      const same = got.reduce((s, x) => s + (x.w.length >= 4 && x.alts.length > 1 && n.includes(x.w) ? wt(x) * 2 : 0), 0);
      // 그 말로 시작하는 항·호("3. 회의비: …")는 바로 그 내용이므로 가산
      const lead = words.some((x) => x.alts.some((w) => norm(plain(p.t)).startsWith(w))) ? 2 : 0;
      return { a, i, m, at: p.at, t: p.t, hit: inRow ? got.length : 0, s: (intent.sent && intent.kinds.length && !fit ? 0.7 : 1) * (a.other && !norm(q).includes(a.other) ? 0.6 : 1) * (base + got.reduce((s, x) => s + wt(x) * 2, 0) * got.length + far.reduce((s, x) => s + wt(x) * 1.2, 0) * (got.length ? got.length + far.length * 0.5 : 0.5) + lead + same + (got.length ? Math.max(fit, amount && !askPct && NUM.test(p.t) ? s1 : 0) : 0)) };
    }).filter((p) => p.hit && usable(p.t));
    // 제목만 맞은 조문은 첫 줄을 씀
    if (!scored.length && words.some((x) => has(a.nt, x)) && parts[0] && usable(parts[0].t)) scored.push({ a, i: 0, at: parts[0].at, t: parts[0].t, hit: 0, s: base });
    // 별표는 찾는 말이 가장 많이 든 줄만 (줄마다 다른 내용이므로)
    const most = a.rows ? Math.max(0, ...scored.map((p) => p.hit)) : 0;
    cl.push(...scored.filter((p) => p.hit >= most).sort((x, y) => y.s - x.s).slice(0, a.rows ? 6 : 3));
  }
  // 그 말을 여러 번 다루는 규정일수록 앞으로 (한 번 스치듯 나온 규정이 먼저 오지 않게)
  const per = new Map();
  for (const c of cl) per.set(c.a.law, (per.get(c.a.law) || 0) + 1);
  for (const c of cl) c.s *= (1 + Math.log(per.get(c.a.law)) * 0.45) * course(c.a);
  cl.sort((x, y) => y.s - x.s);

  // 업무팁·첨부 파일: 긴 파일에는 온갖 말이 다 있으므로, 핵심어가 있고 나머지 말도 그 가까이(두세 줄 안)에 모여 있는 것만
  const nouns = words.filter((x) => x.say || !(VERB.test(x.w) || isFiller(x.w) || isEmpty(x.w) || COMMON.has(x.w)));
  const core = (nouns.length ? nouns : words).reduce((m, x) => (wt(x) > wt(m) ? x : m));
  const sumW = words.reduce((s, x) => s + wt(x), 0) || 1;
  const near = tips.filter((t) => !drop.has(t.key) && has(t.hay, core)).map((t) => {
    const name = norm(`${t.title} ${t.by || ''}`), ls = t.lines.map(norm), span = t.kind === 'file' ? 3 : 6;
    const inName = words.filter((x) => has(name, x));
    let top = { s: -1, i: 0 };
    for (let i = 0; i < Math.max(1, ls.length); i++) {
      const w = ls.slice(i, i + span).join('');
      if (!has(w, core) && !inName.includes(core)) continue;
      const first = ls[i] && has(ls[i], core) ? 0.02 : 0; // 핵심어가 있는 줄부터 보여 줌
      // 목차 줄('제1장 ······ 3')은 뒤로
      const got = words.filter((x) => inName.includes(x) || has(w, x));
      if (words.length <= 3 && got.length < Math.ceil(words.length * 0.6)) continue; // 짧은 검색어는 말이 거의 다 있어야 함
      const v = got.reduce((n, x) => n + wt(x), 0) / sumW + first + 0.15 * Math.min(1, fits(intent, t.lines.slice(i, i + span).join(' '))) - (LEADER.test(t.lines[i] || '') ? 0.3 : 0);
      if (v > top.s) top = { s: v, i };
    }
    if (top.s < 0.55) return null;
    // PDF는 문장이 줄 중간에서 끊기므로 다음 줄까지 이어서 보여 줌
    // 그 가운데 찾는 말이 가장 많이 든 줄 (핵심어가 있는 줄 먼저)
    const val = (i) => words.reduce((n, x) => n + (ls[i] && has(ls[i], x) ? wt(x) * (x === core ? 2 : 1) : 0), 0) + wt(core) * 0.6 * Math.min(1, fits(intent, t.lines[i] || ''));
    let at = top.i;
    for (let i = top.i + 1; i < Math.min(ls.length, top.i + span); i++) if (val(i) > val(at)) at = i;
    let line = t.lines[at] || '';
    const next = t.kind === 'file' && !/[.다]$/.test(line) ? t.lines[at + 1] : '';
    if (next && !LEADER.test(next)) line += ` ${next}`;
    return { ...t, line: dots(line), focus: core.alts.some((w) => norm(line).includes(w)) ? core.alts : show, s: top.s };
  }).filter(Boolean).sort((x, y) => y.s - x.s);
  const tipHits = near.filter((t) => t.s >= near[0].s * 0.6).slice(0, 4);

  const n = { law: cl.length ? hits.length : 0, tip: tipHits.filter((t) => t.kind === 'tip').length, file: tipHits.filter((t) => t.kind === 'file').length };
  if (!cl.length && !tipHits.length) return empty;
  return { cl: withFollow(cl), tipHits, show, n, fixed };
}

// 뽑힌 조문을 '준용'하는 조문이 같은 규정에 있으면 바로 뒤에 붙임 (예: 정부출연기관 제40조 → 대학 제49조)
function withFollow(cl) {
  const uni = (c) => (c.a.used || []).find((x) => /대학/.test(x.a.title + x.a.body.slice(0, 80)));
  const at = cl.slice(0, 3).findIndex(uni);
  if (at < 0) return cl;
  const top = cl[at], u = uni(top);
  const c = u.a.cs[u.i], key = (x) => `${x.a.law}/${x.a.slug}#${x.i}`, add = { a: u.a, i: u.i, at: c.at, t: c.t, hit: 1, s: top.s, follow: true };
  return [...cl.slice(0, at + 1).filter((x) => key(x) !== key(add)), add, ...cl.slice(at + 1).filter((x) => key(x) !== key(add))];
}

// "여비규정", "여비규정 16조", "여비규정 제16조 제1항"처럼 규정 이름·조문 번호로 찾기
async function byName(q) {
  const m = q.match(/제?\s*(\d+)\s*조(?:\s*의\s*(\d+))?(?:\s*제?\s*(\d+)\s*항)?(?:\s*제?\s*(\d+)\s*호)?/);
  const name = noAjou(norm(m ? q.replace(m[0], ' ') : q)).replace(/(의|은|는|이|가|을|를)$/, '');
  if (name.length < 2) return [];
  const all = await articles();
  // 이름이 똑같은 규정 → 그 이름이 들어간 규정 (너무 많으면 규정 이름으로 보지 않음)
  const laws = [...new Map(all.filter((a) => a.nn.includes(name)).map((a) => [a.law, a])).values()];
  const same = laws.filter((a) => norm(a.short) === name || noAjou(norm(a.name)) === name);
  const use = same.length ? same : laws.length <= 3 ? laws : [];
  const out = [];
  for (const { law } of use.slice(0, 3)) {
    const no = m && norm(`제${m[1]}조${m[2] ? `의${m[2]}` : ''}`);
    const arts = all.filter((a) => a.law === law && (!m || norm(a.raw) === no)).sort((x, y) => ((x.no !== x.raw) - (y.no !== y.raw)) || x.so - y.so).slice(0, m ? 1 : 3);
    for (const a of arts) {
      const parts = splitBody(a.body).map((p, i) => ({ a, i, at: p.at, t: p.t })).filter((p) => usable(p.t));
      const at = [m?.[3] && `제${m[3]}항`, m?.[4] && `제${m[4]}호`].filter(Boolean).join(' ');
      const pick = at ? parts.filter((p) => p.at === at || p.at.startsWith(at + ' ')) : [];
      out.push(...(pick.length ? pick : parts).slice(0, m ? 4 : 1));
    }
  }
  return out;
}

// 저장해 둔 조문(항·호)을 다시 꺼냄. arts: [{ k: '법령/조문#번호', h: 글의 앞부분 }]
// 규정을 새로 올려 번호가 밀렸으면 앞부분이 같은 항·호를 찾고, 없어졌으면 뺌
export async function partsOf(arts, show = '', len = 180) {
  const all = await articles(), by = new Map(all.map((a) => [`${a.law}/${a.slug}`, a]));
  const words = show ? wordsOf(show).flatMap((x) => x.alts) : [], out = [];
  for (const { k, h, has } of arts) {
    const [base, n] = String(k).split('#'), a = by.get(base);
    if (!a) continue;
    let i = Number(n) || 0;
    // has: 그 말이 들어 있는 항·호 (규정이 바뀌어 항 번호가 달라져도 따라감)
    if (has) i = Math.max(0, a.cs.findIndex((c) => c.t.replace(/\s+/g, '').includes(has.replace(/\s+/g, ''))));
    if (h && !a.cs[i]?.n.startsWith(h)) i = a.cs.findIndex((c) => c.n.startsWith(h));
    const c = a.cs[i];
    if (!c || !usable(c.t) || out.some((x) => x.key === `${base}#${i}`)) continue;
    out.push({ key: `${base}#${i}`, h: c.n.slice(0, 30), at: c.at, t: words.length ? snippet(c.t, words, len) : plain(c.t).slice(0, len), title: `${a.short} ${a.no}${c.at ? ` ${c.at}` : ''}`, sub: a.title || '',
      href: `/laws/${base}?hit=${i}`, m: 0, fund: a.fund, src: a.rule ? 'rule' : 'law', place: placeOf(`${a.title || ''} ${c.t}`) });
  }
  return out;
}

// 통합검색용: 맞은 항·호와 팁·첨부 파일 (한 조문에서 두 곳까지)
export async function searchAll(q, { files = false, email = '', laws = 24, tips = 4 } = {}) {
  const [e, direct, book] = await Promise.all([evidence(q, { files, email }).then((r) => r || { cl: [], tipHits: [], show: [], fixed: [] }), byName(q), files ? Promise.all([caseTips(q), trustTips(q)]).then((x) => x.flat()) : []]);
  e.tipHits = e.tipHits.filter((t) => !book.some((b) => b.file === t.key)); // 신뢰 자료로 이미 보여 주는 파일은 빼고
  // 규정 이름이나 조문 번호로 찾은 것이 먼저
  const first = new Set(direct.map((c) => `${c.a.law}/${c.a.slug}#${c.i}`));
  e.cl = [...direct, ...e.cl.filter((c) => !first.has(`${c.a.law}/${c.a.slug}#${c.i}`))];
  const per = {};
  const wide = [...new Map(e.cl.map((c) => [`${c.a.law}/${c.a.slug}#${c.i}`, c])).values()].filter((c) => (per[`${c.a.law}/${c.a.slug}`] = (per[`${c.a.law}/${c.a.slug}`] || 0) + 1) <= (direct.length && c.a === direct[0].a ? 5 : c.a.rows ? 6 : 2)).slice(0, 60)
    .map((c) => ({ key: `${c.a.law}/${c.a.slug}#${c.i}`, at: c.at, t: snippet(c.t, e.show, 180), m: first.has(`${c.a.law}/${c.a.slug}#${c.i}`) ? 0 : c.m || 0, s: c.s || 0,
      fund: c.a.fund, src: c.a.rule ? 'rule' : 'law', place: placeOf(`${c.a.title || ''} ${c.t}`) }));
  // 점수가 너무 낮은 것은 빼고, 처음 보여 줄 것(front)은 갈래마다 하나씩은 들어가게
  const best = wide[0]?.s || 0, all = wide.filter((x) => !x.s || x.s >= best * 0.3 || x.m >= 90).slice(0, laws);
  const front = new Set((direct.length ? all.slice(0, 5) : spread(all, 6)).map((x) => x.key));
  // 같은 조문의 정합성 90% 이상인 곳은 원문에서 함께 표시
  const marks = (x) => (x.m >= 90 ? [x.key, ...all.filter((y) => y.key !== x.key && y.m >= 90 && y.key.split('#')[0] === x.key.split('#')[0]).map((y) => y.key)].map((k) => k.split('#')[1]) : []);
  return {
    fixed: e.fixed || [],
    best: direct.length ? 100 : Math.max(0, ...all.map((x) => x.m)), // 가장 높은 정합성 (낮으면 못 찾은 것으로 봄)
    laws: all.map(({ s, ...x }) => ({ ...x, front: front.has(x.key), marks: marks(x) })).sort((x, y) => y.front - x.front),
    tips: [...book.map((t) => ({ key: t.key, kind: t.kind, title: t.title, by: t.by, href: t.href, only: t.only, t: t.kind === 'trust' ? t.line : shorten(t.line, 160) })), ...e.tipHits.slice(0, tips).map((t) => ({ key: t.key, kind: t.kind, title: t.title, by: t.by, href: t.href, mine: t.mine, t: snippet(t.line, t.focus, 130) }))]
  };
}

// A.I.에게 보낼 근거: 통합검색·길찾기와 같은 결과를 앞에 두고, 나머지는 낱말로 찾은 조문으로 채움
// first: 못 찾은 질문에서 찾아 둔 조문 (맨 앞에 보냄)
export async function askArticles(q, text = q, limit = 16, first = []) {
  const [e, rest, corpus] = await Promise.all([evidence(q).catch(() => null), findArticles(text, limit), first.length ? articles() : []]);
  const pinned = [...new Set(first.map((x) => x.k.split('#')[0]))].map((k) => corpus.find((a) => `${a.law}/${a.slug}` === k)).filter(Boolean);
  const pick = e ? [...new Map(e.cl.map((c) => [`${c.a.law}/${c.a.slug}`, c.a])).values()] : [];
  const all = pick.filter((a) => !a.rows);
  // 교내 규정이 순위에서 밀려도 두 개까지는 꼭 함께 보냄
  const top = all.slice(0, 6);
  if (top.filter((a) => a.rule).length < 2) top.push(...all.slice(6).filter((a) => a.rule).slice(0, 2));
  const key = (a) => `${a.law}/${a.slug}`;
  // 교내연구비·교외연구비 기준이 다르면 양쪽을 모두 보냄 (별표는 맞은 줄만)
  const rowsOf = (a) => { let n = 0; return e.cl.filter((c) => c.a === a && (n += c.t.length) <= 2400).sort((x, y) => x.i - y.i).map((c) => c.t).join('\n'); }; // 가장 잘 맞은 줄부터 담고 원래 순서로
  for (const f of ['in', 'out']) { const a = pick.find((x) => x.fund === f && x.rows); if (a) top.push({ ...a, part: rowsOf(a) }); }
  // 법령의 별표도 앞쪽에 있으면 맞은 줄만 보냄 (예: 산업기술혁신사업 공통 운영요령 별표 5)
  for (const a of pick.slice(0, 6).filter((x) => x.rows && !x.fund).slice(0, 2)) top.unshift({ ...a, part: rowsOf(a) });
  for (const a of [...pinned].reverse()) {
    const at = top.findIndex((x) => key(x) === key(a)), had = at >= 0 ? top.splice(at, 1)[0] : a;
    // 별표는 찾아 둔 줄을 맨 앞에
    const mine = a.rows ? first.filter((x) => x.k.split('#')[0] === key(a)).map((x) => a.cs[Number(x.k.split('#')[1])]?.t).filter(Boolean).join('\n') : '';
    top.unshift(mine ? { ...had, part: [mine, had.part].filter(Boolean).join('\n') } : had);
  }
  const had = new Set(top.map(key));
  return [...top.map((a) => ({ law: a.law, name: a.name, short: a.short, kind: a.kind, slug: a.slug, no: a.no, title: a.title, full: a.body, body: a.part ? `${a.part}\n…(관련된 줄만 옮김)` : a.body.length > 4000 ? `${a.body.slice(0, 4000)} …(이하 생략)` : a.body })),
    ...rest.filter((a) => !had.has(key(a)) && !offScope(a.name, q))].slice(0, limit);
}

const shorten = (s, n) => (s.length > n ? `${s.slice(0, n).replace(/[\s.,]+$/, '')}…` : s);
// 이어 둔 조문 → 길찾기에서 쓰는 항·호
async function pinClauses(arts) {
  if (!arts?.length) return [];
  const by = new Map((await articles()).map((a) => [`${a.law}/${a.slug}`, a]));
  return (await partsOf(arts)).map((p) => { const [k, i] = p.key.split('#'), a = by.get(k), c = a.cs[i]; return { a, i: Number(i), at: c.at, t: c.t, m: 0, s: 0, hit: 1, pin: true }; });
}

// opts.pins: 답으로 이어 둔 조문 [{ k, h }]
export async function matchLaws(q, opts = {}) {
  // 통합검색과 같은 순서로: 답으로 이어 둔 조문(pins) → 규정 이름·조문 번호로 찾은 것 → 낱말로 찾은 것
  const drop = new Set(opts.skip || []);
  const [e, direct, pinned, book] = await Promise.all([evidence(q, opts).then((r) => r || { cl: [], tipHits: [], show: [], n: { law: 0, tip: 0, file: 0 } }), byName(q), pinClauses(opts.pins), opts.files ? Promise.all([caseTips(q, drop), trustTips(q, 2, drop)]).then((x) => x.flat()) : []]);
  const at = (c) => `${c.a.law}/${c.a.slug}`, id = (c) => `${at(c)}#${c.i}`, keep = (c) => !drop.has(at(c));
  const pins = pinned.filter(keep), names = direct.filter(keep), seen = new Set([...pins, ...names].map(id));
  // 가장 잘 맞은 것에 견주어 많이 모자라는 조문은 단계로 만들지 않음 (낱말만 스친 다른 규정이 끼지 않게)
  const best = e.cl[0]?.s || 0, floor = pins.length ? 0.5 : 0.4;
  const cl = [...pins, ...names, ...e.cl.filter((c) => !seen.has(id(c)) && c.s >= best * floor)];
  const { show } = e, tipHits = e.tipHits.filter((t) => !book.some((b) => b.file === t.key));
  if (!cl.length && !tipHits.length && !book.length) return { ok: false, paths: [], n: { law: 0, tip: 0, file: 0 } };
  const n = { ...e.n, law: new Set(cl.map(at)).size, book: book.filter((x) => x.kind === 'case').length, trust: book.filter((x) => x.kind === 'trust').length };

  // ── 경로 만들기 ──
  const items = {};
  const refOf = (c) => {
    const key = `${c.a.law}/${c.a.slug}#${c.i}`;
    items[key] ??= { key, group: c.a.rule ? 'rule' : 'law', title: `${c.a.short} ${c.a.no}${c.at ? ` ${c.at}` : ''}`,
      sub: `${c.a.title ? `(${c.a.title}) ` : ''}${snippet(c.t, show, 170)}`, href: `/laws/${c.a.law}/${c.a.slug}${c.pin ? `?hit=${c.i}` : c.m >= 90 ? `?hit=${c.i}&m=${c.m}` : ''}` };
    return key;
  };
  const refTip = (t) => {
    items[t.key] ??= { key: t.key, group: 'tip', file: t.kind === 'file', title: t.title, sub: `${snippet(t.line, show, 170)}${t.by ? ` · ${t.by}` : ''}`, href: t.href };
    return t.key;
  };
  const lawStep = (list, one) => {
    const a = list[0].a;
    const its = [...list].sort((x, y) => x.a.so - y.a.so || x.i - y.i)
      .map((c) => ({ x: [one ? '' : c.a.no.replace(/\.$/, ''), c.at].filter(Boolean).join(' ') + `${one && !c.at ? '' : ': '}${snippet(c.t, show, 150)}`, refs: [refOf(c)] }))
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

  // 사례집: 조문에 답이 없는 질문이면 맨 앞에, 아니면 조문 다음에
  // 신뢰 자료도 같은 자리에. 사용자가 쓴 팁은 믿을 만한지 알 수 없으므로 '공개 팁 중심 경로'에만 둠
  const bookStep = [['case', '정부연구비 Q&A 사례집에서 확인하기'], ['trust', '신뢰 자료에서 확인하기']].map(([k, t]) => [t, book.filter((x) => x.kind === k)]).filter(([, l]) => l.length).map(([title, l]) => ({ t: title, refs: l.map((x) => x.key), items: l.map((x) => {
    const t = x.kind === 'trust' ? x.line : shorten(x.line, 150);
    items[x.key] ??= { key: x.key, group: 'tip', book: x.kind === 'case', trust: x.kind === 'trust', title: x.title, sub: `${t} · ${x.by}`, href: x.href };
    return { x: `${x.title}${x.kind === 'trust' ? ':' : ''} ${t}`, refs: [x.key] };
  }) }));
  const bookFirst = book[0]?.only;
  const paths = [];
  if (cl.length) {
    // 답으로 이어 둔 조문이 있으면 조문마다 한 단계씩, 그다음 우리 학교 기준
    const pinSteps = [...new Set(pins.map(at))].slice(0, 3).map((k) => lawStep(pins.filter((c) => at(c) === k), true));
    const others = cl.filter((c) => !pins.includes(c));
    const own = ['out', 'in'].map((f) => others.filter((c) => c.a.rule && c.a.fund === f)).filter((l) => l.length)
      // 우리 학교 기준은 비목별로 정리된 별표가 맞았으면 별표에서
      .map((l) => (l.some((c) => c.a.rows) ? l.filter((c) => c.a.rows).slice(0, 2) : l)).map((l) => build(l, 1)[0]);
    const first = pins.length ? [...pinSteps, ...(own.length ? own : build(others.filter((c) => !pins.some((p) => at(p) === at(c))), 1))] : build(cl, 3);
    if (bookFirst) first.unshift(...bookStep); else first.push(...bookStep);
    paths.push(path('law', '법령·규정 경로', pins.length ? '답이 적힌 조문부터, 우리 학교 기준까지' : '가장 많이 맞는 규정 순서로', first));
    // 다른 규정 중심: 앞 경로에 나오지 않은 규정부터, 교내 규정과 법령의 순서를 바꿔서
    // 교내연구비와 교외연구비 기준이 다 있으면 따로 볼 수 있는 경로도 만듦
    const [ci, co] = ['in', 'out'].map((f) => cl.filter((c) => c.a.fund === f));
    const both = ci.length && co.length;
    if (both) {
      // 더 잘 맞은 기준부터
      const two = cl.indexOf(ci[0]) < cl.indexOf(co[0]) ? [ci, co] : [co, ci];
      if (!pins.length) paths[0] = path('law', '교내·교외연구비 함께', '두 기준을 나란히 비교해서', [...two.flatMap((l) => build(l, 1)), ...build(cl.filter((c) => !c.a.fund && c.s >= best * 0.6), 1), ...bookStep]);
      paths.push(path('out', '교외연구비만', '산학협력단·국가연구개발 기준으로', build(co, 3)), path('in', '교내연구비만', '교내연구비 관리기준으로', build(ci, 3)));
    }
    const used = new Set(first.flatMap((c) => c.refs));
    const usedLaw = new Set(cl.filter((c) => used.has(`${c.a.law}/${c.a.slug}#${c.i}`)).map((c) => c.a.law));
    const left = cl.filter((c) => !used.has(`${c.a.law}/${c.a.slug}#${c.i}`));
    const top = cl[0].a.rule;
    left.sort((x, y) => (usedLaw.has(x.a.law) - usedLaw.has(y.a.law)) || ((x.a.rule === top) - (y.a.rule === top)) || y.s - x.s);
    if (left.length && !both) paths.push(path('law2', '다른 규정 중심 경로', top ? '법령과 나머지 규정부터 보기' : '교내 규정과 나머지 법령부터 보기', build(left, 3)));
  }
  if (!cl.length && bookStep.length) paths.push(path('law', '안내 자료 경로', '사례집과 신뢰 자료의 내용으로', bookStep));
  if (tipHits.length) {
    const t = tipHits.filter((x) => x.kind === 'tip'), f = tipHits.filter((x) => x.kind === 'file');
    const steps = [t.length && tipStep(t, '공개 팁부터 보기'), f.length && tipStep(f, '첨부 파일에서 확인하기'), ...build(cl, 1)].filter(Boolean);
    const p = path('tip', '공개 팁 중심 경로', '동료가 올린 팁과 첨부 파일로', steps);
    if (paths.length) paths.push(p); else paths.push({ ...p, id: 'law' });
  }
  return { ok: true, paths, items: Object.values(items), n };
}

// 공개 팁과 그 첨부 파일 (로그인한 사람에게만)
async function tipSources(files, email) {
  // 공개 팁도 학교 안에서만 보는 자료이므로, 로그인하지 않은 사람에게는 글도 제목도 내보내지 않음
  if (!files) return [];
  try {
    const [pub, my] = await Promise.all([publicTips(300), email ? myTips(email) : []]);
    const tips = [...pub, ...my.filter((t) => t.visibility !== 'pub')];
    const link = (t) => (t.visibility === 'pub' ? `/tips?tab=pub#tip-${t.id}` : `/tips#tip-${t.id}`);
    const out = tips.map((t) => ({ kind: 'tip', key: `utip:${t.id}`, title: t.title, by: t.ownerName, mine: t.visibility !== 'pub', href: link(t),
      hay: norm([t.title, t.body, ...t.tags].join(' ')), lines: t.body.split('\n').map((l) => l.trim()).filter(Boolean) }));
    const all = tips.flatMap((t) => t.files.map((f, i) => ({ t, f, i })));
    if (!all.length) return out;
    await ensureTexts();
    const { rows } = await query('select path, body from tip_file_texts where path = any($1::text[])', [all.map((x) => x.f.p)]);
    const body = new Map(rows.map((r) => [r.path, r.body]));
    for (const { t, f, i } of all) {
      const b = body.get(f.p) || '';
      out.push({ kind: 'file', key: `file:${t.id}:${i}`, title: f.n, by: `‘${t.title}’ 팁의 첨부`, mine: t.visibility !== 'pub', href: link(t),
        hay: norm(f.n + ' ' + b), lines: b.split('\n').filter((l) => l.length > 3) });
    }
    return out;
  } catch (e) { console.error('팁 찾기 실패', e?.message); return []; }
}
