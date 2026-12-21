// 용어 사전 도우미 (단어 목록은 lib/dict.js 가 올라온 규정에서 자동으로 만듭니다)

// 검색 기록이 아직 없을 때 보여 줄 단어
export const seedHot = ['연구개발비', '학생인건비', '연구활동비', '간접비', '여비', '연구책임자'];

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
