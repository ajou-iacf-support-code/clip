'use server';
// 포켓북 답 점검 (관리자와, '못 찾은 질문'을 맡은 부관리자)
import { currentUser } from '@/auth';
import { can } from '@/lib/usersdb';
import { pocketFind } from '@/lib/pocketfind';
import { aiErrorText } from '@/lib/aicall';
import { linkById, checkLeft } from '@/lib/asklink';
import { BANK } from '@/lib/pocketbank';
import { grade } from '@/lib/pocketgrade';

// 질문 하나를 실제 A.I.에 새로 물어봄. 기준에 맞은 답만 저장해, 이용자가 같은 질문을 하면 점검을 통과한 그 답을 보여 줌
// → { s: 'ok' 맞음 | 'diff' 답은 했으나 기준과 다름 | 'base' 값은 맞지만 근거 조문이 다름 | 'show' 근거 조문의 글이 포켓북 원문과 다름 | 'none' 답을 못 함 | 'said' 답함(견줄 기준 없음) | 'skip' A.I.에 묻지 않는 질문, a: 답, why, raw, base: 답이 근거로 든 조문 } 또는 { stop: 멈춘 까닭 }
export async function checkOne(id) {
  const u = await currentUser().catch(() => null);
  if (!u || !(await can(u.email, 'asks').catch(() => false))) return { stop: '이 일을 할 권한이 없어요.' };
  try {
    let x = BANK.find((b) => b.id === id);
    if (!x) { const l = /^\d+$/.test(String(id)) ? await linkById(Number(id)) : null; if (!l) return { s: 'none', a: '', why: '지워진 질문', raw: '' }; x = { q: l.q, ty: 'all' }; }
    const r = await pocketFind(x.q, x.ty, [], 1, true);
    if (r.short) return { s: 'none', a: '', why: '질문이 너무 짧아 A.I.에 묻지 않음', raw: '' }; // 여기서 멈추면 뒤의 질문을 점검하지 못함
    if (r.state !== 'ok') return { stop: 'A.I.를 쓸 수 없어 멈췄어요. A.I. 키가 없거나 오늘 점검 횟수를 다 썼어요.', left: await checkLeft().catch(() => null) };
    const left = await checkLeft().catch(() => null);
    if (r.who) return { s: 'skip', a: '', why: r.why, raw: '', left };
    const a = r.answer.map((y) => y.s).join(' ');
    if (!a) return { s: 'none', a: '', why: `${r.why} (${Math.round(r.ms / 1000)}초)`, raw: r.raw, left };
    const g = await grade(x, r.answer, r.arts);
    if (g.s === 'ok') await r.keep?.().catch((e) => console.error('점검한 답 저장 실패', e?.message));
    return { ...g, left };
  } catch (e) { console.error('답 점검 실패', e?.message); return { stop: aiErrorText(e) }; }
}
