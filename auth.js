// 로그인 설정: 아주대 구글 계정(@ajou.ac.kr)만 들어올 수 있습니다.
// 필요한 Vercel 환경 변수: AUTH_SECRET, AUTH_GOOGLE_ID, AUTH_GOOGLE_SECRET
import NextAuth from 'next-auth';
import Google from 'next-auth/providers/google';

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
    signIn({ profile }) {
      const email = String(profile?.email || '').toLowerCase();
      return Boolean(profile?.email_verified) && email.endsWith('@' + DOMAIN);
    }
  }
});

// 지금 로그인한 사람 { email, name } 또는 null
export async function currentUser() {
  const s = await auth();
  const email = s?.user?.email?.toLowerCase();
  return email ? { email, name: s.user.name || email.split('@')[0] } : null;
}
