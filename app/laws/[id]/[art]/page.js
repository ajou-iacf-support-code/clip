import Link from 'next/link';
import { notFound, redirect } from 'next/navigation';
import TopBar from '@/components/TopBar';
import LawView from '@/components/LawView';
import { getLaw } from '@/lib/laws';
import { currentUser } from '@/auth';
import { splitBody } from '@/lib/clause';

// 조문마다 고유 주소: /laws/info/9  (제9조), /laws/info/11-2 (제11조의2)
// 조문이 수천 개라 배포 때 미리 만들지 않고, 열 때마다 DB에서 읽어 보여 줍니다.
export const dynamic = 'force-dynamic';

export async function generateMetadata({ params }) {
  if (!(await currentUser())) return { title: '법령 원문' };
  const { id, art } = await params;
  const l = await getLaw(id);
  const a = l?.articles.find((x) => x.slug === art);
  return {
    title: a ? `${l.short} ${a.no}(${a.title})` : '조문',
    description: a ? a.text.join(' ').slice(0, 150) : undefined
  };
}

export default async function ArticlePage({ params, searchParams }) {
  const { id, art } = await params;
  const { q = '', hit = '', m = '' } = await searchParams;
  // 원문은 로그인한 사람만. 로그인하면 보려던 조문으로 돌아옴
  if (!(await currentUser())) {
    const back = new URLSearchParams(Object.entries({ q, hit, m }).filter(([, v]) => v).map(([k, v]) => [k, String(v)])).toString();
    redirect(`/login?next=${encodeURIComponent(`/laws/${id}/${art}${back ? `?${back}` : ''}`)}`);
  }
  const law = await getLaw(id);
  if (!law || !law.articles.some((a) => a.slug === art)) notFound();
  // 검색에서 정합성 90% 이상으로 찾은 항·호·표의 줄 (?hit=3.7&m=96)
  const units = hit ? splitBody(law.articles.find((a) => a.slug === art).text.join('\n')) : [];
  const hits = String(hit).split('.').slice(0, 8).map((i) => units[Number(i)]?.t).filter(Boolean);
  return (
    <>
      <TopBar on="laws" />
      <section className="wrap">
        <div className="crumb"><Link href="/laws">법령 원문</Link>›<Link href={`/laws/${id}`}>{law.name}</Link></div>
        <LawView law={law} slug={art} q={String(q)} hits={hits} match={Math.min(100, Number(m) || 0)} />
      </section>
    </>
  );
}