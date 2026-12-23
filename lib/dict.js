// 용어 사전: 올라온 법령·규정(DB)에서 자동으로 만들어 DB(dict_terms)에 저장해 둡니다.
// 규정이 바뀌었을 때만 다시 만들고, 화면은 저장된 것을 읽기만 해서 빠릅니다.
import { query, tx } from '@/lib/db';
import { categoryOf } from '@/lib/lawkinds';
import { buildDict } from '@/lib/dictbuild';
import { DICT_STOP } from '@/content/dictstop';
import { initialOf } from '@/content/terms';

const g = globalThis;
g.__clipDictChk ??= { at: 0, sig: '' };

let ready = null;
function ensure() {
  if (!ready) {
    ready = (async () => {
      await query(`create table if not exists dict_terms (
        term text primary key, ini text, type text, n_defs int, n_arts int, data jsonb not null)`);
      await query('create table if not exists dict_meta (k text primary key, v text)');
    })().catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// 규정 목록이 바뀌었는지 알아보는 값 (개수·마지막 수정 시각·조문 수·빼는 단어)
async function signature() {
  const { rows } = await query(
    `select count(*)::int as n, coalesce(max(updated_at)::text, '') as t,
            (select count(*)::int from articles) as a,
            (select coalesce(sum(length(body)), 0)::bigint from articles)::text as b from laws`
  );
  return `v2|${rows[0].n}|${rows[0].t}|${rows[0].a}|${rows[0].b}|${DICT_STOP.join(',')}`;
}

// 사전을 새로 만들어 저장
export async function rebuildDict() {
  await ensure();
  const sig = await signature();
  const [{ rows: laws }, { rows: arts }] = await Promise.all([
    query('select * from laws'),
    query(`select law_id, slug, no, title, regexp_replace(body, '(^|\\n)[|] [^\\n]*', '', 'g') as body from articles where slug !~ '^(annex|form)-' order by law_id, sort_order`)
  ]);
  const byLaw = new Map(laws.map((l) => [l.id, {
    id: l.id, name: l.name, short: l.short || l.name,
    group: (l.category || categoryOf(l.kind)) === '학교' ? 'rule' : 'law', articles: []
  }]));
  for (const a of arts) byLaw.get(a.law_id)?.articles.push(a);
  const pick = (r) => ({ short: r.short, no: r.no, title: r.title, href: r.href, group: r.group });
  const rows = buildDict([...byLaw.values()], DICT_STOP).map((t) => ({
    term: t.term,
    ini: initialOf(t.term),
    type: t.type,
    n_defs: t.defs.length,
    n_arts: t.arts.length,
    data: {
      defs: t.defs.map((d) => ({ ...pick(d), text: d.text.length > 600 ? d.text.slice(0, 600) + '…' : d.text })),
      arts: t.arts.slice(0, 40).map(pick)
    }
  }));
  await tx(async (q) => {
    await q('delete from dict_terms');
    await q(`insert into dict_terms (term, ini, type, n_defs, n_arts, data)
             select term, ini, type, n_defs, n_arts, data
             from jsonb_to_recordset($1::jsonb) as x(term text, ini text, type text, n_defs int, n_arts int, data jsonb)`,
      [JSON.stringify(rows)]);
    await q(`insert into dict_meta (k, v) values ('sig', $1) on conflict (k) do update set v = excluded.v`, [sig]);
  });
  g.__clipDictChk = { at: Date.now(), sig };
  return rows.length;
}

// 저장된 사전이 지금 규정과 맞는지 확인 (1분에 한 번), 다르면 다시 만들기
async function fresh() {
  if (Date.now() - g.__clipDictChk.at < 60_000) return;
  await ensure();
  const [sig, { rows }] = await Promise.all([signature(), query(`select v from dict_meta where k = 'sig'`)]);
  if (rows[0]?.v !== sig) {
    // 동시에 두 번 만들다 부딪히면, 이미 저장된 사전을 그대로 씁니다
    try { await rebuildDict(); } catch (e) { if (!rows[0]) throw e; }
  }
  else g.__clipDictChk = { at: Date.now(), sig };
}

// 단어 목록만 (가벼움): 초성 상자·검색용
export async function getDictIndex() {
  await fresh();
  const { rows } = await query('select term, ini, type, n_defs, n_arts from dict_terms');
  return rows
    .map((r) => ({ term: r.term, ini: r.ini, type: r.type, nd: r.n_defs, na: r.n_arts }))
    .sort((a, b) => a.term.localeCompare(b.term, 'ko'));
}

// 카드 내용 (정의·조문): 화면에 보이는 단어만
export async function getDictCards(terms) {
  await fresh();
  const { rows } = await query('select term, data from dict_terms where term = any($1)', [terms]);
  return Object.fromEntries(rows.map((r) => [r.term, r.data]));
}

// 자주 찾는데 사전에는 없는 단어(예: 숙박비): 제목에 그 단어가 든 조문이 있으면 용어로 만들어 줌
export async function titleTerms(words) {
  const ws = [...new Set(words.map((w) => String(w).trim()))].filter((w) => /^[^\s%_\\]{2,12}$/.test(w));
  if (!ws.length) return { terms: [], cards: {} };
  const { rows } = await query(
    `select w, a.slug, a.no, a.title, l.id, l.short, l.name, l.kind, l.category
     from unnest($1::text[]) as w join articles a on position(w in a.title) > 0 join laws l on l.id = a.law_id
     order by l.id, a.sort_order`, [ws]);
  const cards = {};
  for (const r of rows) {
    (cards[r.w] ??= { defs: [], arts: [] }).arts.push({ short: r.short || r.name, no: r.no, title: r.title, href: `/laws/${r.id}/${r.slug}`,
      group: (r.category || categoryOf(r.kind)) === '학교' ? 'rule' : 'law' });
  }
  const terms = Object.entries(cards).map(([w, c]) => ({ term: w, ini: initialOf(w), type: 'title', nd: 0, na: c.arts.length }));
  for (const c of Object.values(cards)) c.arts = c.arts.slice(0, 40);
  return { terms, cards };
}

// 통합 검색의 '관련 용어'
export async function relatedTerms(q, limit = 6) {
  if (!g.__clipDictChk.sig) await fresh(); // 이 서버에서 처음일 때만 확인
  const w = String(q || '').replace(/\s+/g, '');
  if (!w) return [];
  const { rows } = await query(
    `select term, type from dict_terms
     where position(replace(term, ' ', '') in $1) > 0 or replace(term, ' ', '') like '%' || $1 || '%'
     order by (type = 'def') desc, length(term) desc limit $2`, [w, limit]);
  return rows.map((r) => r.term);
}

// 규정을 올리거나 지운 직후: 바로 다시 만듭니다
export async function clearDict() {
  try { await rebuildDict(); } catch { g.__clipDictChk = { at: 0, sig: '' }; }
}
