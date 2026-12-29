// 답이 근거로 든 조문 살펴보기 (관리자 화면 '답 점검'). 맞는 규정·조문인지, 포켓북에 실린 원문과 같은지 견줌
import { openLaws, POCKET } from '@/lib/pocketlaws';

const RULES = process.env.POCKET_RULES_URL || `${(process.env.POCKET_ORIGIN || 'https://ajou-iacf-support-code.github.io').replace(/\/$/, '')}/pocketbook/data/rules_text.json`;
let chunks = null, at = 0;
async function pocketText() {
  if (chunks && Date.now() - at < 600_000) return chunks;
  try {
    const r = await fetch(RULES, { cache: 'no-store', signal: AbortSignal.timeout(6000) });
    if (!r.ok) throw new Error(`포켓북 원문 ${r.status}`);
    chunks = (await r.json()).chunks; at = Date.now();
  } catch (e) { console.warn('포켓북 원문을 읽지 못함', e?.message); }
  return chunks;
}

export const noOf = (slug) => { const an = /^annex-/.test(slug); if (/^form-/.test(slug)) return `별지 서식 ${slug.slice(5).replace('-', '의')}`; const [x, y] = String(slug).replace(/^annex-/, '').split('-'); return an ? `별표 ${x}${y ? `의${y}` : ''}` : `제${x}조${y ? `의${y}` : ''}`; };
// 개정 표시와 띄어쓰기·문장 부호는 두 곳이 달라도 봐줌
const foot = (s) => String(s || '').replace(/법제처\s*-\s*\d+\s*\/\s*\d+\s*-\s*국가법령정보센터/g, ' '); // 쪽 아래 글이 섞인 것
const bare = (s) => foot(s).replace(/<[^<>]*(개정|신설|삭제)[^<>]*>|\((개정|신설)[^()]*\)|\[(본조신설|전문개정|제목개정)[^\]]*\]/g, '').replace(/[^가-힣a-z0-9%]/gi, '').toLowerCase();
const nums = (s) => foot(s).replace(/<[^<>]*(개정|신설|삭제)[^<>]*>/g, '').replace(/,(?=\d)/g, '').match(/\d{2,}/g) || [];
// 클립의 글이 포켓북에 실린 그 조문에도 있는지. → { p: 'same' | 'diff' | 'none', gone: 포켓북에 없는 숫자 }
export function sameText(list, code, slug, t) {
  const no = noOf(slug).replace(/\s/g, ''), own = list.filter((c) => { const a = c.a.replace(/^별표\s+/, '별표'); return c.s === code && a.startsWith(no) && !/^(의?\d)/.test(a.slice(no.length)); });
  if (!own.length) return { p: 'none', gone: [] };
  const all = own.map((c) => c.x).join('\n'), a = bare(own.map((c) => `${c.a} ${c.x}`).join(' ')), b = bare(String(t).replace(/…$/, '')), have = new Set(nums(all));
  const gone = [...new Set(nums(String(t).replace(/\d*…$/, '')).filter((n) => !have.has(n)))];
  const g = new Set(); for (let i = 0; i < a.length - 2; i++) g.add(a.slice(i, i + 3));
  let k = 0; for (let i = 0; i < b.length - 2; i++) if (g.has(b.slice(i, i + 3))) k++;
  let rate = b.length > 5 ? k / (b.length - 2) / (/^annex-/.test(slug) ? 0.75 : 0.95) : 1;
  if (rate < 1 && /^annex-/.test(slug)) {
    // 표는 풀어 적는 방식이 다르므로, 열 이름과 단위 줄을 뗀 칸 내용이 포켓북에도 있는지 봄
    const bits = String(t).replace(/…$/, '').split(/\s+[/›·]\s+/).filter((x) => !/^단위/.test(x)).flatMap((x) => x.replace(/^\([^)]*\)\s*/, '').replace(/^[^:：]{1,40}[:：]\s*/, '').split(/[:：]\s/)).map(bare).filter((x) => x.length > 1 && !/^\d+$/.test(x));
    const len = (l) => l.reduce((n, x) => n + x.length, 0);
    rate = len(bits) > 5 ? len(bits.filter((x) => a.includes(x))) / len(bits) / 0.8 : 1;
  }
  return { p: !gone.length && rate >= 1 ? 'same' : 'diff', gone };
}

// want: 맞는 근거. 'ajtrv/annex-1|ajtrv/4' 가운데 하나라도 있으면 맞음. 'sim/'처럼 끝나면 그 규정의 아무 조문
// → { list: [{ name, no, sub, t, href, ok, p, gone }], miss: 맞는 근거가 하나도 없으면 그 이름 }
export async function checkBase(answer, arts, want) {
  const on = new Set(answer.flatMap((x) => x.r)), ids = new Map([...(await openLaws())].map(([id, k]) => [k, id])), text = await pocketText();
  const keys = want ? want.split('|') : [], hit = (a) => keys.some((k) => (k.endsWith('/') ? `${a.s}/`.startsWith(k) : k === `${a.s}/${a.slug}`));
  const list = arts.filter((a) => on.has(a.n)).map((a) => (a.s === 'case'
    ? { name: '정부연구비 Q&A 사례집', no: `Q${a.slug}`, sub: a.sub, t: '', href: '', ok: false, p: '', gone: [] }
    : { name: POCKET[a.s], no: `${noOf(a.slug)}${a.at ? ` ${a.at}` : ''}`, sub: a.sub || '', t: String(a.t).slice(0, 300), href: ids.has(a.s) ? `/laws/${ids.get(a.s)}/${a.slug}` : '', ok: hit(a), ...(text ? sameText(text, a.s, a.slug, a.t) : { p: '', gone: [] }) }));
  return { list, miss: keys.length && !list.some((x) => x.ok) ? keys.map((k) => { const [s, x] = k.split('/'); return `${POCKET[s]}${x ? ` ${noOf(x)}` : ''}`; }).join(' 또는 ') : '' };
}
