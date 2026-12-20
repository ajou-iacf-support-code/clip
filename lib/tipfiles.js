// 업무팁 첨부 파일 규칙 (화면과 서버가 같이 씁니다)
export const MAX_SIZE = 10 * 1024 * 1024; // 파일당 10MB
export const MAX_FILES = 5; // 팁 하나에 5개까지

// 올릴 수 있는 파일 종류 (확장자) → 표시 색
const KIND = {
  hwp: 'hwp', hwpx: 'hwp',
  pdf: 'pdf',
  ppt: 'ppt', pptx: 'ppt',
  xls: 'xls', xlsx: 'xls', xlsm: 'xls', csv: 'xls',
  doc: 'doc', docx: 'doc',
  jpg: 'img', jpeg: 'img', png: 'img', gif: 'img', webp: 'img', heic: 'img', bmp: 'img',
  txt: 'etc', zip: 'etc'
};
const LABEL = { hwp: 'HWP', pdf: 'PDF', ppt: 'PPT', xls: 'XLS', doc: 'DOC', img: 'IMG', etc: 'FILE' };

export const ACCEPT = Object.keys(KIND).map((e) => '.' + e).join(',');
export const extOf = (name) => (String(name).match(/\.([a-z0-9]+)$/i)?.[1] || '').toLowerCase();
export const allowedExt = (name) => Boolean(KIND[extOf(name)]);
export const fileKind = (name) => {
  const k = KIND[extOf(name)] || 'etc';
  return { k, label: LABEL[k] };
};

export function fmtSize(n) {
  const s = Number(n) || 0;
  if (s >= 1024 * 1024) return (s / 1024 / 1024).toFixed(1) + 'MB';
  return Math.max(1, Math.round(s / 1024)) + 'KB';
}

// 보관소 안의 경로: tips/<사람별 키>/<숫자>-<무작위>.<확장자>
export const validPath = (key, p) =>
  typeof p === 'string' && p.startsWith(`tips/${key}/`) && !p.includes('..') && /^[\w/.-]+$/.test(p) && allowedExt(p);

// 저장할 때 첨부 목록 정리: 내 경로가 아닌 것, 이상한 것은 버립니다
export function cleanFiles(key, files) {
  const seen = new Set();
  return (Array.isArray(files) ? files : [])
    .filter((f) => f && validPath(key, f.p) && !seen.has(f.p) && seen.add(f.p))
    .slice(0, MAX_FILES)
    .map((f) => ({
      p: f.p,
      n: String(f.n || '파일').replace(/[\u0000-\u001f\\/]/g, '').trim().slice(0, 120) || '파일',
      s: Math.max(0, Math.min(Number(f.s) || 0, MAX_SIZE))
    }));
}
