// 질문처럼 보이는 검색어인지 (짧은 단어 하나면 AI 요약을 자동으로 만들지 않습니다)
// 서버(검색 화면)와 화면 부품이 함께 씁니다
export function looksLikeQuestion(q) {
  const s = String(q || '').trim();
  if (s.length < 6) return false;
  if (/[?？]$/.test(s)) return true;
  if (/(요|까|나|니|지|야|어|죠|가|는지|돼|되나|할까|인가)$/.test(s)) return true;
  return s.split(/\s+/).length >= 3;
}
