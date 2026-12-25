// 규정 최신화: 아주대 규정 사이트(rules.ajou.ac.kr)의 목록을 CLIP과 견주고, 고른 규정만 가져옵니다. (서버에서만 씀)
// 목록 확인은 일주일에 한 번(vercel.json의 crons) 또는 관리자가 누를 때. 반영은 사람이 누를 때만.
import { query, tx } from '@/lib/db';
import { SITE, parseList, parseRule, annexArticle, nameKey, isHospital, kindOfRule, dashDate, dotDate } from '@/lib/rulepage';
import { hwpLines } from '@/lib/hwp5';
import { ensureLawCols, saveLaw } from '@/lib/lawsdb';
import { categoryOf, normKind } from '@/lib/lawkinds';
import { diffArticles } from '@/lib/rulediff';

const BASE = process.env.RULE_SITE_BASE || SITE;
let ready = null;
function ensure() {
  if (!ready) {
    ready = (async () => {
      await ensureLawCols();
      await query(`create table if not exists rule_site (
        key text primary key, sid int not null, name text not null, kind text, field text, number text, date text, rev text, dept text)`);
      await query('create table if not exists rule_skip (key text primary key, name text not null, by_email text, at timestamptz not null default now())');
      await query('create table if not exists rule_meta (k text primary key, v text, at timestamptz not null default now())');
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}
const setMeta = (k, v) => query('insert into rule_meta (k, v, at) values ($1, $2, now()) on conflict (k) do update set v = excluded.v, at = now()', [k, String(v)]);

// ── 사이트에서 읽기 ──
async function get(path, bin = false) {
  let r;
  try { r = await fetch(BASE + path, { cache: 'no-store', signal: AbortSignal.timeout(20_000), headers: { 'user-agent': 'AjouCLIP/1.0 (Ajou University rule check, weekly)' } }); }
  catch (e) { throw new Error(`규정 사이트에 접속하지 못했어요. 잠시 뒤 다시 해 주세요. (${e?.cause?.code || e?.name || '연결 실패'})`); }
  if (!r.ok) throw new Error(`규정 사이트가 응답하지 않았어요. 잠시 뒤 다시 해 주세요. (${r.status})`);
  return bin ? r.arrayBuffer() : r.text();
}

// 현행 규정 목록 확인 → rule_site 표에 저장
export async function checkSite() {
  await ensure();
  try {
    const rows = new Map();
    for (let p = 1, more = true; more && p <= 80; p += 4) {
      const pages = await Promise.all([0, 1, 2, 3].map((i) => get(`/IRS/rule/list?crntYn=Y&pageNo=${p + i}`).then(parseList)));
      for (const list of pages) {
        const before = rows.size;
        for (const r of list) if (!rows.has(nameKey(r.name))) rows.set(nameKey(r.name), r);
        if (rows.size === before) { more = false; break; } // 빈 쪽이거나 마지막 쪽이 되풀이됨
      }
    }
    const { rows: [old] } = await query('select count(*)::int as n from rule_site');
    // 목록이 갑자기 줄면 사이트가 바뀌었거나 덜 읽은 것이므로 저장하지 않음
    if (rows.size < 20 || rows.size < old.n * 0.7) throw new Error(`규정 목록을 다 읽지 못했어요. (${rows.size}건) 사이트 화면이 바뀌었을 수 있어요.`);
    const data = [...rows].map(([key, r]) => ({ key, ...r }));
    await tx(async (q) => {
      await q('delete from rule_site');
      await q(`insert into rule_site (key, sid, name, kind, field, number, date, rev, dept)
               select key, sid, name, kind, field, number, date, rev, dept
               from jsonb_to_recordset($1::jsonb) as x(key text, sid int, name text, kind text, field text, number text, date text, rev text, dept text)`, [JSON.stringify(data)]);
    });
    await setMeta('ok', rows.size);
    await query("delete from rule_meta where k = 'err'");
    return rows.size;
  } catch (e) { await setMeta('err', e.message).catch(() => {}); throw e; }
}
export async function lastCheck() {
  await ensure();
  const { rows } = await query('select k, v, at from rule_meta');
  const m = Object.fromEntries(rows.map((r) => [r.k, { v: r.v, at: new Date(r.at).getTime() }]));
  return { ok: m.ok?.at || 0, total: Number(m.ok?.v) || 0, err: m.err && m.err.at > (m.ok?.at || 0) ? m.err.v : '' };
}

// ── CLIP과 견주기 ──
// change 바뀜, new 새 규정, none 사이트에 없음(직접 올려야 함), skip 빼 둠, same 최신
export async function ruleStatus() {
  await ensure();
  const [site, laws, skip] = await Promise.all([
    query('select * from rule_site order by name'),
    query('select id, name, short, kind, category, enforced, number, src, source_file from laws'),
    query('select key, name from rule_skip')
  ]);
  const own = laws.rows.filter((l) => (l.category || categoryOf(l.kind)) === '학교');
  const by = new Map(own.map((l) => [nameKey(l.name), l]));
  const skipped = new Set(skip.rows.map((r) => r.key)), seen = new Set(), out = [];
  for (const r of site.rows) {
    if (isHospital(r)) continue;
    const law = by.get(r.key);
    if (law) seen.add(law.id);
    const from = law ? law.src?.date || dashDate(law.enforced) : '';
    const st = skipped.has(r.key) && !law ? 'skip' : !law ? 'new' : law.src ? (law.src.date === r.date && law.src.number === r.number ? 'same' : 'change') : !from || from < r.date ? 'change' : 'same';
    out.push({ key: r.key, sid: r.sid, st, name: law?.name || r.name, field: r.field, dept: r.dept || '', from: dotDate(from), to: dotDate(r.date), id: law?.id || '', bySite: law?.source_file === 'upload:site' && law.id.startsWith('r') });
  }
  if (site.rows.length) for (const l of own) if (!seen.has(l.id)) out.push({ key: nameKey(l.name), sid: 0, st: 'none', name: l.name, field: '', dept: '', from: dotDate(dashDate(l.enforced)), to: '', id: l.id, gone: Boolean(l.src) });
  return out;
}
export async function countChanged() { return (await ruleStatus()).filter((r) => r.st === 'change').length; }

const siteRow = async (sid) => {
  await ensure();
  const { rows } = await query('select * from rule_site where sid = $1', [Number(sid) || 0]);
  if (!rows[0] || isHospital(rows[0])) throw new Error('규정 사이트 목록에 없는 규정이에요. ‘지금 확인하기’를 눌러 주세요.');
  return rows[0];
};
const findOwn = async (key) => {
  const { rows } = await query('select id, name, short, kind, category from laws');
  return rows.find((l) => (l.category || categoryOf(l.kind)) === '학교' && nameKey(l.name) === key) || null;
};

// 규정 한 건 가져오기 (본문 + 별표·서식 파일)
async function fetchRule(row) {
  const r = parseRule(await get(`/IRS/rule/detail/${row.sid}?crntYn=Y`));
  if (nameKey(r.name) !== row.key) throw new Error('규정 사이트의 이름이 목록과 달라요. ‘지금 확인하기’를 눌러 주세요.');
  if (!r.articles.some((a) => /^\d/.test(a.slug))) throw new Error('조문을 찾지 못했어요. ‘규정 올리기’로 파일을 올려 주세요.');
  const used = new Set(r.articles.map((a) => a.slug)), warn = [], got = [];
  for (let i = 0; i < r.files.length; i += 4) {
    got.push(...await Promise.all(r.files.slice(i, i + 4).map(async (f) => {
      if (/^\[[^\]]*\]\s*삭제/.test(f.title)) return [f, null];
      const buf = await get(`/IRS/rule/fileDownload?id=${f.id}&fileTp=BYL`, true); // 접속이 안 되면 여기서 멈춤 (별표가 빠진 채 저장하지 않게)
      try { return [f, hwpLines(buf)]; }
      catch { warn.push(f.title); return [f, ['이 별표·서식은 글을 읽지 못했어요. 규정 사이트에서 확인해 주세요.']]; }
    })));
  }
  for (const [f, lines] of got) { const a = lines && annexArticle(f, lines, used); if (a) r.articles.push(a); }
  return { ...r, warn };
}

// 비교 보기 (새 규정이면 내용 보기)
export async function compareRule(sid) {
  const row = await siteRow(sid), [now, law] = [await fetchRule(row), await findOwn(row.key)];
  const url = `${SITE}/IRS/rule/detail/${row.sid}?crntYn=Y`;
  if (!law) return { url, isNew: true, list: now.articles.map((a) => ({ no: a.no, title: a.title, t: a.text.find((l) => !l.startsWith('|')) || '' })), warn: now.warn };
  const { rows } = await query('select slug, no, title, body from articles where law_id = $1 order by sort_order', [law.id]);
  return { url, ...diffArticles(rows.map((a) => ({ ...a, title: a.title || '', text: a.body.split('\n') })), now.articles), warn: now.warn };
}

// 반영: 지금 내용을 사이트에서 다시 읽어 저장
export async function applyRule(sid) {
  const row = await siteRow(sid), [now, law] = [await fetchRule(row), await findOwn(row.key)];
  const bare = row.name.replace(/^(아주대학교|학교법인\s*대우학원)\s*(?=.)/, '');
  const full = /^(아주대학교|학교법인|총동창회)/.test(row.name) ? row.name : `아주대학교 ${row.name}`;
  const meta = {
    name: law?.name || full, short: law?.short || bare.replace(/^산학협력단 /, '산단 '),
    enforced: now.enforced || dotDate(row.date), number: [row.number, dotDate(row.date)].filter(Boolean).join(', '), revision: row.rev || now.revision, dept: row.dept || now.dept
  };
  const kind = law ? normKind(law.kind) : kindOfRule(row.name, row.kind);
  const r = await saveLaw({ meta, kind, articles: now.articles, src: { sid: row.sid, date: row.date, number: row.number }, lawId: law?.id || '' });
  await query('delete from rule_skip where key = $1', [row.key]);
  return { ...r, name: meta.name, enforced: meta.enforced, count: now.articles.length, warn: now.warn };
}

// 빼 두기 / 다시 넣기. 이미 넣은 규정이면 CLIP에서도 지움 (규정 사이트에서 새로 넣은 것만)
export async function skipRule(sid, on, email) {
  const row = await siteRow(sid);
  if (!on) { await query('delete from rule_skip where key = $1', [row.key]); return row.name; }
  await query('insert into rule_skip (key, name, by_email) values ($1, $2, $3) on conflict (key) do nothing', [row.key, row.name, email]);
  const law = await findOwn(row.key);
  if (law) await query("delete from laws where id = $1 and source_file = 'upload:site' and id like 'r%'", [law.id]);
  return row.name;
}
