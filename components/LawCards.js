import Link from 'next/link';

export default function LawCards({ laws }) {
  return (
    <div className="laws">
      {laws.map((l) => (
        <Link key={l.id} href={`/laws/${l.id}`} className="lawcard">
          <span className="k">{l.kind}</span>
          <span className="n">{l.name}</span>
          <span className="m">시행 {l.enforced} · 조문 {l.articleCount}개</span>
        </Link>
      ))}
    </div>
  );
}
