// AI에게 묻기: 관련 조문을 찾아 AI(Gemini 또는 Claude)에게 보내고, 답을 글자 단위로 흘려보냅니다.
// GEMINI_API_KEY 가 있으면 Gemini, 없으면 ANTHROPIC_API_KEY 로 Claude 를 씁니다.
// 응답 형식: 첫 줄은 근거 조문 목록 JSON, 그다음부터 답변 글자
import { after } from 'next/server';
import { currentUser } from '@/auth';
import { findArticles } from '@/lib/aisearch';
import { useOne } from '@/lib/aiusage';
import { aiProvider } from '@/lib/aikey';
import { saveTurn } from '@/lib/aihist';
import { expandWithMap } from '@/lib/termmap';

export const runtime = 'nodejs';
export const maxDuration = 60;

const SYSTEM = `당신은 아주대학교 산학협력단 연구행정 담당자를 돕는 규정 안내 도우미입니다.
규칙:
1. 반드시 사용자 메시지의 <조문> 안에 있는 내용만 근거로 답하세요. 일반 상식이나 기억으로 규정 내용을 지어내지 마세요.
2. 문장마다 근거 조문 번호를 [3]처럼 대괄호로 붙이세요. 번호는 이번 메시지의 <조문> 목록 번호입니다.
3. 조문에서 답을 찾을 수 없으면 "올라온 규정에서 근거를 찾지 못했어요."라고 말하고, 어떤 규정을 확인하면 좋을지만 짧게 안내하세요.
4. 교내 규정과 법령이 함께 있으면 어느 쪽 기준인지 구분해 주세요. 금액·기한·비율은 조문 그대로 옮기세요.
5. 한국어로 간결하게, 3~6문장 정도로 답하세요. 꼭 필요할 때만 목록을 쓰고, 강조는 **굵게**만 쓰세요.
6. 답변 맨 끝에 줄을 바꿔 "<<추가질문>>" 다음에 이어서 물어볼 만한 짧은 질문 3개를 | 로 구분해 적으세요.`;

const enc = new TextEncoder();
const clean = (s, n) => String(s ?? '').slice(0, n);

