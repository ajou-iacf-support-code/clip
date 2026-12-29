// 법령 최신화: 국가법령정보센터의 법령을 글로 정리해 공개한 자료(GitHub legalize-kr)와 CLIP의 법령을 견줍니다. (서버에서만 씀)
// 확인은 일주일에 한 번 또는 관리자가 누를 때, 반영은 사람이 누를 때만. 시행일 전인 개정본은 반영되지 않습니다.
import { query } from '@/lib/db';
import { parseLawMd } from '@/lib/lawmd';
import { dashDate, dotDate, annexArticle } from '@/lib/rulepage';
import { hwpLines } from '@/lib/hwp5';
import { hwpxLines } from '@/lib/lawparse';
import { ensureLawCols, saveLaw } from '@/lib/lawsdb';
import { categoryOf, normKind } from '@/lib/lawkinds';
import { diffArticles } from '@/lib/rulediff';

const RAW = process.env.LAW_SITE_BASE || 'https://raw.githubusercontent.com/legalize-kr';
const FILE = process.env.LAW_FILE_BASE || 'https://www.law.go.kr';
const REPO = { law: 'legalize-kr', adm: 'admrule-kr' };

let ready = null;
function ensure() {
  if (!ready) {
    ready = (async () => {
      await ensureLawCols();
      await query(`create table if not exists law_site (
        law_id text primary key, path text not null default '', name text, date text, given text, no text, dept text, md text, at timestamptz not null default now())`);
      await query("alter table law_site add column if not exists gone text not null default ''"); // 이번 개정으로 없어지는 별표
      await query('create table if not exists rule_meta (k text primary key, v text, at timestamptz not null default now())');
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}
const setMeta = (k, v) => query('insert into rule_meta (k, v, at) values ($1, $2, now()) on conflict (k) do update set v = excluded.v, at = now()', [k, String(v)]);
const today = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);

// ── 자료 읽기 ── 없는 파일이면 null
async function raw(path) {
  const [repo, p] = [path.slice(0, 3), path.slice(4)];
  let r;
  try { r = await fetch(`${RAW}/${REPO[repo]}/main/${p.split('/').map(encodeURIComponent).join('/')}`, { cache: 'no-store', signal: AbortSignal.timeout(15_000) }); }
  catch (e) { throw new Error(`공개 법령 자료에 접속하지 못했어요. 잠시 뒤 다시 해 주세요. (${e?.cause?.code || e?.name || '연결 실패'})`); }
  if (r.status === 404) return null;
  if (!r.ok) throw new Error(`공개 법령 자료가 응답하지 않았어요. 잠시 뒤 다시 해 주세요. (${r.status})`);
  return r.text();
}
// CLIP에는 있는데 새 시행본에는 없는 별표 (다른 고시로 옮겨 갔을 수 있어 반영 전에 알려 줌)
const annexSlug = (f) => `annex-${f.n.replace('의', '-')}`;
const goneOf = (now, old) => {
  if (!now.files.length) return [];
  const has = new Set(now.files.filter((f) => f.kind === '별표' && !/^삭제/.test(f.title)).map(annexSlug));
  return old.filter((a) => /^annex-[\d-]+$/.test(a.slug) && !has.has(a.slug) && !/^삭제/.test(a.title || '')).map((a) => `${a.no}${a.title ? ` ${a.title.replace(/\(제[^)]*관련\)/, '').trim()}` : ''}`);
};
async function pool(list, n, job) {
  const out = []; let i = 0;
  await Promise.all(Array.from({ length: Math.min(n, list.length) }, async () => { while (i < list.length) { const k = i++; out[k] = await job(list[k]); } }));
  return out;
}

// 법령 이름 → 있을 만한 곳
const flat = (s) => String(s || '').replace(/[\s·ㆍ・･「」,()]/g, '');
const KNOWN = {
  '산학협력단회계처리규칙': 'adm:교육부/_본부/고시/산학협력단회계처리규칙/본문.md',
  '연구실안전및유지관리비의사용내역서작성에관한세부기준': 'adm:과학기술정보통신부/_본부/고시/연구실 안전 및 유지관리비의 사용내역서 작성에 관한 세부기준/본문.md',
  '국가연구개발사업연구개발비사용기준': 'adm:과학기술정보통신부/_본부/고시/국가연구개발사업 연구개발비 사용 기준/본문.md',
  '국가연구개발시설장비의관리등에관한표준지침': 'adm:과학기술정보통신부/_본부/고시/국가연구개발 시설ㆍ장비의 관리 등에 관한 표준지침/본문.md',
  '농촌진흥청농업과학기술연구개발사업운영규정': 'adm:농림축산식품부/농촌진흥청/훈령/농촌진흥청 농업과학기술 연구개발사업 운영규정/본문.md',
  '무기체계부품국산화개발관리규정': 'adm:국방부/방위사업청/훈령/무기체계 부품국산화개발 관리규정/본문.md',
  '국가연구개발사업연구노트지침': 'adm:과학기술정보통신부/_본부/고시/국가연구개발사업 연구노트 지침/본문.md',
};
const ORGS = ['과학기술정보통신부', '교육부', '재정경제부', '고용노동부', '행정안전부', '산업통상부', '중소벤처기업부', '보건복지부'];
function places(name) {
  if (KNOWN[flat(name)]) return [KNOWN[flat(name)]];
  const n = name.normalize('NFC').replace(/[·・･]/g, 'ㆍ').trim(), m = /^(.*?)\s*(시행령|시행규칙)$/.exec(n);
  // 옛 법과 새 법의 이름이 같으면 '법률.md'가 옛 법, '법률(법률).md'가 새 법일 수 있어 둘 다 보고 최근 것을 씀
  if (m) return [m[2], `${m[2]}(${m[2] === '시행령' ? '대통령령' : '총리령'})`].map((k) => `law:kr/${m[1].replace(/\s/g, '')}/${k}.md`);
  const dir = n.replace(/\s/g, ''), adm = [];
  if (/(법|법률)$/.test(n)) return [`law:kr/${dir}/법률.md`, `law:kr/${dir}/법률(법률).md`];
  for (const o of ORGS) for (const k of ['고시', '훈령', '예규']) for (const v of new Set([n, dir])) adm.push(`adm:${o}/_본부/${k}/${v}/본문.md`);
  return [...['대통령령', '법률', '총리령', '교육부령', '과학기술정보통신부령', '재정경제부령'].map((k) => `law:kr/${dir}/${k}.md`), ...adm];
}
const ownLaws = async () => (await query('select id, name, kind, category, enforced, number, src from laws')).rows.filter((l) => (l.category || categoryOf(l.kind)) === '법령');

export async function checkLaws() {
  await ensure();
  try {
    const [laws, { rows }] = await Promise.all([ownLaws(), query('select law_id, path, at from law_site')]);
    const old = new Map(rows.map((r) => [r.law_id, r]));
    let found = 0, bad = '';
    await pool(laws, 5, async (l) => {
      const o = old.get(l.id);
      // 지난번에 못 찾은 법령은 한 달에 한 번만 다시 찾음
      if (o && !o.path && Date.now() - new Date(o.at) < 28 * 86400e3 && !KNOWN[flat(l.name)]) return;
      let path = '', md = null, p = null, err = '';
      const look = async (list) => {
        const got = await pool(list, 8, raw);
        got.forEach((t, i) => {
          if (!t) return;
          try { const x = parseLawMd(t); if (flat(x.name) === flat(l.name) && !x.off && (!p || x.date > p.date)) { p = x; path = list[i]; md = t; } }
          catch (e) { err = e.message; }
        });
      };
      if (o?.path?.startsWith('adm:')) await look([o.path]);
      if (!p) await look(places(l.name));
      if (!p && err) { bad = `${l.name}: ${err}`; return; }
      if (p) found++;
      const gone = p ? goneOf(p, (await query("select slug, no, title from articles where law_id = $1 and slug like 'annex-%' order by sort_order", [l.id])).rows).join(', ') : '';
      await query(`insert into law_site (law_id, path, name, date, given, no, dept, md, gone, at) values ($1,$2,$3,$4,$5,$6,$7,$8,$9, now())
        on conflict (law_id) do update set path=excluded.path, name=excluded.name, date=excluded.date, given=excluded.given, no=excluded.no, dept=excluded.dept, md=excluded.md, gone=excluded.gone, at=now()`,
        [l.id, p ? path : '', l.name, p?.date || null, p?.given || null, p?.no || null, p?.dept || null, p ? md : null, gone]);
    });
    if (!found) throw new Error(bad || '공개 법령 자료에서 법령을 하나도 찾지 못했어요. 자료의 주소나 모양이 바뀌었을 수 있어요.');
    await query('delete from law_site where law_id not in (select id from laws)');
    // 자료가 요즘도 새로 올라오는지 (못 읽어도 괜찮음)
    try {
      const r = await fetch('https://github.com/legalize-kr/legalize-kr/commits/main.atom', { cache: 'no-store', signal: AbortSignal.timeout(8000) });
      const d = r.ok && (await r.text()).match(/<entry>[\s\S]*?<updated>(\d{4}-\d\d-\d\d)/)?.[1];
      if (d) await setMeta('lawfresh', d);
    } catch { /* 표시만 안 함 */ }
    await setMeta('lawok', found);
    if (bad) await setMeta('lawerr', `읽지 못한 법령이 있어요. ${bad}`); else await query("delete from rule_meta where k = 'lawerr'");
    return found;
  } catch (e) { await setMeta('lawerr', e.message).catch(() => {}); throw e; }
}
export async function lastLawCheck() {
  await ensure();
  const { rows } = await query("select k, v, at from rule_meta where k like 'law%'");
  const m = Object.fromEntries(rows.map((r) => [r.k, { v: r.v, at: new Date(r.at).getTime() }]));
  return { ok: m.lawok?.at || 0, total: Number(m.lawok?.v) || 0, err: m.lawerr?.v || '', fresh: m.lawfresh?.v || '' };
}

const noOf = (s) => String(s || '').match(/제\s*([\d-]+)\s*호/)?.[1].replace(/^0+(?=\d)/, '') || '';
// change 바뀜, soon 시행 예정, check 직접 확인(CLIP이 더 늦은 시행본), none 자료에 없음, same 최신
function stateOf(law, s) {
  if (!s?.path) return 'none';
  const mine = dashDate(law.enforced);
  if (mine === s.date) return 'same';
  if (s.date > today()) return 'soon';
  if (!mine || mine < s.date) return 'change';
  return noOf(law.number) && noOf(law.number) === noOf(s.no) ? 'same' : 'check'; // 같은 개정이면 시행일 표기만 다른 것
}
export async function lawStatus() {
  await ensure();
  const [laws, { rows }] = await Promise.all([ownLaws(), query('select law_id, path, date, no, dept, gone from law_site')]);
  const by = new Map(rows.map((r) => [r.law_id, r]));
  if (!rows.length) return [];
  return laws.sort((a, b) => a.name.localeCompare(b.name, 'ko')).filter((l) => by.has(l.id)).map((l) => {
    const s = by.get(l.id), st = stateOf(l, s);
    return { key: l.id, sid: l.id, id: l.id, st, name: l.name, field: normKind(l.kind), dept: s.dept || '', from: dotDate(dashDate(l.enforced)), to: dotDate(s.date), days: st === 'soon' ? Math.round((new Date(s.date) - new Date(today())) / 86400e3) : 0, url: urlOf(l.name, s.path), drop: st === 'change' ? s.gone : '' };
  });
}
export async function countLawChanged() { return (await lawStatus()).filter((r) => r.st === 'change').length; }
const urlOf = (name, path) => `https://www.law.go.kr/${path?.startsWith('law:') ? '법령' : path ? '행정규칙' : '법령'}/${encodeURIComponent(name.replace(/\s/g, ''))}`;

async function load(id) {
  await ensure();
  const [{ rows: [law] }, { rows: [s] }] = await Promise.all([query('select id, name, short, kind, enforced, number, src from laws where id = $1', [String(id)]), query('select * from law_site where law_id = $1', [String(id)])]);
  if (!law || !s?.md) throw new Error('공개 자료에 없는 법령이에요. ‘지금 확인하기’를 눌러 주세요.');
  return { law, s, now: parseLawMd(s.md) };
}
const oldArts = async (id) => (await query('select slug, no, title, chapter, body from articles where law_id = $1 order by sort_order', [id])).rows.map((a) => ({ ...a, title: a.title || '', text: a.body.split('\n') }));
const isAnnex = (a) => /^(annex|form)-/.test(a.slug);

export async function compareLaw(id) {
  const { law, s, now } = await load(id), old = await oldArts(law.id), n = now.files.filter((f) => f.kind === '별표' && !/^삭제/.test(f.title)).length;
  return { url: now.url || urlOf(law.name, s.path), ...diffArticles(old.filter((a) => !isAnnex(a)), now.articles), warn: [], memo: n ? `별표 ${n}개는 여기서 비교하지 않고, 반영할 때 새 파일을 받아 바꿉니다.` : '' };
}

// 별표 파일 받기 (서식은 빈 양식이라 새로 받지 않고, 있던 것만 그대로 둠)
async function annexes(now, old) {
  const used = new Set(now.articles.map((a) => a.slug)), had = new Map(old.filter(isAnnex).map((a) => [a.slug, a])), out = [], kept = [], lost = [];
  const files = now.files.filter((f) => f.kind === '별표' && !/^삭제/.test(f.title));
  let down = false;
  const got = await pool(files, 4, async (f) => {
    if (down || !f.url) return null;
    try {
      const r = await fetch(f.url.replace('https://www.law.go.kr', FILE), { cache: 'no-store', signal: AbortSignal.timeout(12_000) });
      if (!r.ok) return null;
      const buf = await r.arrayBuffer(), b = new Uint8Array(buf);
      const lines = b[0] === 0xd0 && b[1] === 0xcf ? hwpLines(buf) : b[0] === 0x50 && b[1] === 0x4b ? hwpxLines(buf) : null;
      return lines?.length ? lines : null;
    } catch (e) { if (e?.name === 'TimeoutError' || e?.cause) down = true; return null; } // 접속이 안 되면 나머지는 시도하지 않음
  });
  files.forEach((f, i) => {
    const title = `[별표 ${f.n}] ${f.title}`;
    const slug = annexSlug(f);
    if (got[i]) { const a = annexArticle({ title }, got[i], used); if (a?.text.length) { out.push(a); return; } }
    const o = had.get(slug);
    if (o && !out.some((a) => a.slug === slug)) { out.push(o); kept.push(`별표 ${f.n}`); } else lost.push(`별표 ${f.n}`);
  });
  if (!now.files.length) out.push(...[...had.values()].filter((a) => a.slug.startsWith('annex-')));
  out.push(...[...had.values()].filter((a) => a.slug.startsWith('form-')));
  return { out, warn: [kept.length && `${kept.join(', ')}는 새 파일을 받지 못해 예전 내용을 그대로 두었어요`, lost.length && `${lost.join(', ')}는 받지 못했어요`].filter(Boolean) };
}

export async function applyLaw(id) {
  const { law, s, now } = await load(id), st = stateOf(law, s);
  if (st === 'soon') throw new Error(`아직 시행 전이에요. ${dotDate(s.date)}부터 반영할 수 있어요.`);
  if (st !== 'change') throw new Error('반영할 새 내용이 없어요.');
  const old = await oldArts(law.id), { out, warn } = await annexes(now, old);
  const arts = [...now.articles];
  // 자료에 부칙이 없으면 있던 부칙을 남기고 알려 줌
  const add = old.find((a) => a.slug === 'addenda');
  if (add && !arts.some((a) => a.slug === 'addenda')) { const memo = '이번 개정의 부칙은 국가법령정보센터 원문에서 확인하세요. 아래는 그 전까지의 부칙입니다.'; arts.push({ ...add, text: [memo, ...add.text.filter((l) => l !== memo)] }); }
  const r = await saveLaw({
    meta: { name: law.name, short: law.short || law.name, enforced: dotDate(now.date), number: now.number, revision: now.rev, dept: now.dept },
    kind: normKind(law.kind), articles: [...arts, ...out], src: { date: now.date, number: now.no, url: now.url || urlOf(law.name, s.path) }, lawId: law.id
  });
  return { ...r, name: law.name, enforced: dotDate(now.date), warn };
}
