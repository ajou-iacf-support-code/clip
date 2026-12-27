// 학사 규정은 학사과정·일반대학원·전문/특수대학원마다 비슷한 조문이 따로 있음. 물은 과정의 규정을 앞으로 보냄
const flat = (s) => String(s || '').replace(/\s+/g, '');
const UNIT = /([가-힣A-Za-z·]*?(?:전문|특수)?대학원)|RN-BSN|간호대학|약학대학|의과대학|계약학과|시간제등록생/;
const ALIAS = [[/로스쿨|법전원|법학대학원/g, '법학전문대학원'], [/MBA|엠비에이/gi, '경영대학원'], [/의대(?!학)/g, '의과대학'], [/약대(?!학)/g, '약학대학'], [/간호대(?!학)/g, '간호대학']];
const GRAD = /대학원|석사|박사|석박/;
const TOPIC = /휴학|복학|자퇴|제적|퇴학|수업|성적|졸업|수강|학점|등록금|입학|편입|전과|학위|수료|이수|출석|결석|휴강|보강|재학|연한/;

export const plainCourse = (q) => ALIAS.reduce((s, [re, to]) => s.replace(re, to), String(q));
export const isStudy = (q) => TOPIC.test(q);

// 규정 이름 → 'base' 학칙·학사과정, 'grad' 일반대학원, 그 밖의 과정은 그 이름, 학사 규정이 아니면 ''
export function courseOf(name) {
  const n = flat(name).replace(/^아주대학교|^본교/, '');
  if (n === '학칙') return 'rule';
  if (/^학사과정/.test(n)) return 'base';
  if (/^일반대학원/.test(n)) return 'grad';
  return /학사|운영규칙|수업|전문박사/.test(n) ? (n.match(UNIT)?.[0] || '') : '';
}
// 물은 과정에 맞는 정도 (곱하는 값). 과정을 적지 않았으면 학사과정과 학칙을 먼저
export function courseWeight(name, q) {
  const c = courseOf(name);
  if (!c) return 1;
  const s = flat(q), unit = s.replace(/일반대학원/g, '|').match(UNIT)?.[0];
  const named = unit && unit !== '대학원' ? unit : '';
  if (named) return c.length > 4 || /-|대학$|학과$|생$/.test(c) ? (named.includes(c) || c.includes(named) ? 1.7 : 0.3) : 0.7;
  if (GRAD.test(s)) return { grad: 1.6, rule: 1.2, base: 0.45 }[c] ?? 0.45;
  return { base: 1.4, rule: 1.25, grad: 0.75 }[c] ?? 0.5;
}
