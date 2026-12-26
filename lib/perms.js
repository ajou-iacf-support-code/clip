// 부관리자에게 맡길 수 있는 일 (화면과 서버가 같이 씀)
export const PERMS = [
  { key: 'words', name: '일머리 사전', desc: '줄 추가·고치기·삭제', href: '/admin/words' },
  { key: 'laws', name: '규정 올리기', desc: '규정 올리기·바꾸기·삭제', href: '/admin/laws' },
  { key: 'rules', name: '규정 최신화', desc: '규정 사이트에서 바뀐 규정 확인·반영', href: '/admin/rules' },
  { key: 'asks', name: '못 찾은 질문', desc: 'A.I.가 찾은 답 확정·조문 바꾸기', href: '/admin/asks' },
  { key: 'trust', name: '신뢰 자료', desc: '공개 팁의 첨부 자료를 신뢰 자료로 표시·해제', href: '/tips?tab=pub' },
  { key: 'users', name: '사용자 등록', desc: '일반 사용자 등록·삭제 (권한 지정은 못 함)', href: '/admin' },
  { key: 'ai', name: 'A.I. 결과 정리', desc: '저장된 A.I. 경로와 용어 연결 지우기', href: '' }
];
export const permName = (k) => PERMS.find((p) => p.key === k)?.name || k;
