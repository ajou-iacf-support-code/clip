import TopBar from '@/components/TopBar';
import DictView from '@/components/DictView';
import { seedHot } from '@/content/terms';
import { getDictIndex, getDictCards, titleTerms } from '@/lib/dict';
import { hotGroups, relatedOf, isSentence } from '@/lib/dicthot';
import { topTerms } from '@/lib/searchlog';

export const metadata = { title: 'open DICT. 용어 사전' };
// 미리 만들어 두는 페이지 (10분마다, 그리고 규정을 올리거나 지우면 새로 만듦)
// 메뉴에 마우스를 올리면 브라우저가 미리 받아 두므로 바로 열립니다.
export const revalidate = 600;

export default async function DictPage() {
  // 단어 목록만 보냅니다 (카드 내용은 화면에 보이는 것만 따로 가져옴)
  const [base, logged] = await Promise.all([getDictIndex(), topTerms(80)]);
  // 많이 찾은 말 가운데 짧은 단어이고 누르면 카드가 나오는 것만 (문장으로 된 질문은 빼고). 모자라면 예시 단어로 채움
  const word = (w) => w.length <= 12 && w.split(/\s+/).length <= 2 && !isSentence(w, base);
  const picked = logged.filter((h) => word(h.term) && relatedOf(h.term, base).length).slice(0, 9);
  const hot = [...picked, ...seedHot.filter((w) => base.some((t) => t.term === w) && !picked.some((h) => h.term === w)).map((term) => ({ term, n: 0 }))].slice(0, 9);
  const extra = await titleTerms(hot.map((h) => h.term).filter((w) => !base.some((t) => t.term === w))).catch(() => ({ terms: [], cards: {} }));
  const list = [...base, ...extra.terms].sort((a, b) => a.term.localeCompare(b.term, 'ko'));
  // 자주 찾는 단어와 관련 용어의 카드 내용은 페이지에 같이 넣어, 누르면 바로 보이게
  const first = { ...extra.cards, ...await getDictCards(hotGroups(hot, list).flatMap((g) => g.list.map((t) => t.term))) };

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
