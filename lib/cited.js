// AI 요약(AiAnswer) → 검색 결과(ResultView)로 '근거로 든 조문' 전하기 (같은 화면 안에서만)
const NAME = 'clip:cited';
let last = null;
export function tellCited(q, list) { last = { q, list }; window.dispatchEvent(new Event(NAME)); }
export function onCited(q, fn) {
  const run = () => { if (last?.q === q) fn(last.list); };
  run();
  window.addEventListener(NAME, run);
  return () => window.removeEventListener(NAME, run);
}
