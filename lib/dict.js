// 용어 사전: 올라온 법령·규정(DB)에서 자동으로 만듭니다.
// 규정을 올리거나 지우면 laws 표가 바뀌므로, 그때 다시 만듭니다.
import { query } from '@/lib/db';
import { categoryOf } from '@/lib/lawkinds';
import { buildDict } from '@/lib/dictbuild';
import { DICT_STOP } from '@/content/dictstop';

const g = globalThis;
g.__clipDict ??= { sig: '', data: null, at: 0 };

async function signature() {
  const { rows } = await query(
    `select count(*)::int as n, coalesce(max(updated_at)::text, '') as t,
            (select count(*)::int from articles) as a from laws`
  );
  return `${rows[0].n}|${rows[0].t}|${rows[0].a}|${DICT_STOP.length}`;
}

export async function getDict() {
  const c = g.__clipDict;
  // 1분 안에는 다시 확인하지 않음
  if (c.data && Date.now() - c.at < 60_000) return c.data;
  const sig = await signature();
  if (c.data && sig === c.sig) { c.at = Date.now(); return c.data; }

  const [{ rows: laws }, { rows: arts }] = await Promise.all([
    query('select * from laws'),
    query('select law_id, slug, no, title, body from articles order by law_id, sort_order')
  ]);
  const byLaw = new Map(laws.map((l) => [l.id, {
    id: l.id, name: l.name, short: l.short || l.name,
    group: (l.category || categoryOf(l.kind)) === '학교' ? 'rule' : 'law', articles: []
  }]));
  for (const a of arts) byLaw.get(a.law_id)?.articles.push(a);
  const data = buildDict([...byLaw.values()], DICT_STOP);
  g.__clipDict = { sig, data, at: Date.now() };
  return data;
}

// 규정을 올리거나 지운 직후 바로 다시 만들도록 비웁니다
export function clearDict() { g.__clipDict = { sig: '', data: null, at: 0 }; }
