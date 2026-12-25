// CLIP 일머리 사전: 평소 쓰는 말(say) → 규정에 나오는 말(mean)
// 관리자 화면에서 고친 내용(DB의 clip_words 표)을 검색에 씁니다. 표가 비어 있으면 content/words.js 로 처음 채웁니다.
import { query } from '@/lib/db';
import { WORDS, MORE } from '@/content/words';

// 단어 끝에 붙는 조사·어미 (긴 것부터 지웁니다)
export const TAILS = ['한테', '한테는', '으로부터', '에서는', '에서도', '으로는', '이라도', '하려면', '하려고', '해야하나', '해야해', '해야', '하는지', '되는지', '인지', '인가', '할까', '하나요', '되나요', '인가요', '나요', '까요',
  '에서', '에게', '으로', '부터', '까지', '처럼', '보다', '하고', '이랑', '하면', '되면', '이면', '라면', '인데', '는데', '했어', '해요', '돼요',
  '은', '는', '이', '가', '을', '를', '에', '의', '로', '와', '과', '도', '만', '요', '야', '나', '지', '면'];

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// 긴 말부터 맞춰 보도록 정리
const compile = (list) => list.flatMap((g) => g.say.map((raw) => {
  const open = raw.endsWith('~'), s = raw.replace(/~$/, '').trim();
  const esc = [...s.replace(/\s+/g, '')].map((c) => c.replace(/[.*+?^${}()|[\]\\]/g, '\\$&')).join('\\s*');
  // 낱말의 처음부터 맞고, 뒤에는 조사만 올 수 있음 ('기술'의 '술'에 맞지 않게)
  const tail = open ? '[^\\s,.?!]*' : `(?:${TAILS.join('|')}|이나|든지)?`;
  return { say: norm(s), re: new RegExp(`(^|[\\s,.?!·"'(])${esc}${tail}(?=$|[\\s,.?!·"')])`, 'i'), mean: [...new Set([...(g.only ? [] : [norm(s)]), ...g.mean.map(norm)])] };
})).sort((a, b) => b.say.length - a.say.length);

const FIRST = WORDS.map((w, i) => ({ id: i + 1, group: w.group, say: w.say, mean: w.mean, only: Boolean(w.only) }));
let say = compile(FIRST), at = 0, loading = null;

let ready = null;
function ensure() {
  ready ||= (async () => {
    await query(`create table if not exists clip_words (
      id int primary key, grp text not null default '', say text[] not null, mean text[] not null,
      only_mean boolean not null default false, updated_by text not null default '', updated_at timestamptz not null default now())`);
    const { rows } = await query('select count(*)::int as n from clip_words');
    if (!rows[0].n) {
      await query(`insert into clip_words (id, grp, say, mean, only_mean)
        select (x->>'id')::int, x->>'group', array(select jsonb_array_elements_text(x->'say')), array(select jsonb_array_elements_text(x->'mean')), (x->>'only')::boolean
        from jsonb_array_elements($1::jsonb) as x on conflict (id) do nothing`, [JSON.stringify(FIRST)]);
    }
    // 나중에 보탠 말: 한 번만 더함. 이미 있는 말은 빼고 넣음
    await query('create table if not exists clip_words_more (key text primary key, at timestamptz not null default now())');
    for (const m of MORE) {
      const { rows: first } = await query('insert into clip_words_more (key) values ($1) on conflict do nothing returning key', [m.key]);
      if (!first[0]) continue;
      const { rows: now } = await query('select say from clip_words');
      const have = new Set(now.flatMap((r) => r.say).map((w) => norm(w.replace(/~$/, ''))));
      const add = m.words.map((w) => ({ ...w, only: Boolean(w.only), say: w.say.filter((x) => !have.has(norm(x.replace(/~$/, '')))) })).filter((w) => w.say.length);
      await query(`insert into clip_words (id, grp, say, mean, only_mean)
        select (select coalesce(max(id), 0) from clip_words) + ord::int, x->>'group', array(select jsonb_array_elements_text(x->'say')), array(select jsonb_array_elements_text(x->'mean')), (x->>'only')::boolean
        from jsonb_array_elements($1::jsonb) with ordinality as t(x, ord)`, [JSON.stringify(add)]);
    }
  })().catch((e) => { ready = null; throw e; });
  return ready;
}

