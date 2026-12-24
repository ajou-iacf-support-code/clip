// job NAVI. A.I. 추천 경로: 올라온 규정의 조문만 근거로 점검 순서를 짭니다.
// 한 번 짠 경로는 저장해 두고, 같은 상황을 다시 찾으면 AI를 부르지 않고 바로 보여 줍니다.
import { query } from '@/lib/db';
import { aiJSON } from '@/lib/aicall';
import { askArticles } from '@/lib/navimatch';
import { intentOf, fits } from '@/lib/ask';
import { expandWithMap } from '@/lib/termmap';
import { findTips } from '@/content/tips';
import { splitBody, usable, snippet } from '@/lib/clause';
import { keywords } from '@/lib/aisearch';

let ready = null;
function ensure() {
  if (!ready) {
    ready = query(`create table if not exists navi_routes (
      key text primary key, data jsonb not null, created_at timestamptz not null default now())`)
      .catch((e) => { ready = null; throw e; });
  }
  return ready;
}

// alt: 같은 상황의 두 번째 추천(다른 관점)
const keyOf = (q, alt) => `v4${alt ? 'b' : ''}:` + String(q || '').replace(/[\s?？!.,]+/g, '').toLowerCase().slice(0, 80);
const cut = (s, n) => String(s ?? '').replace(/\s+/g, ' ').trim().slice(0, n);

// 저장된 경로 (30일이 지나면 새로 짭니다)
export async function savedRoute(q, alt = false) {
  const k = keyOf(q, alt);
  if (k.endsWith(':')) return null;
  await ensure();
  const { rows } = await query(`select data from navi_routes where key = $1 and created_at > now() - interval '30 days'`, [k]);
  return rows[0]?.data || null;
}

export async function dropRoute(q, alt = false) {
  await ensure();
  await query('delete from navi_routes where key = $1', [keyOf(q, alt)]);
}

// 규정을 올리거나 지우면 예전 근거로 짠 경로를 모두 비웁니다
export async function clearRoutes() {
  try { await ensure(); await query('delete from navi_routes'); } catch (e) { console.error('경로 비우기 실패', e?.message); }
}

const SYSTEM = `당신은 대학 산학협력단 직원에게 업무 처리 순서를 안내하는 도우미입니다.
사용자의 상황을 보고, <근거>에 있는 조문과 업무팁만 바탕으로 점검 순서를 짜세요.
규칙:
- <근거>에 없는 기준·금액·기한·절차를 지어내지 마세요.
- 점검은 실제로 처리하는 순서대로 2~4단계. 단계마다 확인할 일 2~3개.
- 근거는 조문의 항·호까지 번호가 나뉘어 있습니다. 확인할 일에 꼭 맞는 항·호의 번호를 고르세요.
- 확인할 일마다 직접 관련된 근거 번호를 refs에 넣으세요 (1~3개). 상황과 관련 없는 근거는 쓰지 마세요.
- 제목과 확인할 일은 짧고 쉬운 한국어로 (각 40자 이내). 근거 번호는 refs에만 넣고 문장에는 쓰지 마세요.
- arrive는 점검을 마친 뒤 할 일(해결방안) 한 문장.
- 상황에 맞는 근거가 없거나 업무 상황이 아니면 {"ok": false}만 답하세요.
JSON으로만 답하세요:
{"ok": true, "title": "상황 요약", "checks": [{"t": "점검 제목", "items": [{"x": "확인할 일", "refs": [1, 2]}]}], "arrive": {"t": "해결방안", "refs": [3]}}`;

// AI가 준 답을 화면에서 쓰는 모양으로 (없는 근거 번호는 버림)
export function shapeRoute(out, keys, q) {
  if (!out || out.ok === false || !Array.isArray(out.checks)) return null;
  const refs = (r) => [...new Set((Array.isArray(r) ? r : []).map((n) => keys[Number(n) - 1]).filter(Boolean))].slice(0, 4);
  const checks = out.checks.slice(0, 4).map((c) => {
    const items = (Array.isArray(c?.items) ? c.items : []).slice(0, 4)
      .map((i) => ({ x: cut(i?.x, 80), refs: refs(i?.refs) })).filter((i) => i.x);
    return { t: cut(c?.t, 60), items, refs: [...new Set(items.flatMap((i) => i.refs))] };
  }).filter((c) => c.t && c.items.length);
  if (!checks.length || !checks.some((c) => c.refs.length) || !cut(out.arrive?.t, 160)) return null;
  return { title: cut(out.title, 60) || cut(q, 60), checks, arrive: { t: cut(out.arrive.t, 160), refs: refs(out.arrive.refs) } };
}

