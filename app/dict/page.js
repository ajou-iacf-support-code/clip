import TopBar from '@/components/TopBar';
import DictView from '@/components/DictView';
import { seedHot, initialOf } from '@/content/terms';
import { getDict } from '@/lib/dict';
import { topTerms } from '@/lib/searchlog';

export const metadata = { title: 'open DICT. 용어 사전' };
export const dynamic = 'force-dynamic';

export default async function DictPage({ searchParams }) {
  const { q = '' } = await searchParams;
  const dict = await getDict();
  const pick = (r) => ({ short: r.short, no: r.no, title: r.title, href: r.href, group: r.group });
  const list = dict.map((t) => ({
    term: t.term,
    ini: initialOf(t.term),
    type: t.type,
    defs: t.defs.map((d) => ({ ...pick(d), text: d.text.length > 600 ? d.text.slice(0, 600) + '…' : d.text })),
    arts: t.arts.slice(0, 40).map(pick)
  }));
  const logged = await topTerms(9);
  const hot = logged.length >= 3 ? logged : seedHot.filter((w) => dict.some((t) => t.term === w)).map((term) => ({ term, n: 0 }));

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
