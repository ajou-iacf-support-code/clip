// 포켓북 답을 답 점검의 기준과 견줌. 새로 물은 답과 저장해 둔 답에 같은 기준을 씀 (서버에서만 씀)
import { BANK, missing } from '@/lib/pocketbank';
import { checkBase } from '@/lib/pocketbase';
import { savedFor, dropSaved } from '@/lib/pocketfind';

// → { s: 'ok' 맞음 | 'diff' 기준과 다름 | 'base' 값은 맞지만 근거 조문이 다름 | 'show' 근거 조문의 글이 포켓북 원문과 다름 | 'said' 견줄 기준 없음, a, why, base }
export async function grade(x, answer, arts) {
  const a = answer.map((y) => y.s).join(' '), no = x.want ? missing(x.want, a) : [];
  const { list: base, miss } = await checkBase(answer, arts, x.base), odd = base.filter((b) => b.p === 'diff');
  const why = [no.length && `답에 없음: ${no.join(', ')}`, miss && `근거로 들어야 할 조문이 없음: ${miss}`, odd.length && `포켓북에 실린 원문과 다름: ${odd.map((b) => `${b.name} ${b.no}${b.gone.length ? ` (포켓북에 없는 숫자 ${b.gone.join(', ')})` : ''}`).join(', ')}`].filter(Boolean).join(' / ');
  return { s: no.length ? 'diff' : miss ? 'base' : odd.length ? 'show' : x.want ? 'ok' : 'said', a, why, raw: '', base };
}
// 저장해 둔 '맞음' 답을 지금 기준으로 다시 견줌 (A.I.를 쓰지 않음). 기준에 맞는 것만 돌려주고, 이제 맞지 않는 답은 지워 이용자에게 보이지 않게 함
export async function savedGrades() {
  const out = {};
  for (const [id, r] of await savedFor(BANK)) {
    const g = await grade(BANK.find((b) => b.id === id), r.answer, r.arts);
    if (g.s === 'ok') out[id] = { ...g, at: new Date(r.at).getTime() };
    else if (g.s !== 'show') await dropSaved(r.key);
  }
  return out;
}
