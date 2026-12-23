// 같은 조문이 '지금 것'과 '앞으로 바뀔 것'으로 두 번 실린 법령 구분하기
// 국가법령정보센터 파일은 바뀔 조문을 바로 뒤에 한 번 더 싣고 끝에 [시행일: 2027. 1. 1.]을 붙입니다. (주소는 '16'과 '16b')
const dayOf = (s) => {
  const m = String(s || '').match(/\[시행일\s*:\s*(\d{4})\.\s*(\d{1,2})\.\s*(\d{1,2})/);
  return m ? { n: Number(m[1]) * 10000 + Number(m[2]) * 100 + Number(m[3]), t: `${m[1]}. ${m[2]}. ${m[3]}.` } : null;
};
const today = () => Number(new Date(Date.now() + 9 * 3600_000).toISOString().slice(0, 10).replace(/-/g, ''));

// eff: 이 조문의 [시행일…] 글, eff2: 뒤에 한 번 더 실린 조문의 [시행일…] 글
export function effectLabel(eff, eff2) {
  const a = dayOf(eff), b = dayOf(eff2), now = today();
  if (a && a.n > now) return `${a.t} 시행 예정`;
  if (b && b.n <= now) return `${b.t} 전 조문`;
  return '';
}

// DB에서 함께 읽어 올 칸 (조문 표를 a로 부를 때)
export const EFFECT = `substring(a.body from '\\[시행일[^]]*\\]') as eff,
  (select substring(b.body from '\\[시행일[^]]*\\]') from articles b where b.law_id = a.law_id and b.slug = a.slug || 'b') as eff2`;
export const withLabel = (no, r) => { const l = r.slug === 'addenda' ? '' : effectLabel(r.eff, r.eff2); return l ? `${no} (${l})` : no; };