export async function POST(req) {
  const user = await currentUser().catch(() => null);
  if (!user) return Response.json({ error: '로그인한 사람만 쓸 수 있어요.' }, { status: 401 });
  const provider = aiProvider();
  if (!provider) return Response.json({ error: 'AI 답변은 준비 중이에요.' }, { status: 503 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: '잘못된 요청이에요.' }, { status: 400 }); }
  const question = clean(body.question, 500).trim();
  const history = (Array.isArray(body.history) ? body.history : []).slice(-4)
    .map((t) => ({ q: clean(t.q, 500), a: clean(t.a, 4000) })).filter((t) => t.q && t.a);
  if (!question) return Response.json({ error: '질문을 적어 주세요.' }, { status: 400 });

  const left = await useOne(user.email);
  if (left < 0) return Response.json({ error: '오늘 질문 횟수를 모두 썼어요. 내일 다시 써 주세요.' }, { status: 429 });

  // 이어서 묻는 질문은 앞 질문도 함께 넣어 조문을 찾습니다
  // 규정에 없는 말(예: GPU)은 연결된 규정 용어(예: 연구시설ㆍ장비)로 바꿔 함께 찾습니다 (새 연결은 5초까지만 기다림)
  const t0 = Date.now();
  let arts, mapNote;
  try {
    const mapped = await expandWithMap(question, { create: true, wait: 5000, keep: (p) => after(() => p) }).catch(() => ({ extra: [], notes: [] }));
    arts = await findArticles([question, ...history.slice(-2).map((t) => t.q), ...mapped.extra].join(' '), 16);
    mapNote = mapped.notes.map((m) => `'${m.word}'은(는) 규정에서 ${m.terms.join(', ')}에 해당할 수 있음`).join('; ');
  } catch (e) {
    console.error('조문 찾기 실패', e?.message);
    return Response.json({ error: '조문을 찾지 못했어요. 잠시 후 다시 해 주세요.' }, { status: 500 });
  }
  const t1 = Date.now();
  const sources = arts.map((a, i) => ({ n: i + 1, law: a.law, slug: a.slug, short: a.short, no: a.no, title: a.title, kind: a.kind }));
  const ctx = arts.map((a, i) => `[${i + 1}] ${a.name} ${a.no}${a.title ? `(${a.title})` : ''} — ${a.kind}\n${a.body}`).join('\n\n');

  const messages = [];
  for (const t of history) { messages.push({ role: 'user', content: t.q }, { role: 'assistant', content: t.a }); }
  messages.push({ role: 'user', content: `<조문>\n${ctx || '(관련 조문을 찾지 못함)'}\n</조문>\n${mapNote ? `\n참고(용어 연결): ${mapNote}\n` : ''}\n질문: ${question}` });

  // 근거 목록을 먼저 보내고, AI의 SSE(이벤트 흐름)에서 글자만 골라 그대로 흘려보냅니다
  // 도중에 실패하면 "<<오류>>이유"를 보내 화면에 이유를 보여 줍니다
  // 보던 사람이 중간에 다른 화면으로 가도, 답을 끝까지 받아 '지난 질문'에 저장합니다
  let finish;
  const finished = new Promise((ok) => { finish = ok; });
  after(() => finished);
  const stream = new ReadableStream({
    async start(ctl) {
      const send = (t) => { try { ctl.enqueue(enc.encode(t)); } catch { /* 보던 사람이 화면을 닫음 */ } };
      const end = () => { finish(); try { ctl.close(); } catch { /* 이미 닫힘 */ } };
      send(JSON.stringify({ sources, remaining: left }) + '\n');
      const opened = await (provider === 'gemini' ? openGemini(messages) : openClaude(messages))
        .catch((e) => { console.error('AI 호출 실패', e?.message); return { error: errorText(0, '') }; });
      if (opened.error) { send(`<<오류>>${opened.error}`); return end(); }
      const reader = opened.res.body.getReader();
      const dec = new TextDecoder();
      let buf = '', first = 0;
      let full = '';   // 지난 질문에 저장할 답 전체
      const cut = () => send(full.trim() ? '\n\n(답변이 중간에 끊겼어요. 다시 시도해 주세요.)' : `<<오류>>${errorText(0, '')}`);
      try {
        for (;;) {
          const { value, done } = await reader.read();
          if (done) break;
          buf += dec.decode(value, { stream: true });
          let i;
          while ((i = buf.indexOf('\n')) >= 0) {
            const line = buf.slice(0, i).trim(); buf = buf.slice(i + 1);
            if (!line.startsWith('data:')) continue;
            try {
              const ev = JSON.parse(line.slice(5));
              const r = opened.pick(ev);
              if (r.text) { first ||= Date.now(); full += r.text; send(r.text); }
              if (r.error) cut();
            } catch { /* 깨진 줄은 건너뜀 */ }
          }
        }
        if (!full.trim()) cut();
      } catch { cut(); }
      // Vercel 로그에서 어디가 느린지 볼 수 있게 남김
      console.log(`AI 답변 시간(ms): 조문 찾기 ${t1 - t0}, 첫 글자까지 ${first ? first - t1 : '-'}, 전체 ${Date.now() - t0}`);
      // 답이 끝까지 왔으면 지난 질문에 저장 (저장이 실패해도 답은 그대로 보여 줌)
      if (full.trim()) await saveTurn(user.email, question, full, sources).catch((e) => console.error('지난 질문 저장 실패', e?.message));
      end();
    }
  });
  return new Response(stream, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}

