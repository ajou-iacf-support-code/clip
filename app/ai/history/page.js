import { redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import { ChatIcon } from '@/components/Icons';
import AskedItem from '@/components/AskedItem';
import { currentUser } from '@/auth';
import { listTurns } from '@/lib/aihist';
import ClearAsked from '@/components/ClearAsked';

export const metadata = { title: '지난 질문' };
export const dynamic = 'force-dynamic';

// 한국 시간 기준 날짜 이름: 오늘 / 어제 / 12월 21일
const kst = (ms) => new Date(ms + 9 * 3600 * 1000);
function dayLabel(ms, now) {
  const d = kst(ms), n = kst(now);
  const key = (x) => x.toISOString().slice(0, 10);
  const y = new Date(n.getTime() - 86400000);
  if (key(d) === key(n)) return '오늘';
  if (key(d) === key(y)) return '어제';
  return `${d.getUTCFullYear() !== n.getUTCFullYear() ? `${d.getUTCFullYear()}년 ` : ''}${d.getUTCMonth() + 1}월 ${d.getUTCDate()}일`;
}

export default async function AskedPage() {
  const user = await currentUser();
  if (!user) redirect('/login?next=/ai/history');
  let turns = [], err = '';
  try { turns = await listTurns(user.email); } catch (e) { err = String(e?.message || e).slice(0, 200); }
  const now = Date.now();
  const groups = [];
  for (const t of turns) {
    const label = dayLabel(t.at, now);
    if (groups.at(-1)?.label !== label) groups.push({ label, items: [] });
    groups.at(-1).items.push(t);
  }
  return (
    <>
      <TopBar on="asked" />
      <section className="c-wrap asked">
        <h2 className="c-h2"><span className="ic pink"><ChatIcon /></span>지난 질문</h2>
        <p className="lead">ask A.I.에 물어본 내용이에요. 내 계정에만 저장되고, 최근 100개까지 남습니다.</p>
        {err && <p className="c-none">지난 질문을 불러오지 못했어요. ({err})</p>}
        {!err && !turns.length && <p className="c-none">아직 AI에게 물어본 내용이 없어요. 통합검색이나 ask A.I.에서 질문해 보세요.</p>}
        {groups.map((g) => (
          <div key={g.label} className="ask-day">
            <h4>{g.label}</h4>
            {g.items.map((t) => <AskedItem key={t.id} t={t} />)}
          </div>
        ))}
        {turns.length > 0 && (
          <ClearAsked />
        )}
      </section>
    </>
  );
}
