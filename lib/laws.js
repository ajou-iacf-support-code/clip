// 법령 원문 읽기 (DB의 laws, articles 테이블)
import { cache } from 'react';
import { query } from '@/lib/db';
import { EFFECT, effectLabel, withLabel } from '@/lib/effect';
import { normKind, categoryOf } from '@/lib/lawkinds';

const toArt = (r) => ({
  slug: r.slug,
  no: r.no,
  title: r.title || '',
  chapter: r.chapter,
  note: r.note || (r.slug === 'addenda' ? '' : effectLabel(r.eff, r.eff2)) || null,
  text: r.body.split('\n'),   // DB에는 줄바꿈으로 이어진 본문이 들어 있습니다
});

const toLaw = (r, articles) => ({
  id: r.id,
  name: r.name,
  short: r.short,
  kind: normKind(r.kind),
  category: r.category || categoryOf(r.kind),
  enforced: r.enforced,
  number: r.number,
  revision: r.revision || '',
  dept: r.dept,
  file: r.file ? { n: r.file.n, s: r.file.s } : null, // 보관 경로는 화면에 내보내지 않습니다
  site: r.src?.url ? r.src.url : r.src?.sid ? `https://rules.ajou.ac.kr/IRS/rule/detail/${Number(r.src.sid)}?crntYn=Y` : '', // 규정 사이트에서 가져온 규정
  articles,
});

// 법령 목록 (조문 본문은 빼고 개수만)
export async function getLaws() {
  const { rows } = await query(
    `select l.*, (select count(*)::int from articles a where a.law_id = l.id and a.slug !~ '^(annex|form)-') as article_count
     from laws l order by l.id`
  );
  return rows.map((r) => ({ ...toLaw(r, []), articleCount: r.article_count }));
}

// 법령 하나와 그 조문 전체
// (제목 만들기와 본문이 같은 법령을 두 번 읽지 않도록 한 요청 안에서는 한 번만 읽습니다)
export const getLaw = cache(async (id) => {
  const [{ rows }, arts] = await Promise.all([
    query('select * from laws where id = $1', [id]),
    query(`select slug, no, title, chapter, body, note, ${EFFECT} from articles a where law_id = $1 order by sort_order`, [id])
  ]);
  if (!rows[0]) return undefined;
  return toLaw(rows[0], arts.rows.map(toArt));
});

// 빌드 때 미리 만들 법령 주소 목록
export async function getLawIds() {
  const { rows } = await query('select id from laws order by id');
  return rows.map((r) => r.id);
}

// 빌드 때 미리 만들 조문 주소 목록 ({ id, art })
export async function getArticleParams() {
  const { rows } = await query('select law_id, slug from articles order by law_id, sort_order');
  return rows.map((r) => ({ id: r.law_id, art: r.slug }));
}

// 예: "정보공개법 제9조"
export const artLabel = (law, slug) => {
  const a = law?.articles.find((x) => x.slug === slug);
  return a ? `${law.short} ${a.no}` : '';
};

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// 검색: 띄어쓰기와 대소문자를 무시하고 모든 검색어가 들어 있는 조문을 찾습니다
export async function searchLaws(q, limit = 80) {
  const terms = q.trim().split(/\s+/).filter(Boolean);
  if (!terms.length) return [];

  const params = terms.map((t) => `%${norm(t).replace(/[\\%_]/g, '\\$&')}%`);
  const conds = params.map(
    (_, i) => `lower(regexp_replace(concat_ws('', l.name, l.short, a.no, a.title, a.body), '\\s+', '', 'g')) like $${i + 1}`
  );

  const { rows } = await query(
    `select l.id as law, l.name, l.short, a.slug, a.no, a.title, a.body
     from articles a join laws l on l.id = a.law_id
     where ${conds.join(' and ')}
     limit 500`,
    params
  );

  const hits = rows.map((r) => {
    const body = r.body;
    const score = terms.reduce((n, t) =>
      n + (norm(r.title).includes(norm(t)) ? 10 : 0) + (norm(r.name + r.short).includes(norm(t)) ? 3 : 0), 0);
    const i = body.indexOf(terms[0]);
    const s = Math.max(0, i - 40);
    const snippet = i < 0
      ? body.slice(0, 110) + (body.length > 110 ? '…' : '')
      : (s > 0 ? '…' : '') + body.slice(s, i + 80) + (i + 80 < body.length ? '…' : '');
    return { law: r.law, short: r.short, slug: r.slug, no: r.no, title: r.title ?? '', body, snippet, score };
  });

  return hits.sort((x, y) => y.score - x.score).slice(0, limit);
}

// 조문 여러 개를 한 번에: ['travel/16', 'info/9'] → { 'travel/16': { law, short, kind, slug, no, title } }
export async function getRefs(keys) {
  const list = [...new Set(keys)].filter((k) => k && !k.startsWith('tip:'));
  if (!list.length) return {};
  const { rows } = await query(
    `select l.id as law, l.short, l.kind, a.slug, a.no, a.title, ${EFFECT}
     from articles a join laws l on l.id = a.law_id
     where l.id || '/' || a.slug = any($1)`,
    [list]
  );
  return Object.fromEntries(rows.map((r) => [`${r.law}/${r.slug}`, { law: r.law, short: r.short, kind: r.kind, slug: r.slug, no: withLabel(r.no, r), title: r.title ?? '' }]));
}
