'use server';
// '찾던 답인가요?'와 못 찾은 질문 다시 찾기
import { currentUser } from '@/auth';
import { vote, learn, collect, findLink } from '@/lib/asklink';

const keysOf = (a) => (Array.isArray(a) ? a : []).filter((k) => typeof k === 'string' && k.length < 90).slice(0, 40);

export async function voteAction({ q, key, yes, why, shown } = {}) {
  const me = await currentUser().catch(() => null);
  if (!me) return { error: '로그인한 사람만 누를 수 있어요.' };
  try {
    const l = await vote({ q: String(q || '').slice(0, 500), key: String(key || '').slice(0, 520), yes: Boolean(yes), why: String(why || '') }, me.email);
    // 엉뚱한 조문이라고 하면, 보여 준 조문을 빼고 다시 찾음
    if (!yes && l && l.status !== 'ok' && (why === 'wrong' || why === 'unsure')) return { ok: true, ...(await learn(l.key, { skip: why === 'wrong' ? keysOf(shown) : [] })) };
    return { ok: true };
  } catch (e) { console.error('예/아니오 저장 실패', e?.message); return { error: '저장하지 못했어요. 잠시 뒤 다시 해 주세요.' }; }
}

// 결과가 없던 질문을 그 자리에서 다시 찾기 (로그인한 사람)
export async function learnAction(q) {
  const me = await currentUser().catch(() => null);
  if (!me) return { state: 'wait' };
  try {
    const text = String(q || '').slice(0, 300);
    if ((await findLink(text)).link) return { state: 'found' };
    const l = await collect(text);
    return l && l.status === 'wait' ? await learn(l.key) : { state: l?.status || 'wait' };
  } catch (e) { console.error('다시 찾기 실패', e?.message); return { state: 'wait' }; }
}
