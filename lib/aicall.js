// AI에게 한 번 묻고 JSON 답을 받습니다 (글자 흘려보내기 없이). Gemini 키가 있으면 Gemini, 없으면 Claude.
import { aiProvider } from '@/lib/aikey';

function parseJSON(text) {
  const t = String(text || '').replace(/^```(?:json)?\s*/i, '').replace(/```\s*$/, '').trim();
  const s = t.indexOf('{'), e = t.lastIndexOf('}');
  return JSON.parse(s >= 0 ? t.slice(s, e + 1) : t);
}

export async function aiJSON(system, user) {
  const p = aiProvider();
  if (!p) throw new Error('AI 키 없음');
  if (p === 'gemini') {
    const base = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
    const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
    const res = await fetch(`${base}/v1beta/models/${encodeURIComponent(model)}:generateContent`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
      body: JSON.stringify({
        systemInstruction: { parts: [{ text: system }] },
        contents: [{ role: 'user', parts: [{ text: user }] }],
        generationConfig: { temperature: 0.1, maxOutputTokens: 2048, responseMimeType: 'application/json' }
      })
    });
    if (!res.ok) throw new Error(`Gemini ${res.status} ${(await res.text().catch(() => '')).slice(0, 200)}`);
    const j = await res.json();
    const parts = j.candidates?.[0]?.content?.parts || [];
    return parseJSON(parts.filter((x) => x.text && !x.thought).map((x) => x.text).join(''));
  }
  const base = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
  const res = await fetch(`${base}/v1/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 800, system, messages: [{ role: 'user', content: user }] })
  });
  if (!res.ok) throw new Error(`Anthropic ${res.status}`);
  const j = await res.json();
  return parseJSON((j.content || []).map((c) => c.text || '').join(''));
}
