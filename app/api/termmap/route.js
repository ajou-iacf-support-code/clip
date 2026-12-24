// open DICT.에서 사전에 없는 단어를 찾을 때: 저장된 연결이 있으면 바로, 없으면 AI로 연결
import { currentUser } from '@/auth';
import { query } from '@/lib/db';
import { aiEnabled } from '@/lib/aikey';
import { useOne } from '@/lib/aiusage';
import { can } from '@/lib/usersdb';
import { aiErrorText } from '@/lib/aicall';
import { getMaps, makeMap, mapArts, normWord } from '@/lib/termmap';

export const maxDuration = 60;

export async function POST(req) {
  const body = await req.json().catch(() => ({}));
  const word = String(body.word || '').trim().slice(0, 30);
  if (!word) return Response.json({ error: '단어를 적어 주세요.' }, { status: 400 });

  const user = await currentUser().catch(() => null);
  let m = (await getMaps([word]))[normWord(word)];
  if (!m) {
    if (!user) return Response.json({ error: 'login' }, { status: 401 });
    if (!aiEnabled()) return Response.json({ error: 'ready' }, { status: 503 });
    const left = await useOne(user.email);
    if (left < 0) return Response.json({ error: '오늘 AI 사용 횟수를 모두 썼어요. 내일 다시 써 주세요.' }, { status: 429 });
    try { m = await makeMap(word); } catch (e) {
      console.error('단어 연결 실패', e?.message);
      return Response.json({ error: aiErrorText(e) }, { status: 502 });
    }
  }
  const arts = await mapArts(m.terms);
  return Response.json({ ...m, word, arts: arts.list, total: arts.total, admin: Boolean(user && (await can(user.email, 'ai'))) });
}

// 관리자: 연결 결과 지우기 (다시 찾으면 새로 연결)
export async function DELETE(req) {
  const user = await currentUser().catch(() => null);
  if (!user || !(await can(user.email, 'ai'))) return Response.json({ error: '지울 권한이 없어요.' }, { status: 403 });
  const { word } = await req.json().catch(() => ({}));
  await query('delete from term_map where word = $1', [normWord(word)]).catch(() => {});
  return Response.json({ ok: true });
}
