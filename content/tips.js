// 업무팁 (예시) — 구글 드라이브 연결 전까지 쓰는 임시 데이터입니다.
// keywords: 이 단어가 검색어에 들어 있으면 통합 검색 오른쪽에 나옵니다.
// kind: '팁' 또는 '자료'
export const tips = [
  { id: 'trip-approve', kind: '팁', title: '출장 결재 확인 포인트', body: '출장 신청·결재 내역과 실제 출장 기간이 맞는지 먼저 확인합니다.', keywords: ['출장', '숙박', '여비', '결재'] },
  { id: 'trip-receipt', kind: '팁', title: '영수증 확인 포인트', body: '상호명·금액·결제일이 보이는지, 카드 전표와 금액이 같은지 확인합니다.', keywords: ['영수증', '숙박', '증빙', '정산', '출장'] },
  { id: 'trip-over', kind: '팁', title: '기준액을 넘을 때', body: '초과 사유와 사전 승인 여부를 메모로 남겨 두면 정산이 수월합니다.', keywords: ['숙박', '초과', '기준액', '정산'] },
  { id: 'trip-form', kind: '자료', title: '출장비 정산 서식', body: '드라이브 연결 후 서식 링크가 표시됩니다.', keywords: ['출장', '정산', '서식', '숙박'] },
  { id: 'info-deadline', kind: '팁', title: '결정 기한 관리', body: '청구 접수일을 기록하고 결정 기한을 달력에 표시해 둡니다.', keywords: ['정보공개', '청구', '기한', '민원'] },
  { id: 'info-third', kind: '팁', title: '제3자 정보가 있을 때', body: '참여 기업 등 제3자 정보가 들어 있으면 그 의견을 먼저 듣습니다.', keywords: ['정보공개', '비공개', '제3자', '청구'] },
  { id: 'info-partial', kind: '팁', title: '부분공개 검토', body: '비공개 부분을 가리고 나머지를 공개할 수 있는지 먼저 검토합니다.', keywords: ['정보공개', '비공개', '부분공개'] },
  { id: 'audit-docs', kind: '팁', title: '감사 자료 제출 준비', body: '요구 목록과 제출 자료를 대조표로 만들어 두면 누락을 줄일 수 있습니다.', keywords: ['감사', '자료', '제출'] }
];

const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// 검색어와 관련된 업무팁
export function findTips(q, limit = 6) {
  const terms = String(q).trim().split(/\s+/).filter(Boolean).map(norm);
  if (!terms.length) return [];
  return tips
    .map((t) => {
      const hay = norm(t.title + t.body);
      const score = terms.reduce((n, w) =>
        n + (t.keywords.some((k) => norm(k).includes(w) || w.includes(norm(k))) ? 2 : 0) + (hay.includes(w) ? 1 : 0), 0);
      return { ...t, score };
    })
    .filter((t) => t.score > 0)
    .sort((a, b) => b.score - a.score)
    .slice(0, limit);
}
