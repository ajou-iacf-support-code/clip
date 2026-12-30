// Gemini 부르기: 한 모델이 붐비거나(503) 한도를 넘으면(429) 바로 다음 모델로 넘어갑니다.
// 순서를 바꾸려면 Vercel 환경 변수 GEMINI_MODEL 에 먼저 쓸 모델을 적습니다 (쉼표로 여러 개 가능).
const MODELS = ['gemini-3.5-flash-lite', 'gemini-3.8-flash', 'gemini-3.6-flash', 'gemini-3.1-flash-lite'];
const rest = new Map();   // 방금 실패한 모델은 잠시 뒤로 미룸 { 모델: 쉬는 시각 }

function order() {
  const mine = String(process.env.GEMINI_MODEL || '').split(',').map((s) => s.trim()).filter(Boolean);
  const list = [...new Set([...mine, ...MODELS])];
  const now = Date.now();
  const tired = (m) => (rest.get(m) || 0) > now;
  return [...list.filter((m) => !tired(m)), ...list.filter(tired)];
}

const badKey = (s, d) => s === 401 || s === 403 || /API_KEY_INVALID|API key not valid/i.test(d);

// method: 'generateContent' 또는 'streamGenerateContent?alt=sse'
// 성공: { res, model } / 실패: { status, detail } (status: 숫자, 'time' 시간 초과, 'net' 연결 실패)
// other: 첫 번째 모델은 뒤로 돌리고 다음 모델부터 (같은 것을 다른 모델에 한 번 더 물을 때)
export async function callGemini(method, payload, { wait = 15000, total = 40000, other = false } = {}) {
  const base = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  const until = Date.now() + total;
  let last = { status: 'net', detail: '' };
  let busy = null;   // 붐빔·한도 초과가 한 번이라도 있었으면 그 이유를 우선 알려 줌
  const [one, ...more] = order();
  for (const model of other ? [...more, one] : [one, ...more]) {
    // 생각은 짧게(low). 그 설정을 모르는 모델(400)이면 빼고 한 번 더
    for (const think of [true, false]) {
      const left = until - Date.now();
      if (left < 1000) return busy || last;
      const ac = new AbortController();
      const timer = setTimeout(() => ac.abort(), Math.min(wait, left));
      let res;
      try {
        res = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:${method}`, {
          method: 'POST',
          headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
          signal: ac.signal,
          body: JSON.stringify({
            ...payload,
            generationConfig: { ...payload.generationConfig, ...(think ? { thinkingConfig: { thinkingLevel: 'low' } } : {}) }
          })
        });
      } catch (e) {
        last = { status: ac.signal.aborted ? 'time' : 'net', detail: String(e?.message || e) };
      } finally { clearTimeout(timer); }
      if (res?.ok && res.body) { rest.delete(model); return { res, model }; }
      if (res) last = { status: res.status, detail: (await res.text().catch(() => '')).replace(/\s+/g, ' ').slice(0, 300) };
      console.warn(`Gemini ${model} 실패(${last.status}) → 다음으로`, last.detail);
      if (badKey(last.status, last.detail)) return last;
      if (last.status === 400 && think) continue;
      break;
    }
    if ([429, 500, 503].includes(last.status)) busy = last;
    rest.set(model, Date.now() + (last.status === 429 || last.status === 404 ? 600_000 : 60_000));
  }
  return busy || last;
}
