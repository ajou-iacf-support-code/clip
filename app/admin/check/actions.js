'use server';
// 포켓북 답 점검 (관리자와, '못 찾은 질문'을 맡은 부관리자)
import { currentUser } from '@/auth';
import { can } from '@/lib/usersdb';
import { pocketFind } from '@/lib/pocketfind';
import { aiErrorText } from '@/lib/aicall';
import { linkById } from '@/lib/asklink';
import { BANK, missing } from '@/lib/pocketbank';
import { checkBase } from '@/lib/pocketbase';

// 질문 하나를 실제 A.I.에 새로 물어봄. 기준에 맞은 답만 저장해, 이용자가 같은 질문을 하면 점검을 통과한 그 답을 보여 줌
// → { s: 'ok' 맞음 | 'diff' 답은 했으나 기준과 다름 | 'base' 값은 맞지만 근거 조문이 다름 | 'show' 근거 조문의 글이 포켓북 원문과 다름 | 'none' 답을 못 함 | 'said' 답함(견줄 기준 없음), a: 답, why, raw, base: 답이 근거로 든 조문 } 또는 { stop: 멈춘 까닭 }
export async function checkOne(id) {
  const u = await currentUser().catch(() => null);
  if (!u || !(await can(u.email, 'asks').catch(() => false))) return { stop: '이 일을 할 권한이 없어요.' };
  try {
    let x = BANK.find((b) => b.id === id);
    if (!x) { const l = /^\d+$/.test(String(id)) ? await linkById(Number(id)) : null; if (!l) return { s: 'none', a: '', why: '지워진 질문', raw: '' }; x = { q: l.q, ty: 'all' }; }
    const r = await pocketFind(x.q, x.ty, [], 1, true);
    if (r.state !== 'ok') return { stop: 'A.I.를 쓸 수 없어 멈췄어요. A.I. 키가 없거나 오늘 점검 횟수(200번)를 다 썼어요.' };
    const a = r.answer.map((y) => y.s).join(' ');
    if (!a) return { s: 'none', a: '', why: `${r.why} (${Math.round(r.ms / 1000)}초)`, raw: r.raw };
    const no = x.want ? missing(x.want, a) : [];
    const { list: base, miss } = await checkBase(r.answer, r.arts, x.base), odd = base.filter((b) => b.p === 'diff');
    const why = [no.length && `답에 없음: ${no.join(', ')}`, miss && `근거로 들어야 할 조문이 없음: ${miss}`, odd.length && `포켓북에 실린 원문과 다름: ${odd.map((b) => `${b.name} ${b.no}${b.gone.length ? ` (포켓북에 없는 숫자 ${b.gone.join(', ')})` : ''}`).join(', ')}`].filter(Boolean).join(' / ');
    if (x.want && !no.length && !miss && !odd.length) await r.keep?.().catch((e) => console.error('점검한 답 저장 실패', e?.message));
    return { s: no.length ? 'diff' : miss ? 'base' : odd.length ? 'show' : x.want ? 'ok' : 'said', a, why, raw: '', base };
  } catch (e) { console.error('답 점검 실패', e?.message); return { stop: aiErrorText(e) }; }
}
