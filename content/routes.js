// job NAVI. 길찾기 경로 (예시)
// keywords: 출발지에 적은 말에 이 단어가 있으면 이 경로가 선택됩니다.
// items: 확인할 일(x)과, 체크하면 깜빡일 근거(refs)
// refs: 법령 조문은 '법령id/조문번호', 업무팁은 'tip:팁id'
export const routes = [
  {
    id: 'trip-lodging',
    title: '출장 숙박비 정산',
    keywords: ['숙박', '출장', '여비', '일비', '영수증'],
    checks: [
      { t: '출장 내용이 맞는가', items: [{ x: '여비의 종류와 계산 기준 확인', refs: ['travel/2', 'travel/4'] }, { x: '여행일수가 출장 기간과 맞는지 확인', refs: ['travel/5', 'tip:trip-approve'] }], refs: ['travel/2', 'travel/4', 'travel/5', 'tip:trip-approve'] },
      { t: '숙박비 지급 기준에 맞는가', items: [{ x: '일비·숙박비·식비 지급 기준 확인', refs: ['travel/16', 'tip:trip-over'] }, { x: '장기체재나 근무지 내 출장인지 확인', refs: ['travel/17', 'travel/18'] }], refs: ['travel/16', 'travel/17', 'travel/18', 'tip:trip-over'] },
      { t: '증빙과 정산 절차를 갖췄는가', items: [{ x: '영수증의 상호·금액·결제일 확인', refs: ['tip:trip-receipt'] }, { x: '여비의 결제와 정산 절차 확인', refs: ['travel/8-2'] }], refs: ['travel/8-2', 'tip:trip-receipt'] }
    ],
    arrive: { t: '기준에 맞으면 증빙을 붙여 정산하고, 기준을 넘으면 사유를 남겨 승인을 받습니다', refs: ['tip:trip-form', 'travel/8-2'] }
  },
  {
    id: 'info-request',
    title: '정보공개 청구 대응',
    keywords: ['정보공개', '청구', '비공개', '공개', '민원'],
    checks: [
      { t: '청구가 제대로 접수되었는가', items: [{ x: '청구 방법과 접수 내용 확인', refs: ['info/10'] }, { x: '결정 기한 확인', refs: ['info/11', 'tip:info-deadline'] }], refs: ['info/10', 'info/11', 'tip:info-deadline'] },
      { t: '공개 범위를 어떻게 정할까', items: [{ x: '비공개 대상 정보인지 확인', refs: ['info/9'] }, { x: '부분공개가 가능한지 확인', refs: ['info/14', 'tip:info-partial'] }, { x: '제3자 관련 정보인지 확인', refs: ['info/21', 'tip:info-third'] }], refs: ['info/9', 'info/14', 'info/21', 'tip:info-third', 'tip:info-partial'] },
      { t: '결정을 어떻게 알릴까', items: [{ x: '결정 통지 방법 확인', refs: ['info/13'] }, { x: '이의신청과 비용 부담 안내', refs: ['info/18', 'info/17'] }], refs: ['info/13', 'info/18', 'info/17'] }
    ],
    arrive: { t: '결정 내용을 기한 안에 통지하고, 불복 방법을 함께 안내합니다', refs: ['info/13', 'info/18'] }
  },
  {
    id: 'audit-respond',
    title: '감사 자료 요구 대응',
    keywords: ['감사', '자료', '재심의', '면책'],
    checks: [
      { t: '요구받은 자료를 준비했는가', items: [{ x: '자료 제출 요구의 근거 확인', refs: ['audit/20'] }, { x: '제출 목록과 자료 대조', refs: ['tip:audit-docs'] }], refs: ['audit/20', 'tip:audit-docs'] },
      { t: '감사 결과를 어떻게 처리할까', items: [{ x: '감사결과 통보와 처리 확인', refs: ['audit/23'] }, { x: '적극행정 면책 대상인지 확인', refs: ['audit/23-2'] }], refs: ['audit/23', 'audit/23-2'] }
    ],
    arrive: { t: '결과에 이견이 있으면 재심의를 신청할 수 있는지 검토합니다', refs: ['audit/25'] }
  }
];

// 여러 업무에 두루 쓰이는 말: 이것만 맞으면 경로를 고르지 않습니다 (A.I. 추천으로 넘어감)
const WEAK = ['자료', '청구', '공개', '민원', '영수증'];

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// 출발지 문장에 가장 잘 맞는 경로
export function matchRoute(q) {
  const t = norm(q);
  if (!t) return null;
  let best = null, bestScore = 0;
  for (const r of routes) {
    if (!t.includes(norm(r.title)) && !r.keywords.some((k) => !WEAK.includes(k) && t.includes(norm(k)))) continue;
    const s = r.keywords.reduce((n, k) => n + (t.includes(norm(k)) ? 1 : 0), 0) + (t.includes(norm(r.title)) ? 3 : 0);
    if (s > bestScore) { best = r; bestScore = s; }
  }
  return best;
}
