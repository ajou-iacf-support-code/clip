// 용어 사전 만들기 (DB 없이도 쓰는 순수 함수)
// 1) 정의 조문: 1. "연구개발과제"란 …을 말한다  → 단어 + 원문 정의
// 2) 조문 제목: '정부출연기관 연구활동비 사용기준' → 정부출연기관, 연구활동비

const DEF = /^\s*(?:\d+\.|\d+\)|[가-하]\.)?\s*(?:이\s*(?:법|영|규칙|규정|기준|지침|고시|정관)에서\s*)?[“"'‘]([^”"'’]{1,30})[”"'’]\s*(?:이)?란\s*(.+)$/;
const SUB = /^\s*(?:[가-하]\.|\d+\))\s*/;

// 조문 제목에서 빼는 흔한 말 (사전 단어로 의미가 없는 것)
const STOP = new Set(`등의 등에 등을 등은 있는 없는 되는 필요한 인한 의할 외의 전의 중의 장의 시의 법령과 법률과 세부적인 목적 정의 적용 적용범위 범위 시행일 시행 종류 기준 사용기준 사용용도 용도 공통 지급 방법 절차 등 관리 운영 설치 구성 기능 임무 삭제 부칙 경과조치 특례 기간 신청 제출 변경 보고 확인 준용 관계 다른 법률 법령 규정 규칙 지침 위임 위탁 세부 사항 사항 기타 그 밖의 원칙 계상기준 인정기준 산출 산출기준 제한 예외 처리 조치 결과 계획 수립 협의 승인 사전 지정 취소 지정취소 의무 책무 금지 대상 내용 효력 개정 폐지 재검토기한 일반 구분 계산 조정 이관 반납 납입 활용 평가 심의 의결 회의 소집 등록 요건 자격 업무 및 또는 경우 때 시 후 전 관한 대한 따른 위한 의한 제 조 항 호`.split(/\s+/));
const PARTICLE = /(?:에서|에게|의)$/;
// 꾸미는 말·토씨가 붙은 말 (단어가 아님)
const JUNK = /(?:한|된|는|할|적|되|서|에|을|를|과|와|로|으로|하는|하여)$/;
const KEEP_END = new Set(['결과', '평가결과', '감사결과', '사업주', '업무', '기술료', '과세', '사무', '근로', '휴직자']);

const clean = (w) => w.replace(/^[(\[「『<]+|[)\]」』>.,:;]+$/g, '').trim();

export function titleWords(title) {
  return String(title || '')
    .replace(/\([^)]*\)/g, ' ')
    .split(/[\s·ㆍ․･‧,/]+|및|또는/)
    .map(clean)
    .map((w) => (w.length > 2 ? w.replace(PARTICLE, '') : w))
    .filter((w) => KEEP_END.has(w) || !JUNK.test(w) || /(?:결과|성과|효과|사과|교과|기와|평화)$/.test(w))
    .filter((w) => w.length >= 2 && w.length <= 14 && !STOP.has(w) && /[가-힣A-Za-z]/.test(w) && !/^\d/.test(w) && !/^제\d/.test(w));
}

// 본문 줄들에서 정의 찾기 (다음 각 목 … 이면 이어지는 가.나. 줄을 붙임)
export function findDefs(lines) {
  const out = [];
  for (let i = 0; i < lines.length; i++) {
    const m = lines[i].match(DEF);
    if (!m || !/말한다|뜻한다|본다|한다|같다/.test(lines[i] + (lines[i + 1] || ''))) continue;
    let text = m[2].trim();
    const extra = [];
    for (let j = i + 1; j < lines.length && extra.length < 6 && SUB.test(lines[j]) && !/^\s*\d+\./.test(lines[j]); j++) extra.push(lines[j].trim());
    if (extra.length && /다음|각\s*[목호]/.test(text)) text += '\n' + extra.join('\n');
    out.push({ term: m[1].trim(), text });
  }
  return out;
}

// laws: [{id, name, short, kind, group('law'|'rule'), articles:[{slug,no,title,body}]}]
// extraStop: 관리자가 따로 뺀 단어 (content/dictstop.js)
export function buildDict(laws, extraStop = []) {
  const xs = new Set(extraStop);
  const map = new Map();
  const get = (term) => {
    if (!map.has(term)) map.set(term, { term, defs: [], arts: [], seen: new Set() });
    return map.get(term);
  };
  const allArts = [];
  for (const l of laws) {
    for (const a of l.articles) {
      const ref = { law: l.id, slug: a.slug, short: l.short || l.name, no: a.no, title: a.title || '', group: l.group, href: `/laws/${l.id}/${a.slug}` };
      allArts.push(ref);
      for (const d of findDefs(String(a.body || '').split('\n'))) {
        const e = get(d.term);
        const k = `${ref.short}|${ref.no}|${d.text}`;
        if (e.seen.has(k)) continue;
        e.seen.add(k);
        e.defs.push({ ...ref, text: d.text });
      }
    }
  }
  // 조문 제목 단어: 2개 이상 조문 제목에 나오는 말
  const cnt = new Map();
  for (const r of allArts) for (const w of new Set(titleWords(r.title))) cnt.set(w, (cnt.get(w) || 0) + 1);
  // 너무 흔한 말(60개 넘는 조문 제목에 나오는 말)은 사전으로 쓸모가 없어 뺍니다
  for (const [w, n] of cnt) if (!xs.has(w) && ((n >= 2 && n <= 60) || map.has(w))) get(w);
  // 단어마다 제목에 그 단어가 들어간 조문
  for (const e of map.values()) {
    e.arts = allArts.filter((r) => r.title.includes(e.term));
    // 뜻을 직접 풀어 쓴 정의를 앞에, '법 제2조에 따른 ○○을 말한다' 같은 옮김 정의는 뒤에
    const refOnly = (d) => /^(?:법|영|규칙|「[^」]+」(?:\([^)]*\))?)\s*제\d+조/.test(d.text) && d.text.length < 80 ? 1 : 0;
    e.defs.sort((a, b) => refOnly(a) - refOnly(b) || (a.group === 'law' ? 0 : 1) - (b.group === 'law' ? 0 : 1));
    delete e.seen;
  }
  return [...map.values()]
    .filter((e) => !xs.has(e.term) && (e.defs.length || (e.arts.length >= 2 && e.arts.length <= 60)))
    .map((e) => ({ ...e, type: e.defs.length ? 'def' : 'title' }))
    .sort((a, b) => a.term.localeCompare(b.term, 'ko'));
}
