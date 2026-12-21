import TopBar from '@/components/TopBar';
import DictView from '@/components/DictView';
import { seedHot } from '@/content/terms';
import { getDictIndex, getDictCards } from '@/lib/dict';
import { topTerms } from '@/lib/searchlog';

export const metadata = { title: 'open DICT. 용어 사전' };
// 미리 만들어 두는 페이지 (10분마다, 그리고 규정을 올리거나 지우면 새로 만듦)
// 메뉴에 마우스를 올리면 브라우저가 미리 받아 두므로 바로 열립니다.
export const revalidate = 600;

export default async function DictPage() {
  // 단어 목록만 보냅니다 (카드 내용은 화면에 보이는 것만 따로 가져옴)
  const [list, logged] = await Promise.all([getDictIndex(), topTerms(9)]);
  // 첫 화면(전체)의 앞쪽 카드 24개는 페이지에 같이 넣어 바로 보이게 (나머지는 이어서 가져옴)
  const first = await getDictCards(list.slice(0, 24).map((t) => t.term));
  const hot = logged.length >= 3 ? logged : seedHot.filter((w) => list.some((t) => t.term === w)).map((term) => ({ term, n: 0 }));

  return (
    <>
      <TopBar on="dict" />
      <section className="c-wrap dict">
        <h2 className="c-h1">용어 사전</h2>
        <p className="lead">올라온 법령·규정의 정의 조문과 조문 제목에서 모은 용어입니다. 초성이나 단어를 누르면 뜻과 관련 조문이 카드로 나옵니다.</p>
        <DictView terms={list} hot={hot} firstCards={first} />
      </section>
    </>
  );
}
