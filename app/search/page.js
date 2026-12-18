import Link from 'next/link';
import TopBar from '@/components/TopBar';
import Highlight from '@/components/Highlight';
import { searchLaws } from '@/lib/laws';

export const metadata = { title: '검색' };

export default async function SearchPage({ searchParams }) {
  const { q = '' } = await searchParams;
  const query = String(q).trim();
  const terms = query.split(/\s+/).filter(Boolean);
  const hits = query ? searchLaws(query) : [];
  return (
    <>
      <TopBar on="search" />
      <section className="wrap" style={{ maxWidth: 900 }}>
        <h2>검색</h2>
        <form className="sbar" action="/search">
          <input name="q" defaultValue={query} aria-label="검색어" placeholder="법령명, 조문 제목, 본문 내용으로 찾습니다" />
          <button>찾기</button>
        </form>
        {!query && <div className="empty">찾고 싶은 말을 입력하세요. 예: 비공개, 숙박비, 재심의</div>}
        {query && !hits.length && <div className="empty">&quot;{query}&quot;에 맞는 조문이 없습니다. 다른 말로 찾아보세요.</div>}
        {hits.length > 0 && <p className="lead">조문 {hits.length}건</p>}
        {hits.map((h) => (
          <Link key={h.law + h.slug} href={`/laws/${h.law}/${h.slug}?q=${encodeURIComponent(query)}`} className="hit">
            <div className="t"><span className="law">{h.short}</span><Highlight text={`${h.no}(${h.title})`} terms={terms} /></div>
            <p><Highlight text={h.snippet} terms={terms} /></p>
          </Link>
        ))}
      </section>
    </>
  );
}
