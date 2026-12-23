// 사전에 없는 말(예: GPU)을 올라온 규정의 용어(예: 연구시설ㆍ장비)로 연결합니다.
// AI가 사전에 있는 용어 중에서만 고르고, 한 번 연결한 결과는 저장해 두고 다시 씁니다.
import { query } from '@/lib/db';
import { aiJSON } from '@/lib/aicall';
import { baseWords } from '@/lib/aisearch';
import { sayGroups, readyWords } from '@/lib/saywords';

let ready = null;
function ensure() {
  if (!ready) {
    ready = query(`create table if not exists term_map (
      word text primary key, def text not null default '', terms text[] not null default '{}',
      why text not null default '', created_at timestamptz not null default now())`)
      .catch((e) => { ready = null; throw e; });
  }
  return ready;
}

export const normWord = (w) => String(w || '').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 30);

const SYSTEM = `당신은 대학 산학협력단의 연구비·연구행정 규정 사전을 돕습니다.
사용자가 준 단어가 아래 '규정 용어 목록'의 어떤 용어로 다뤄지는지 판단하세요.
규칙:
- terms에는 반드시 목록에 있는 용어를 글자 그대로만 넣으세요. 목록에 없는 말은 넣지 마세요. 최대 4개.
- 관련 용어가 없으면 terms를 빈 배열로 두세요.
- def: 그 단어의 일반적인 뜻을 한국어 한 문장(40자 안팎)으로.
- why: 규정에서 어떻게 보는지 한두 문장. 규정 내용을 지어내지 말고, 어떤 경우에 어느 용어로 보는지만 쓰세요.
JSON으로만 답하세요: {"def": "...", "terms": ["..."], "why": "..."}`;

async function dictTerms() {
  const { rows } = await query('select term from dict_terms');
  return rows.map((r) => r.term);
}

// 단어 하나를 AI로 연결해 저장
export async function makeMap(word) {
  await ensure();
  const w = normWord(word);
  const all = await dictTerms();
  const set = new Set(all);
  const out = await aiJSON(SYSTEM, `단어: ${word}\n\n규정 용어 목록:\n${all.join(' | ')}`);
  const terms = [...new Set((Array.isArray(out.terms) ? out.terms : []).map(String).filter((t) => set.has(t)))].slice(0, 4);
  const def = String(out.def || '').slice(0, 200);
  const why = String(out.why || '').slice(0, 400);
  await query(
    `insert into term_map (word, def, terms, why) values ($1, $2, $3, $4)
     on conflict (word) do update set def = excluded.def, terms = excluded.terms, why = excluded.why, created_at = now()`,
    [w, def, terms, why]);
  return { word: w, def, terms, why };
}

export async function getMaps(words) {
  await ensure();
  const ws = [...new Set(words.map(normWord).filter(Boolean))];
  if (!ws.length) return {};
  const { rows } = await query('select word, def, terms, why from term_map where word = any($1)', [ws]);
  return Object.fromEntries(rows.map((r) => [r.word, { word: r.word, def: r.def, terms: r.terms || [], why: r.why }]));
}

// 연결된 용어들의 관련 조문 (사전에 저장된 것에서 모음)
export async function mapArts(terms, limit = 8) {
  if (!terms.length) return { list: [], total: 0 };
  const { rows } = await query('select term, data from dict_terms where term = any($1)', [terms]);
  const seen = new Set(), out = [];
  for (const t of terms) {
    const r = rows.find((x) => x.term === t);
    for (const a of [...(r?.data?.defs || []), ...(r?.data?.arts || [])]) {
      if (seen.has(a.href)) continue;
      seen.add(a.href); out.push({ short: a.short, no: a.no, title: a.title, href: a.href, group: a.group });
    }
  }
  return { list: out.slice(0, limit), total: out.length };
}

// 질문 속 단어 중 규정 어디에도 안 나오는 말을 찾아 연결된 용어로 바꿔 줌
// create: 저장된 연결이 없으면 AI로 하나 만들기 (질문 하나에 최대 1개)
// wait: 이 시간(ms)까지만 기다리고, 늦으면 이번엔 연결 없이 진행 (연결은 뒤에서 마저 해 저장 → 다음부터 바로 씀)
export async function expandWithMap(text, { create = false, wait = 0, keep } = {}) {
  await readyWords();
  const toks = baseWords(sayGroups(text).rest).filter((w) => w.length >= 2).slice(0, 8);
  if (!toks.length) return { extra: [], notes: [] };
  const { rows } = await query(
    `select t from unnest($1::text[]) as t
     where not exists (select 1 from articles a where position(t in lower(a.title)) > 0 or position(t in lower(a.body)) > 0)`,
    [toks]);
  const unknown = rows.map((r) => r.t).slice(0, 3);
  if (!unknown.length) return { extra: [], notes: [] };
  const maps = await getMaps(unknown);
  if (create) {
    const miss = unknown.find((w) => !maps[normWord(w)]);
    if (miss) {
      const job = makeMap(miss).catch((e) => { console.error('단어 연결 실패', e?.message); return null; });
      keep?.(job);
      const m = await (wait ? Promise.race([job, new Promise((r) => setTimeout(r, wait, null))]) : job);
      if (m) maps[normWord(miss)] = m;
    }
  }
  // 화면에는 사용자가 쓴 그대로(예: GPU) 보여 줌
  const shown = (w) => String(text).match(new RegExp(w.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'), 'i'))?.[0] || w;
  const notes = unknown.map((w) => maps[normWord(w)] && { ...maps[normWord(w)], word: shown(w) }).filter((m) => m?.terms?.length);
  return { extra: [...new Set(notes.flatMap((m) => m.terms))], notes };
}
