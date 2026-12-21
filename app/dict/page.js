import TopBar from '@/components/TopBar';
import DictView from '@/components/DictView';
import { seedHot } from '@/content/terms';
import { getDictIndex } from '@/lib/dict';
import { topTerms } from '@/lib/searchlog';

export const metadata = { title: 'open DICT. 용어 사전' };
export const dynamic = 'force-dynamic';

export default async function DictPage({ searchParams }) {
  const { q = '' } = await searchParams;
  // 단어 목록만 보냅니다 (카드 내용은 화면에 보이는 것만 따로 가져옴)
  const [list, logged] = await Promise.all([getDictIndex(), topTerms(9)]);
  const hot = logged.length >= 3 ? logged : seedHot.filter((w) => list.some((t) => t.term === w)).map((term) => ({ term, n: 0 }));

  return (
    <>
      <TopBar on="dict" q={String(q)} />
      <section className="c-wrap dict">
        <h2 className="c-h1">용어 사전</h2>
        <p className="lead">올라온 법령·규정의 정의 조문과 조문 제목에서 모은 용어입니다. 초성이나 단어를 누르면 뜻과 관련 조문이 카드로 나옵니다.</p>
        <DictView terms={list} hot={hot} initialQ={String(q).trim()} />
      </section>
    </>
  );
}
