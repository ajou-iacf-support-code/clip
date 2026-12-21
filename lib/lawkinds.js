// 규정 구분·종류 (화면과 서버가 같이 씁니다)
export const SCHOOL_KINDS = ['정관', '교내규정', '교내규칙', '교내기준'];
export const LAW_KINDS = ['법', '시행령', '시행규칙', '지침', '고시', '기타법령'];
export const CATEGORIES = [
  { key: '학교', kinds: SCHOOL_KINDS },
  { key: '법령', kinds: LAW_KINDS }
];
export const MAX_LAW_SIZE = 30 * 1024 * 1024; // 규정 파일 30MB까지
export const LAW_EXTS = ['hwpx', 'pdf'];

// 예전에 쓰던 종류 이름 → 지금 이름
const LEGACY = { 법률: '법', 대통령령: '시행령', 총리령: '시행규칙', 부령: '시행규칙', 규칙: '시행규칙', 훈령: '지침', 예규: '지침', 규정: '기타법령' };
export const normKind = (k) => LEGACY[k] || k || '기타법령';
export const categoryOf = (kind) => (SCHOOL_KINDS.includes(normKind(kind)) ? '학교' : '법령');
export const kindOrder = (kind) => [...SCHOOL_KINDS, ...LAW_KINDS].indexOf(normKind(kind));
