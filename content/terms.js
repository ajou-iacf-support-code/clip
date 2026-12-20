// open DICT. 용어 사전 (예시)
// refs: '법령id/조문번호'
export const terms = [
  { term: '숙박비', refs: ['travel/16'] },
  { term: '식비', refs: ['travel/16'] },
  { term: '일비', refs: ['travel/16', 'travel/17'] },
  { term: '여비', refs: ['travel/2', 'travel/4'] },
  { term: '여행일수', refs: ['travel/5'] },
  { term: '철도운임', refs: ['travel/10'] },
  { term: '항공운임', refs: ['travel/12'] },
  { term: '자동차운임', refs: ['travel/13'] },
  { term: '정산', refs: ['travel/8-2'] },
  { term: '비공개', refs: ['info/9'] },
  { term: '부분공개', refs: ['info/14'] },
  { term: '정보공개 청구', refs: ['info/10'] },
  { term: '반복 청구', refs: ['info/11-2'] },
  { term: '이의신청', refs: ['info/18'] },
  { term: '비용 부담', refs: ['info/17'] },
  { term: '제3자', refs: ['info/21'] },
  { term: '자료 제출', refs: ['audit/20'] },
  { term: '감사결과', refs: ['audit/23'] },
  { term: '적극행정', refs: ['audit/23-2'] },
  { term: '재심의', refs: ['audit/25'] }
];

// 검색 기록이 아직 없을 때 보여 줄 단어
export const seedHot = ['숙박비', '비공개', '정산', '이의신청', '일비', '재심의'];

const CHO = ['ㄱ','ㄲ','ㄴ','ㄷ','ㄸ','ㄹ','ㅁ','ㅂ','ㅃ','ㅅ','ㅆ','ㅇ','ㅈ','ㅉ','ㅊ','ㅋ','ㅌ','ㅍ','ㅎ'];
const BASE = { 'ㄲ': 'ㄱ', 'ㄸ': 'ㄷ', 'ㅃ': 'ㅂ', 'ㅆ': 'ㅅ', 'ㅉ': 'ㅈ' };

// 첫 글자의 초성 (쌍자음은 기본 자음으로), 영어는 EN, 숫자는 NUM
export function initialOf(word) {
  const c = String(word).trim().charAt(0);
  if (/[a-z]/i.test(c)) return 'EN';
  if (/[0-9]/.test(c)) return 'NUM';
  const code = c.charCodeAt(0) - 0xac00;
  if (code < 0 || code > 11171) return 'ETC';
  const ch = CHO[Math.floor(code / 588)];
  return BASE[ch] || ch;
}
