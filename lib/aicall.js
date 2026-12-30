// AI에게 한 번 묻고 JSON 답을 받습니다 (글자 흘려보내기 없이). Gemini 키가 있으면 Gemini, 없으면 Claude.
import { aiProvider } from '@/lib/aikey';
import { callGemini } from '@/lib/gemini';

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

async function geminiOnce(system, user, other) {
  // 한도에는 AI가 속으로 생각한 분량도 들어가므로 넉넉히 둡니다
  const r = await callGemini('generateContent', {
    systemInstruction: { parts: [{ text: system }] },
    contents: [{ role: 'user', parts: [{ text: user }] }],
    generationConfig: { maxOutputTokens: 8192, responseMimeType: 'application/json' }
  }, { other });
  if (!r.res) throw fail(r.status, `Gemini ${r.status} ${r.detail}`);
  const j = await r.res.json().catch(() => ({}));
  const c = j.candidates?.[0];
  const text = (c?.content?.parts || []).filter((x) => x.text && !x.thought).map((x) => x.text).join('');
  try { return parseJSON(text); } catch {
    throw fail('cut', `${r.model} 답을 읽지 못함 finish=${c?.finishReason || j.promptFeedback?.blockReason || '-'} 길이=${text.length}`);
  }
}

// other: 처음 쓴 것과 다른 모델에 물음 (Gemini만)
export async function aiJSON(system, user, { other = false } = {}) {
  const p = aiProvider();
  if (!p) throw new Error('AI 키 없음');
  if (p === 'gemini') {
    // 답이 깨졌을 때만 한 번 더 (붐빔은 callGemini가 다른 모델로 넘김)
    try { return await geminiOnce(system, user, other); } catch (e) {
      if (e.status !== 'cut') throw e;
      return geminiOnce(system, user, other);
    }
  }
  const base = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
  const res = await fetch(`${base}/v1/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 1600, system, messages: [{ role: 'user', content: user }] })
  });
  if (!res.ok) throw fail(res.status, `Anthropic ${res.status}`);
  const j = await res.json();
  return parseJSON((j.content || []).map((c) => c.text || '').join(''));
}
