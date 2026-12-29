// 포켓북의 규정 코드 ↔ CLIP의 규정. 여기 적힌 규정만 포켓북과 주고받습니다. (서버에서만 씀)
import { query } from '@/lib/db';

export const POCKET = {
  law: '국가연구개발혁신법', dec: '국가연구개발혁신법 시행령', std: '국가연구개발사업 연구개발비 사용 기준', eqg: '국가연구개발 시설ㆍ장비의 관리 등에 관한 표준지침',
  aj1: '산학협력단 교외연구비 관리기준', aj2: '산학협력단 학생연구자 지원규정', aj3: '연구시설 장비비 통합관리 기준', ajbud: '산학협력단 예산 및 회계규정', ajbuy: '산학협력단 구매관재규칙',
  ajeq: '연구장비심의위원회 규칙', ajsec: '연구보안 관리기준', ajdel: '산학협력단 위임전결규칙', ajstip: '이공계 연구생활장려금 지원 사업 운영규정', ajtrv: '여비지급규칙',
  acc: '산학협력단 회계처리 규칙', sh: '산업교육진흥 및 산학연협력촉진에 관한 법률', trv: '공무원 여비 규정'
};
// 학교가 정한 규정 (회계처리 규칙은 교육부 규칙이라 빠짐)
export const isSchool = (code) => /^aj/.test(code || '');
// 비공개 규정: 포켓북에 조문도, 그 조문으로 만든 답도 내보내지 않음
const HIDE = ['ajstip'];

export const flat = (s) => String(s || '').replace(/[\s·ㆍ・･「」,()]/g, '').replace(/^아주대학교/, '');
let names = null, namesAt = 0;
export async function lawIds() {
  if (!names || Date.now() - namesAt > 10 * 60_000) {
    names = new Map((await query('select id, name from laws')).rows.map((r) => [flat(r.name), r.id])); namesAt = Date.now();
  }
  return names;
}
// 포켓북에 내보내도 되는 규정: CLIP의 규정 id → 포켓북 코드
export async function openLaws() {
  const ids = await lawIds();
  return new Map(Object.keys(POCKET).filter((k) => !HIDE.includes(k)).map((k) => [ids.get(flat(POCKET[k])), k]).filter(([id]) => id));
}
// '제4조제14항, 제7조제1항', '제12·19조', '별표1 1-3 회의비' → 조문 주소
export function slugsOf(ref) {
  const out = new Set(), s = String(ref || '').slice(0, 200);
  for (const m of s.matchAll(/제\s*(\d+(?:\s*[·ㆍ,]\s*\d+)*)\s*조(?:\s*의\s*(\d+))?/g)) { const n = m[1].split(/\s*[·ㆍ,]\s*/); n.forEach((x, i) => out.add(i === n.length - 1 && m[2] ? `${x}-${m[2]}` : x)); }
  for (const m of s.matchAll(/별표\s*(\d+)(?:\s*의\s*(\d+))?/g)) out.add(`annex-${m[1]}${m[2] ? `-${m[2]}` : ''}`);
  return [...out].slice(0, 6);
}
