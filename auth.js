// 로그인 설정: 아주대 구글 계정(@ajou.ac.kr) 가운데 관리자가 등록한 사람만 들어올 수 있습니다.
// 필요한 Vercel 환경 변수: AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET, CLIP_ADMIN(관리자 이메일)
import { cache } from 'react';
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';
import { isAllowed, touchLogin } from '@/lib/usersdb';

const DOMAIN = 'ajou.ac.kr';

export const { handlers, auth, signIn, signOut } = NextAuth({
  providers: [
    Google({
      // hd: 구글 로그인 창에서 아주대 계정을 먼저 보여 줍니다 (실제 제한은 아래 signIn에서)
      authorization: { params: { hd: DOMAIN, prompt: 'select_account' } }
    })
  ],
  pages: { signIn: '/login', error: '/login' },
  session: { strategy: 'jwt' },
  callbacks: {
    async signIn({ profile }) {
      const email = String(profile?.email || '').toLowerCase();
      if (!profile?.email_verified || !email.endsWith('@' + DOMAIN)) return false;
      if (!(await isAllowed(email))) return '/login?error=NotAllowed';
      // 저장이 끝날 때까지 기다립니다 (기다리지 않으면 Vercel이 먼저 멈춰 기록이 안 남음)
      await touchLogin(email).catch((e) => console.error('로그인 시각 저장 실패', e?.message));
      return true;
    }
  }
});

// 지금 로그인한 사람 { email, name } 또는 null
// 목록에서 지운 사람은 이미 로그인해 있어도 바로 로그아웃된 것처럼 처리합니다
export const currentUser = cache(async () => {
  const s = await auth();
  const email = s?.user?.email?.toLowerCase();
  if (!email) return null;
  try { if (!(await isAllowed(email))) return null; } catch { return null; }
  return { email, name: s.user.name || email.split('@')[0] };
});
