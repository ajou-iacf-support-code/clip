// 검색 기록 모으기: CLIP과 포켓북에서 '무엇을 찾아 어느 조문을 열었는지'를 날짜별 횟수로만 남깁니다.
// 누가 찾았는지(이름·계정·IP)는 저장하지 않습니다. 순위에는 아직 쓰지 않습니다. (서버에서만 씀)
import { query } from '@/lib/db';
import { scrub, collect, findSure, touch } from '@/lib/asklink';
import { partsOf } from '@/lib/navimatch';
import { logSearch } from '@/lib/searchlog';

let ready = null;
function ensure() {
  ready ||= query(`create table if not exists pick_log (
    day date not null, src text not null, term text not null, art text not null, n int not null default 1,
    primary key (day, src, term, art))`).catch((e) => { ready = null; throw e; });
  return ready;
}
const day = () => new Date(Date.now() + 9 * 3600e3).toISOString().slice(0, 10);
export const termOf = (q) => scrub(q).replace(/[?？!~"'“”‘’<>]/g, ' ').replace(/\s+/g, ' ').trim().toLowerCase().slice(0, 40);

// 포켓북의 규정 코드 → CLIP의 규정 이름
const POCKET = {
  law: '국가연구개발혁신법', dec: '국가연구개발혁신법 시행령', std: '국가연구개발사업 연구개발비 사용 기준', eqg: '국가연구개발 시설ㆍ장비의 관리 등에 관한 표준지침',
  aj1: '산학협력단 교외연구비 관리기준', aj2: '산학협력단 학생연구자 지원규정', aj3: '연구시설 장비비 통합관리 기준', ajbud: '산학협력단 예산 및 회계규정', ajbuy: '산학협력단 구매관재규칙',
  ajeq: '연구장비심의위원회 규칙', ajsec: '연구보안 관리기준', ajdel: '산학협력단 위임전결규칙', ajstip: '이공계 연구생활장려금 지원 사업 운영규정',
  acc: '산학협력단 회계처리 규칙', sh: '산업교육진흥 및 산학연협력촉진에 관한 법률', trv: '공무원 여비 규정'
};
const flat = (s) => String(s || '').replace(/[\s·ㆍ・･「」,()]/g, '').replace(/^아주대학교/, '');
let names = null, namesAt = 0;
async function lawIds() {
  if (!names || Date.now() - namesAt > 10 * 60_000) {
    names = new Map((await query('select id, name from laws')).rows.map((r) => [flat(r.name), r.id])); namesAt = Date.now();
  }
  return names;
}
// '제4조제14항, 제7조제1항', '제12·19조', '별표1 1-3 회의비' → 조문 주소
export function slugsOf(ref) {
  const out = new Set(), s = String(ref || '').slice(0, 200);
  for (const m of s.matchAll(/제\s*(\d+(?:\s*[·ㆍ,]\s*\d+)*)\s*조(?:\s*의\s*(\d+))?/g)) { const n = m[1].split(/\s*[·ㆍ,]\s*/); n.forEach((x, i) => out.add(i === n.length - 1 && m[2] ? `${x}-${m[2]}` : x)); }
  for (const m of s.matchAll(/별표\s*(\d+)(?:\s*의\s*(\d+))?/g)) out.add(`annex-${m[1]}${m[2] ? `-${m[2]}` : ''}`);
  return [...out].slice(0, 6);
}

async function addPicks(src, term, arts) {
  await ensure();
  // 하루에 쌓이는 줄 수를 막아 둠 (장난으로 많이 보내도 DB가 차지 않게)
  await query(`insert into pick_log (day, src, term, art)
    select $1::date, $2, $3, a.law_id || '/' || a.slug from articles a
    where a.law_id || '/' || a.slug = any($4::text[]) and (select count(*) from pick_log where day = $1::date) < 5000
    on conflict (day, src, term, art) do update set n = least(pick_log.n + 1, 1000)`, [day(), src, term, arts.slice(0, 12)]);
}

// 받은 기록 한 건: q 검색함 | miss 못 찾음 | open 열어 봄
export async function record(src, b) {
  const term = termOf(b?.q);
  if (term.length < 2 || !/[가-힣a-z]/.test(term)) return;
  if (b.t === 'open') {
    let arts = typeof b.art === 'string' ? [b.art.slice(0, 60)] : [];
    if (src === 'pocket') {
      const ids = await lawIds();
      arts = (Array.isArray(b.refs) ? b.refs : []).slice(0, 8).flatMap((r) => { const id = Array.isArray(r) && Object.hasOwn(POCKET, r[0]) && ids.get(flat(POCKET[r[0]])); return id ? slugsOf(r[1]).map((s) => `${id}/${s}`) : []; });
    }
    if (arts.length) await addPicks(src, term, [...new Set(arts)]);
  } else if (src === 'pocket' && (b.t === 'q' || b.t === 'miss')) {
    await logSearch(term, 'pocket');
    if (b.t === 'miss') await collect(term, 'pocket'); // 관리자의 '못 찾은 질문'으로
  }
}

// 포켓북의 질문 → 관리자가 직접 확정한 조문. 포켓북에 공개된 규정만 내보냄 (비공개 규정은 빼고, 저장된 질문 글도 내보내지 않음)
const HIDE = ['ajstip'];
export async function pocketArts(q) {
  const text = scrub(q);
  if (text.length < 4) return [];
  const l = await findSure(text), out = [];
  if (l) {
    const ids = await lawIds(), code = new Map(Object.keys(POCKET).filter((k) => !HIDE.includes(k)).map((k) => [ids.get(flat(POCKET[k])), k]));
    for (const p of await partsOf(l.arts, '', 701)) {
      const [law, slug] = p.key.split('#')[0].split('/');
      if (law && code.has(law)) out.push({ s: code.get(law), slug, at: p.at || '', sub: p.sub, t: p.t.length > 700 ? `${p.t.slice(0, 700)}…` : p.t });
    }
  }
  // 보여 줄 것이 없으면 관리자의 '못 찾은 질문'으로 모음
  if (out.length) await touch(l.key); else await collect(text, 'pocket');
  return out.slice(0, 4);
}

// 두 사이트에서 많이 찾은 검색어. 서로 다른 날에 여러 번 나온 말, 규정에 있는 낱말로만 된 말만 (이름 같은 것이 나가지 않게)
let hot = null, hotAt = 0;
export async function hotTerms() {
  if (hot && Date.now() - hotAt < 10 * 60_000) return hot;
  await logSearch('');
  const { rows } = await query(`
    select t.term, t.n from (
      select lower(regexp_replace(trim(term), '\\s+', ' ', 'g')) as term, count(*)::int as n, count(distinct (created_at at time zone 'Asia/Seoul')::date) as d
      from search_log where created_at > now() - interval '30 days' and length(term) between 2 and 14 group by 1
    ) t where t.n >= 5 and t.d >= 3 and t.term !~ '[0-9]{4}' order by t.n desc limit 40`);
  const out = [];
  for (const r of rows) {
    if (out.length >= 20) break;
    const { rows: [k] } = await query(`select bool_and(exists (select 1 from articles a where position(w in lower(concat_ws(' ', a.title, a.body))) > 0)) as ok
      from unnest(string_to_array($1, ' ')) as w`, [r.term]);
    if (k?.ok) out.push(r.term);
  }
  hot = out; hotAt = Date.now();
  return out;
}

// 오래된 기록 지우기 (일주일에 한 번)
export async function cleanLogs() {
  await ensure(); await logSearch('');
  await query("delete from pick_log where day < current_date - 180");
  await query("delete from search_log where created_at < now() - interval '180 days'");
}
