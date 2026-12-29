// 표의 금액에 단위 붙이기. 표는 '(단위 : 원)'을 머리에 한 번만 적고 칸에는 '25,000'처럼 숫자만 두므로,
// A.I.에 보내거나 답의 숫자를 견줄 때는 칸마다 단위를 붙인 글을 씀. (화면에는 원문 그대로 보여 줌)
const UNITS = [[/^백만/, '백만원'], [/^천/, '천원'], [/^만/, '만원'], [/^원/, '원'], [/^(미|US|USD|\$|달러)/i, '달러'], [/^%/, '%']];
const pickUnit = (s) => UNITS.find(([re]) => re.test(s))?.[1] || '';
export const unitIn = (s) => { const m = String(s ?? '').match(/단위\s*[:：]\s*([^\s)）,·]+(?:\s*(?:원|달러화?))?)/); return m ? pickUnit(m[1]) : ''; };
// 열 이름에 적힌 단위: '금액(천원)', '비중(%)'
export const unitOfHead = (s) => unitIn(s) || pickUnit(String(s ?? '').match(/[(（]\s*(백만\s*원|천\s*원|만\s*원|원|달러|USD|US\$|\$|%)\s*[)）]\s*$/)?.[1] || '');
// 단위가 없는 숫자에만 붙임. 쉼표가 있는 숫자(25,000)와, 칸이나 '이름:' 뒤에 숫자만 있는 것(일비: 40)
export function putUnit(s, u) {
  if (!u) return s;
  return String(s).replace(/(?<![\d.,$])(\d{1,3}(?:,\d{3})+)(?!\d|,\d|\.\d|\s*(?:[천백만억]*\s*원|달러|%|[명건회일시년월]))/g, u === '%' ? '$1' : `$1${u}`)
    .replace(/(^|[:：]\s*)(\d+(?:\.\d+)?)(?=\s*(?:$|\)|이내|이하))/g, `$1$2${u}`);
}
// 칸 하나 (줄은 ↵로 나뉨). 칸 안에 '(단위 : 천원)'이 있으면 그 아래 줄부터, ※나 가·나·다 줄이 나오기 전까지
export function cellUnits(c, table) {
  let own = '';
  return c.split('↵').map((p) => {
    const u = unitIn(p);
    if (u) { own = u; return p; }
    if (/^\s*(※|[가-하]\s*\.|\d{1,2}\.\s|\[)/.test(p)) own = '';
    return putUnit(p, own || table);
  }).join('↵');
}
