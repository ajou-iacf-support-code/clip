// 팁 화면에 쓰는 도움 함수
import { getRefs } from '@/lib/laws';

// 팁들의 관련 조문 이름·주소를 한 번에: { 'travel/16': { label: '여비규정 제16조', href } }
export async function refInfo(tips) {
  const keys = [...new Set(tips.flatMap((t) => t.refs))];
  if (!keys.length) return {};
  try {
    const arts = await getRefs(keys);
    return Object.fromEntries(Object.entries(arts).map(([k, r]) => [k, { label: `${r.short} ${r.no}`, href: `/laws/${r.law}/${r.slug}` }]));
  } catch {
    return {};
  }
}

// 서버는 UTC라서 날짜는 한국 시간으로 표시
const fmt = new Intl.DateTimeFormat('ko-KR', { timeZone: 'Asia/Seoul', year: 'numeric', month: '2-digit', day: '2-digit' });
export function ymd(ms) {
  return fmt.format(new Date(ms)).replace(/\s/g, '').replace(/\.$/, '');
}
