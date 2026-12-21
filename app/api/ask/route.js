// AI에게 묻기: 관련 조문을 찾아 Claude에게 보내고, 답을 글자 단위로 흘려보냅니다.
// 응답 형식: 첫 줄은 근거 조문 목록 JSON, 그다음부터 답변 글자
import { currentUser } from '@/auth';
import { findArticles } from '@/lib/aisearch';
import { useOne } from '@/lib/aiusage';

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
  const key = process.env.ANTHROPIC_API_KEY;
  if (!key) return Response.json({ error: 'AI 답변은 준비 중이에요.' }, { status: 503 });

  let body;
  try { body = await req.json(); } catch { return Response.json({ error: '잘못된 요청이에요.' }, { status: 400 }); }
  const question = clean(body.question, 500).trim();
  const history = (Array.isArray(body.history) ? body.history : []).slice(-4)
    .map((t) => ({ q: clean(t.q, 500), a: clean(t.a, 4000) })).filter((t) => t.q && t.a);
  if (!question) return Response.json({ error: '질문을 적어 주세요.' }, { status: 400 });

  const left = await useOne(user.email);
  if (left < 0) return Response.json({ error: '오늘 질문 횟수를 모두 썼어요. 내일 다시 써 주세요.' }, { status: 429 });

  // 이어서 묻는 질문은 앞 질문도 함께 넣어 조문을 찾습니다
  const arts = await findArticles([question, ...history.slice(-2).map((t) => t.q)].join(' '), 16);
  const sources = arts.map((a, i) => ({ n: i + 1, law: a.law, slug: a.slug, short: a.short, no: a.no, title: a.title, kind: a.kind }));
  const ctx = arts.map((a, i) => `[${i + 1}] ${a.name} ${a.no}${a.title ? `(${a.title})` : ''} — ${a.kind}\n${a.body}`).join('\n\n');

  const messages = [];
  for (const t of history) { messages.push({ role: 'user', content: t.q }, { role: 'assistant', content: t.a }); }
  messages.push({ role: 'user', content: `<조문>\n${ctx || '(관련 조문을 찾지 못함)'}\n</조문>\n\n질문: ${question}` });

  const base = (process.env.ANTHROPIC_BASE_URL || 'https://api.anthropic.com').replace(/\/$/, '');
  let res;
  try {
    res = await fetch(`${base}/v1/messages`, {
      method: 'POST',
      headers: { 'content-type': 'application/json', 'x-api-key': key, 'anthropic-version': '2023-06-01' },
      body: JSON.stringify({ model: process.env.ANTHROPIC_MODEL || 'claude-sonnet-5-5', max_tokens: 1200, system: SYSTEM, messages, stream: true })
    });
  } catch {
    return Response.json({ error: 'AI 서버에 연결하지 못했어요. 잠시 후 다시 해 주세요.' }, { status: 502 });
  }
  if (!res.ok || !res.body) {
    const detail = await res.text().catch(() => '');
    console.error('Anthropic API 오류', res.status, detail.slice(0, 300));
    const msg = res.status === 401 ? 'AI 키가 올바르지 않아요. 관리자에게 알려 주세요.'
      : res.status === 429 ? 'AI 사용량이 많아요. 잠시 후 다시 해 주세요.'
      : 'AI 답변을 받지 못했어요. 잠시 후 다시 해 주세요.';
    return Response.json({ error: msg }, { status: 502 });
  }

  // Anthropic의 SSE(이벤트 흐름)에서 글자만 골라 그대로 흘려보냅니다
  const stream = new ReadableStream({
    async start(ctl) {
      ctl.enqueue(enc.encode(JSON.stringify({ sources, remaining: left }) + '\n'));
      const reader = res.body.getReader();
      const dec = new TextDecoder();
      let buf = '';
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
              if (ev.type === 'content_block_delta' && ev.delta?.type === 'text_delta') ctl.enqueue(enc.encode(ev.delta.text));
              if (ev.type === 'error') ctl.enqueue(enc.encode('\n\n(답변이 중간에 끊겼어요. 다시 시도해 주세요.)'));
            } catch { /* 깨진 줄은 건너뜀 */ }
          }
        }
      } catch {
        ctl.enqueue(enc.encode('\n\n(답변이 중간에 끊겼어요. 다시 시도해 주세요.)'));
      }
      ctl.close();
    }
  });
  return new Response(stream, { headers: { 'content-type': 'text/plain; charset=utf-8', 'cache-control': 'no-store' } });
}
