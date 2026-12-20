import TopBar from '@/components/TopBar';
import DictView from '@/components/DictView';
import { terms, seedHot, initialOf } from '@/content/terms';
import { buildRefs } from '@/lib/refs';
import { topTerms } from '@/lib/searchlog';

export const metadata = { title: 'open DICT. 용어 사전' };
export const dynamic = 'force-dynamic';

export default async function DictPage({ searchParams }) {
  const { q = '' } = await searchParams;
  const { byKey } = await buildRefs(terms.flatMap((t) => t.refs));
  const list = terms.map((t) => ({
    term: t.term,
    ini: initialOf(t.term),
    refs: t.refs.map((k) => byKey[k]).filter(Boolean).map((r) => ({ kind: r.kind, title: r.title, sub: r.sub, href: r.href }))
  }));
  const logged = await topTerms(9);
  const hot = logged.length >= 3 ? logged : seedHot.map((term) => ({ term, n: 0 }));

  return (
    <>
      <TopBar on="dict" q={String(q)} />
      <section className="c-wrap dict">
        <h2 className="c-h1">용어 사전</h2>
        <p className="lead">초성이나 자주 찾는 단어를 누르면, 관련된 법령·규정이 아래에 카드로 나옵니다.</p>
        <DictView terms={list} hot={hot} initialQ={String(q).trim()} />
      </section>
    </>
  );
}