// 새로 짜서 저장. 맞는 근거가 없으면 null
// skip·avoid: 사용자가 버린 경로의 조문과 점검 제목 (이때는 그 사람만의 경로라 저장하지 않음)
export async function makeRoute(q, keep, alt = false, { skip = [], avoid = [] } = {}) {
  const mine = skip.length > 0 || avoid.length > 0, drop = new Set(skip);
  await ensure();
  const mapped = await expandWithMap(q, { create: true, wait: 5000, keep }).catch(() => ({ extra: [], notes: [] }));
  const arts = (await askArticles(q, [q, ...mapped.extra].join(' '), 20 + skip.length)).filter((a) => a.slug !== 'addenda' && !drop.has(`${a.law}/${a.slug}`)).slice(0, 14);
  if (!arts.length) return null;
  const tips = findTips(q, 4).filter((t) => !drop.has(`tip:${t.id}`));
  // 조문을 항·호로 나눠 번호를 붙입니다
  const words = keywords(q), keys = [], notes = {};
  // 별표는 줄이 많으므로 묻는 말이 든 줄부터 고름
  const intent = intentOf(q);
  const flat = (s) => s.replace(/\s+/g, '').toLowerCase();
  const pick = (parts, slug) => (/^(annex|form)-/.test(slug)
    ? parts.map((p) => ({ ...p, n: words.filter((w) => flat(p.t).includes(w)).length })).filter((p) => p.n).sort((x, y) => y.n - x.n || x.i - y.i).slice(0, 9).sort((x, y) => x.i - y.i)
    : parts.length <= 9 ? parts // 항이 많은 조문은 묻는 말이 들었거나 답의 모양(비율·금액 등)이 맞는 항부터
      : parts.map((p) => ({ ...p, n: words.filter((w) => flat(p.t).includes(w)).length + fits(intent, p.t) * 2 })).sort((x, y) => y.n - x.n || x.i - y.i).slice(0, 9).sort((x, y) => x.i - y.i));
  const num = (k) => keys.push(k);
  const src = [
    ...arts.map((a) => {
      const base = `${a.law}/${a.slug}`;
      const parts = pick(splitBody(a.full).map((p, i) => ({ ...p, i })).filter((p) => usable(p.t)), a.slug);
      const lines = parts.map((p) => {
        const k = `${base}#${p.i}`;
        notes[k] = { at: p.at, t: snippet(p.t, words, 170) };
        return `[${num(k)}] ${p.at ? `${p.at}: ` : ''}${p.t.slice(0, 400)}`;
      });
      return `■ ${a.name} ${a.no}${a.title ? `(${a.title})` : ''} — ${a.kind}\n${lines.length ? lines.join('\n') : `[${num(base)}] ${a.body.slice(0, 600)}`}`;
    }),
    ...tips.map((t) => `[${num(`tip:${t.id}`)}] 업무팁: ${t.title}\n${t.body}`)
  ].join('\n\n');
  const before = alt && !mine ? await savedRoute(q).catch(() => null) : null;
  const differ = before ? `\n이미 추천한 경로: ${before.checks.map((c) => c.t).join(' → ')}\n이와 다른 관점(다른 시작점이나 다른 근거)으로 새로 짜세요.`
    : avoid.length ? `\n사용자가 잘못됐다고 버린 경로:\n${avoid.map((t) => `- ${t}`).join('\n')}\n버린 경로와 방향이 다른 새 경로를 짜세요. 상황을 다르게 해석해 보세요. 맞는 근거가 없으면 {"ok": false}로 답하세요.` : '';
  const note = mapped.notes.map((m) => `'${m.word}'은(는) 규정에서 ${m.terms.join(', ')}에 해당할 수 있음`).join('; ');
  const out = await aiJSON(SYSTEM, `<근거>\n${src}\n</근거>\n${note ? `\n참고(용어 연결): ${note}\n` : ''}\n상황: ${q}${differ}`);
  const route = shapeRoute(out, keys, q);
  if (!route) return null;
  route.notes = Object.fromEntries(routeKeys(route).filter((k) => notes[k]).map((k) => [k, notes[k]]));
  if (mine) return route;
  await query(`insert into navi_routes (key, data) values ($1, $2::jsonb)
    on conflict (key) do update set data = excluded.data, created_at = now()`, [keyOf(q, alt), JSON.stringify(route)]);
  return route;
}

// 화면에서 받은 목록 다듬기
export const cleanSkip = (a) => (Array.isArray(a) ? a : []).filter((k) => typeof k === 'string' && k.length < 80).slice(0, 80);
export const cleanAvoid = (a) => (Array.isArray(a) ? a : []).filter((k) => typeof k === 'string').map((k) => cut(k, 250)).filter(Boolean).slice(-8);

export const routeKeys = (r) => [...r.checks.flatMap((c) => c.refs), ...r.arrive.refs];
