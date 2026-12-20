import TopBar from '@/components/TopBar';
import HistoryView from '@/components/HistoryView';
import { HistIcon } from '@/components/Icons';

export const metadata = { title: '찾아본 업무' };

export default function HistoryPage() {
  return (
    <>
      <TopBar on="history" />
      <section className="c-wrap hist">
        <h2 className="c-h2"><span className="ic"><HistIcon /></span>찾아본 업무</h2>
        <p className="lead">최근에 찾아본 질문과 결과를 다시 볼 수 있어요. 별표(☆)를 누르면 즐겨찾기에 모입니다.</p>
        <HistoryView />
        <p className="c-foot">기록은 이 브라우저에만 저장됩니다 (최대 100개). 폰과 PC의 기록은 따로 쌓입니다.</p>
      </section>
    </>
  );
}
