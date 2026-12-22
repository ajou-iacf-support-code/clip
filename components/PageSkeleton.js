// 화면을 누르자마자 보이는 자리표시 (내용은 서버에서 이어서 채워짐)
import TopBar from '@/components/TopBar';

export default function PageSkeleton({ on, w, rows = 4, cards = false }) {
  return (
    <>
      <TopBar on={on} w={w} />
      <section className="c-wrap c-skel" style={w ? { maxWidth: w } : undefined} aria-busy="true" aria-label="불러오는 중">
        <div className="sk sk-h" />
        <div className="sk sk-l" />
        {cards
          ? <div className="sk-grid">{Array.from({ length: rows }, (_, i) => <div key={i} className="sk sk-card" />)}</div>
          : Array.from({ length: rows }, (_, i) => <div key={i} className="sk sk-row" />)}
      </section>
    </>
  );
}