export async function listWords() {
  await ensure();
  const { rows } = await query('select * from clip_words order by id');
  return rows.map((r) => ({ id: r.id, group: r.grp, say: r.say, mean: r.mean, only: r.only_mean }));
}

// 검색하기 전에 부름: 1분마다 새 내용을 읽음. 못 읽으면 앞서 읽은 것을 그대로 씀
export async function readyWords(now = false) {
  if (!now && Date.now() - at < 60_000) return;
  loading ||= (async () => {
    try { say = compile(await listWords()); } catch (e) { console.error('일머리 사전 읽기 실패', e?.message); }
    at = Date.now();
  })().finally(() => { loading = null; });
  await loading;
}

// 질문 → { groups: [{ w: 평소 말, alts: [규정의 말…] }], rest: 사전에 없는 나머지 글 }
export function sayGroups(text) {
  let rest = ` ${String(text)} `;
  const groups = [];
  for (const s of say) {
    if (!s.re.test(rest)) continue;
    rest = rest.replace(s.re, '$1 ');
    if (!groups.some((g) => g.alts.join() === s.mean.join())) groups.push({ w: s.say, alts: s.mean });
  }
  return { groups, rest };
}
export const sayInside = (w) => say.filter((s) => s.say.length >= 3 && w.includes(s.say)).flatMap((s) => s.mean);

// ── 관리자가 고치기 ──
const split = (v) => [...new Set(String(v || '').split(/[,\n，]/).map((s) => s.replace(/\s+/g, ' ').trim().slice(0, 30)).filter(Boolean))].slice(0, 30);

export async function saveWord({ id, group, say: s, mean: m, only }, by) {
  await ensure();
  const sayList = split(s), mean = split(m), grp = String(group || '').trim().slice(0, 20) || '기타';
  if (!sayList.length) throw new Error('평소 쓰는 말을 적어 주세요.');
  if (!mean.length) throw new Error('규정에서 찾을 말을 적어 주세요.');
  if (sayList.some((w) => !norm(w.replace(/~$/, '')))) throw new Error('~ 앞에 말을 적어 주세요.');
  // 같은 말이 두 줄에 있으면 어느 쪽을 쓸지 알 수 없으므로 막음
  const key = (w) => norm(w.replace(/~$/, ''));
  const all = await listWords();
  for (const w of all) {
    const same = w.id !== id && sayList.find((x) => w.say.some((y) => key(y) === key(x)));
    if (same) throw new Error(`‘${same}’은(는) ${w.id}번 줄에 이미 있어요. 그 줄을 고쳐 주세요.`);
  }
  const { rows } = id
    ? await query(`update clip_words set grp = $2, say = $3::text[], mean = $4::text[], only_mean = $5, updated_by = $6, updated_at = now() where id = $1 returning id`, [id, grp, sayList, mean, Boolean(only), by])
    : await query(`insert into clip_words (id, grp, say, mean, only_mean, updated_by) select coalesce(max(id), 0) + 1, $1::text, $2::text[], $3::text[], $4::boolean, $5::text from clip_words returning id`, [grp, sayList, mean, Boolean(only), by]);
  if (!rows[0]) throw new Error('이미 지워진 줄이에요. 화면을 새로 열어 주세요.');
  await readyWords(true);
  // 올라온 규정 어디에도 없는 말은 알려 줌
  const { rows: miss } = await query(
    `select w from unnest($1::text[]) as w where not exists (select 1 from articles a
       where position(lower(replace(w, ' ', '')) in lower(regexp_replace(concat_ws('', a.title, a.body), '\s+', '', 'g'))) > 0)`, [mean]);
  return { before: all.find((w) => w.id === id) || null, word: { id: rows[0].id, group: grp, say: sayList, mean, only: Boolean(only) }, miss: miss.map((r) => r.w) };
}

export async function deleteWord(id) {
  await ensure();
  const { rows } = await query('delete from clip_words where id = $1 returning id, say, mean', [id]);
  await readyWords(true);
  return rows[0] || null;
}
