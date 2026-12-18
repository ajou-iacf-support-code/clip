import Link from 'next/link';
import { LAWS } from '@/lib/laws';

export default function LawCards() {
  return (
    <div className="laws">
      {LAWS.map((l) => (
        <Link key={l.id} href={`/laws/${l.id}`} className="lawcard">
          <span className="k">{l.kind}</span>
          <span className="n">{l.name}</span>
          <span className="m">시행 {l.enforced} · 조문 {l.articles.length}개</span>
        </Link>
      ))}
    </div>
  );
}
