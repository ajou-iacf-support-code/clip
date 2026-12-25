// 로그인 설정: 아주대 구글 계정(@ajou.ac.kr) 가운데 관리자가 등록한 사람만 들어올 수 있습니다.
// 필요한 Vercel 환경 변수: AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, CLIP_ADMIN(관리자 이메일)
import { cache } from 'react';
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { isAllowed, touchLogin } from '@/lib/usersdb';

const DOMAIN = 'ajou.ac.kr';

// 1시간 동안 활동이 없으면 로그아웃. 화면이 3분에 한 번까지만 시간을 늘리므로 서버는 5분 여유를 둠
const IDLE = 65 * 60;

const made = NextAuth({
  providers: [
    Google({
      // hd: 구글 로그인 창에서 아주대 계정을 먼저 보여 줍니다 (실제 제한은 아래 signIn에서)
      authorization: { params: { hd: DOMAIN, prompt: 'select_account' } }
    })
  ],
  pages: { signIn: '/login', error: '/login' },
  session: { strategy: 'jwt', maxAge: IDLE },
  callbacks: {
    async signIn({ profile }) {
      const email = String(profile?.email || '').toLowerCase();
      if (!profile?.email_verified || !email.endsWith('@' + DOMAIN)) return false;
      if (!(await isAllowed(email))) return '/login?error=NotAllowed';
      // 저장이 끝날 때까지 기다립니다 (기다리지 않으면 Vercel이 먼저 멈춰 기록이 안 남음)
      await touchLogin(email).catch((e) => console.error('로그인 시각 저장 실패', e?.message));
      return true;
    },
    // 언제 로그인했는지 (브라우저를 닫았다 연 것인지 가리는 데 씀)
    jwt({ token, account }) { if (account) token.at = Date.now(); return token; },
    session({ session, token }) { if (session) session.at = Number(token?.at) || 0; return session; }
  }
});
export const { auth, signIn, signOut } = made;

// 로그인 쿠키에서 만료 날짜를 빼면 브라우저를 닫을 때 쿠키가 사라짐 (1시간 제한은 쿠키 안에 따로 들어 있음)
const closing = (handler) => async (req) => {
  const res = await handler(req);
  const list = res.headers.getSetCookie();
  if (!list.some((c) => /session-token/.test(c))) return res;
  const headers = new Headers(res.headers);
  headers.delete('set-cookie');
  for (const c of list) headers.append('set-cookie', /session-token(\.\d+)?=[^;]/.test(c) ? c.replace(/;\s*(Expires|Max-Age)=[^;]*/gi, '') : c);
  return new Response(res.body, { status: res.status, statusText: res.statusText, headers });
};
export const handlers = { GET: closing(made.handlers.GET), POST: closing(made.handlers.POST) };

// 지금 로그인한 사람 { email, name } 또는 null
// 목록에서 지운 사람은 이미 로그인해 있어도 바로 로그아웃된 것처럼 처리합니다
export const currentUser = cache(async () => {
  const s = await auth();
  const email = s?.user?.email?.toLowerCase();
  if (!email) return null;
  try { if (!(await isAllowed(email))) return null; } catch { return null; }
  return { email, name: s.user.name || email.split('@')[0] };
});