// 오류 번호 → 화면에 보일 문구
function errorText(status, detail) {
  if (status === 401 || status === 403 || /API_KEY_INVALID|API key not valid/i.test(detail)) return 'AI 키가 올바르지 않아요. 관리자에게 알려 주세요.';
  if (status === 429) return 'AI 사용량이 많아요(무료 한도 초과일 수 있어요). 잠시 후 다시 해 주세요.';
  if (status === 404) return 'AI 모델 이름이 올바르지 않아요. 관리자에게 알려 주세요.';
  if (status === 500 || status === 503) return 'AI 서버가 붐벼요. 잠시 후 다시 해 주세요.';
  return 'AI 답변을 받지 못했어요. 잠시 후 다시 해 주세요.';
}

async function call(name, url, init) {
  // 30초 안에 대답이 시작되지 않으면 그만둡니다 (시작된 뒤에는 끊지 않음)
  const ac = new AbortController();
  const timer = setTimeout(() => ac.abort(), Number(process.env.AI_TIMEOUT_MS) || 30000);
  let res;
  try { res = await fetch(url, { ...init, signal: ac.signal }); } catch (e) {
    console.error(`${name} 연결 실패`, e?.name);
    return { error: ac.signal.aborted ? 'AI 답이 너무 늦어요. 잠시 후 다시 해 주세요.' : 'AI 서버에 연결하지 못했어요. 잠시 후 다시 해 주세요.' };
  } finally { clearTimeout(timer); }
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    console.error(`${name} API 오류`, res.status, detail.slice(0, 300));
    return { error: errorText(res.status, detail), status: res.status, detail };
  }
  return { res };
}

// Google Gemini (aistudio.google.com 에서 받은 키)
async function openGemini(messages) {
  const base = (process.env.GEMINI_BASE_URL || 'https://generativelanguage.googleapis.com').replace(/\/$/, '');
  const model = process.env.GEMINI_MODEL || 'gemini-3.5-flash';
  const contents = messages.map((m) => ({ role: m.role === 'assistant' ? 'model' : 'user', parts: [{ text: m.content }] }));
  // 생각은 짧게(low) 시켜 첫 글자가 빨리 나오게 합니다
  const go = (think) => call('Gemini', `${base}/v1beta/models/${encodeURIComponent(model)}:streamGenerateContent?alt=sse`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-goog-api-key': process.env.GEMINI_API_KEY },
    body: JSON.stringify({
      systemInstruction: { parts: [{ text: SYSTEM }] },
      contents,
      generationConfig: { maxOutputTokens: 8192, ...(think ? { thinkingConfig: { thinkingLevel: 'low' } } : {}) }
    })
  });
  let r = await go(true);
  // 잠깐 붐비면 한 번 더. 400이면 '생각' 설정을 모르는 모델일 수 있어 빼고 다시
  if (r.status === 500 || r.status === 503) { await new Promise((ok) => setTimeout(ok, 800)); r = await go(true); }
  else if (r.status === 400 && !/API_KEY_INVALID|API key not valid/i.test(r.detail)) r = await go(false);
  if (r.error) return r;
  return {
    res: r.res,
    pick: (ev) => {
      if (ev.error) return { error: true };
      const parts = ev.candidates?.[0]?.content?.parts || [];
      // 생각(thought) 부분은 빼고 답만
      return { text: parts.filter((p) => p.text && !p.thought).map((p) => p.text).join('') };
    }
  };
}

// Anthropic Claude (예비: GEMINI_API_KEY 가 없을 때)
async function openClaude(messages) {
  const base = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
  const r = await call('Anthropic', `${base}/v1/messages`, {
    method: 'POST',
    headers: { 'content-type': 'application/json', 'x-api-key': process.env.ANTHROPIC_API_KEY, 'anthropic-version': '2023-06-01' },
    body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 1200, system: SYSTEM, messages, stream: true })
  });
  if (r.error) return r;
  return {
    res: r.res,
    pick: (ev) => ({
      text: ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta' ? ev.delta.text : '',
      error: ev.type === 'error'
    })
  };
}
