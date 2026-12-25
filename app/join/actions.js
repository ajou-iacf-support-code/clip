'use server';
// 등록 신청 받기 (로그인하지 않은 사람도 쓸 수 있음)
import { requestJoin } from '@/lib/joins';

export async function joinAction(prev, form) {
  const v = Object.fromEntries(['id', 'name', 'dept'].map((k) => [k, String(form.get(k) || '').slice(0, 200)]));
  if (form.get('homepage')) return { ok: 'ok' }; // 사람 눈에 안 보이는 칸을 채우는 자동 프로그램은 무시
  if (form.get('agree') !== 'on') return { v, error: '개인정보 수집·이용에 동의해야 신청할 수 있어요.', at: 'agree' };
  try { const r = await requestJoin(v); return r.ok ? r : { ...r, v }; }
  catch (e) { console.error('등록 신청 실패', e?.message); return { v, error: '신청하지 못했어요. 잠시 뒤 다시 해 주세요.' }; }
}
