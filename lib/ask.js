// 문장으로 적은 질문 읽기: 무엇을 묻는지(비율·금액·기간…), 군더더기 말, 오타
const norm = (s) => String(s ?? '').replace(/\s+/g, '').toLowerCase();

// ── 무엇을 묻는지 → 답이 될 만한 글의 모양 ──
const KINDS = [
  // '한도를 넘으면 어떻게 하나': 금액표가 아니라 넘었을 때를 정한 글
  { k: 'over', ask: /(넘으면|넘을\s*때|넘었|넘는\s*경우|넘긴|초과하면|초과되면|초과했|초과한\s*경우|초과\s*시)/, has: /초과|넘는|넘을|넘은|부득이/ },
  { k: 'pct', ask: /%|퍼센트|프로\b|비율|몇\s*할/, has: /\d\s*(%|퍼센트|할)|100분의\s*\d/ },
  { k: 'money', ask: /얼마|금액|단가|액수|몇\s*(원|만\s*원|천\s*원)|값은|한도/, has: /\d\s*(원|만|천원|억)|\d,\d{3}|[일이삼사오육칠팔구십백]천?만\s*원|:\s*\d{2,}(?![.\d])/ },
  { k: 'time', ask: /며칠|몇\s*(일|달|개월|년|시간|주)|언제|기간|기한|얼마나|얼마\s*동안|동안/, has: /\d+\s*(일|개월|년|주|시간)(?!\s*\.)/ },
  { k: 'who', ask: /누구|누가|어디(에|에서|서)|어느\s*(부서|팀)/, has: /(장|총장|단장|처장|부서|위원회|시스템)(은|는|이|가|에게|에|의)/ }
];
const MIN = /최소|적어도|하한|이상/, MAX = /최대|한도|상한|까지|넘으면|넘지|이하|이내/;
const HASMIN = /이상|최소|하한/, HASMAX = /상한|이내|이하|초과|까지|범위|한도|넘지/;

export function intentOf(q) {
  const s = String(q);
  const all = KINDS.filter((x) => x.ask.test(s));
  const over = all[0]?.k === 'over' && !/얼마|몇|안\s*되/.test(s);
  const kinds = over ? all.slice(0, 1) : all.filter((x) => x.k !== 'over');
  const sent = /[?？]\s*$|(나요|까요|가요|인가|은가|는가|하나|되나|있나|해|돼|나|지|죠|요)\s*[?？.]?\s*$/.test(s.trim());
  return { kinds, min: MIN.test(s), max: !/이상/.test(s) && MAX.test(s), sent };
}
// 답의 모양과 맞는 정도 0 ~ 1.4
export function fits(intent, t) {
  if (!intent.kinds.length) return 0;
  const i = intent.kinds.findIndex((x) => x.has.test(t));
  if (i < 0) return 0;
  return (intent.kinds[i].k === 'who' ? 0.4 : 1) + ((intent.min && HASMIN.test(t)) || (intent.max && HASMAX.test(t)) ? 0.4 : 0);
}

// ── 규정에 나올 리 없는 군더더기 말 ── (규정에 없는 낱말일 때만 버림)
const FILLER = /^(몇|얼마|최소|최대|적어도|보통|혹시|그냥|만약|우리|저희|제가|내가|한테|에게|정말|꼭|다시|중간|도중|끝나|다녀|한달|매달|교수님|선생님|사람|누구|어디|무슨|어떤|어떡|이거|그거|그럼|아니|이렇|그렇|%)/;
const PRED = /(어야|아야|여야|해야|줘야|워야|와야|둬야|써야|내야|하나|되나|있나|없나|나요|까요|가요|래요|어요|아요|해요|돼요|예요|이요|죠|니까|려면|는지|은지|을지|으면|하면|되면|지면|는데|하냐|되냐|습니다|니다|줘|돼|다가|고서|어서|아서|해서|지면|주면|쓰면|먹어도|마셔도|해도|어도|아도|여도|안돼|안되|안되나|될까|할까|생기|바뀌|몰아|잡을|넘은|넘는|넘으|받으|걷으|일하|찾나)$/;
const SHORT = /(어|아|여|셔|줄|면|야하|안되|주어|려고|한테)$/;
// 어떤 일에든 쓰는 풀이말 (채워야 한다·모자라다·지켜야 한다). 버려도 뜻이 달라지지 않음
const PLAIN = /^(채우|채워|채울|채운|모자라|모자란|모자랄|맞추|맞춰|지키|지켜|알아보|알아봐|알아야|챙기|챙겨|확인하|확인해|못하|못한|못했)/;
export const isPlain = (w) => PLAIN.test(w);
export const isFiller = (w) => /[%]/.test(w) || FILLER.test(w) || PRED.test(w) || /^\d+$/.test(w) || (w.length <= 4 && SHORT.test(w));
// 규정에도 흔히 나오지만 찾는 대상은 아닌 말 (문장으로 물었을 때만 버림)
const EMPTY = /^(줘야.*|주어.*|주나|주는|줄|받아|받으.*|받는|안에|이내|넘는|넘으.*|넘지|이상|이하|안되.*|다시|누구|누가|내야|동안|퍼센트|프로|최소.*|최대.*|생기.*|중간|중간에|일하.*|먹어|써도|얼마.*|몇.*|며칠.*|언제.*|기간|비율|금액|필요한|하려면|받아야|다른|사람|값|값은|물건|사면)$/;
export const isEmpty = (w) => EMPTY.test(w);

// ── 오타 ── 규정에 자주 나오는 말 가운데 글자 모양이 거의 같은 말
const parts = (c) => { const n = c.charCodeAt(0) - 0xac00; return n < 0 || n > 11171 ? null : [Math.floor(n / 588), Math.floor((n % 588) / 28), n % 28]; };
function near(a, b) {
  if (a.length !== b.length) return 0;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    if (a[i] === b[i]) continue;
    const x = parts(a[i]), y = parts(b[i]);
    if (!x || !y || x.filter((v, j) => v === y[j]).length < 2) return 0;
    if (++diff > (a.length >= 6 ? 2 : 1)) return 0;
  }
  return diff;
}
export function fixTypo(w, vocab) {
  const s = norm(w);
  if (s.length < 4 || !/^[가-힣]+$/.test(s)) return '';
  let best = '', bs = 0;
  for (const [v, n] of vocab) {
    if (v.length !== s.length) continue;
    const d = near(s, v);
    if (d) { const score = n / (d * d * 4); if (score > bs) { bs = score; best = v; } }
  }
  return best;
}
