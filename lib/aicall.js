// AI에게 한 번 묻고 JSON 답을 받습니다 (글자 흘려보내기 없이). Gemini 키가 있으면 Gemini, 없으면 Claude.
import { aiProvider } from '@/lib/aikey';

function parseJSON(text) {
  const t = String(text || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const s = t.indexOf('{'), e = t.lastIndexOf('}');
  return JSON.parse(s >= 0 ? t.slice(s, e + 1) : t);
}

// 실패 이유(status: 숫자, 'cut' 답이 잘림, 'time' 시간 초과, 'net' 연결 실패)를 담은 오류
const fail = (status, msg) => Object.assign(new Error(msg), { status });

// 화면에 보일 실패 이유
export function aiErrorText(e) {
  const s = e?.status;
  if (s === 401 || s === 403 || /API_KEY_INVALID|API key not valid/i.test(e?.message || '')) return 'AI 키가 올바르지 않아요. 관리자에게 알려 주세요.';
  if (s === 429) return 'AI 사용량이 많아요(무료 한도 초과일 수 있어요). 잠시 후 다시 해 주세요.';
  if (s === 404) return 'AI 모델 이름이 올바르지 않아요. 관리자에게 알려 주세요.';
  if (s === 500 || s === 503) return 'AI 서버가 붐벼요. 잠시 후 다시 해 주세요.';
  if (s === 'time') return 'AI 답이 너무 늦어요. 잠시 후 다시 해 주세요.';
  if (s === 'cut') return 'AI 답이 중간에 잘렸어요. 다시 시도해 주세요.';
  return 'AI가 연결하지 못했어요. 잠시 후 다시 해 주세요.';
}

async function geminiOnce(system, user, think) {
  const base = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
  // 한도에는 AI가 속으로 생각한 분량도 들어가므로 넉넉히 두고, 생각은 짧게 시킴
  const generationConfig = { maxOutputTokens: 8192, responseMimeType: 'application/json' };
  if (think) generationConfig.thinkingConfig = { thinkingLevel: 'low' };
  let res, j;
  try {
    res = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      signal: AbortSignal.timeout(Number(process.env.AI_TIMEOUT_MS) || 15000),
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig
      })
    });
    if (!res.ok) throw fail(res.status, `Gemini ${res.status} ${(await res.text().catch(() => '')).slice(0, 300)}`);
    j = await res.json();
  } catch (e) {
    if (e.status) throw e;
    throw fail(e.name === 'TimeoutError' ? 'time' : 'net', `Gemini ${e.name}: ${e.message}`);
  }
  const c = j.candidates?.[0];
  const text = (c?.content?.parts || []).filter((x) => x.text && !x.thought).map((x) => x.text).join('');
  try { return parseJSON(text); } catch {
    throw fail('cut', `Gemini 답을 읽지 못함 finish=${c?.finishReason || j.promptFeedback?.blockReason || '-'} 길이=${text.length} 생각=${j.usageMetadata?.thoughtsTokenCount ?? '-'}`);
  }
}

export async function aiJSON(system, user) {
  const p = aiProvider();
  if (!p) throw new Error('AI 키 없음');
  if (p === 'gemini') {
    try { return await geminiOnce(system, user, true); } catch (e) {
      // 잠깐 붐비거나 답이 깨졌으면 한 번만 더. 400이면 '생각' 설정을 모르는 모델일 수 있어 빼고 다시
      const badKey = /API_KEY_INVALID|API key not valid/i.test(e.message);
      if (badKey || ![400, 500, 503, 'cut', 'net'].includes(e.status)) throw e;
      console.error('AI 다시 시도', e.message);
      if (e.status !== 400) await new Promise((r) => setTimeout(r, 800));
      return geminiOnce(system, user, e.status !== 400);
    }
  }
  const base = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
  const res = await fetch(`${base}/v1/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 800, system, messages: [{ role: 'user', content: user }] })
  });
  if (!res.ok) throw fail(res.status, `Anthropic ${res.status}`);
  const j = await res.json();
  return parseJSON((j.content || []).map((c) => c.text || '').join(''));
}
