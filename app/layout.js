import './globals.css';
import './clip-ui.css';
import SessionGuard from '@/components/SessionGuard';

export const metadata = {
  title: { default: '업무지원 플랫폼 CLIP', template: '%s · 업무지원 플랫폼 CLIP' },
  description: '업무에 필요한 법령, 교내규정, 실무 팁으로 가는 나침반'
};

// 보기 설정(다크/라이트, 글자 크기)을 화면이 그려지기 전에 적용
const THEME_INIT = "try{var d=document.documentElement,t=JSON.parse(localStorage.getItem('clip:theme')||'null'),f=JSON.parse(localStorage.getItem('clip:fs')||'1');if(t)d.dataset.theme=t;if(f>1)d.style.zoom=f}catch(e){}";

export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        {/* 주소줄 아이콘: 화면을 옮기거나 로그아웃해도 지워지지 않게 여기에 고정 (그림을 바꾸면 v 숫자를 올립니다) */}
        <link rel="icon" href="/favicon.ico?v=3" sizes="48x48" type="image/x-icon" />
        <link rel="icon" href="/icon.svg?v=3" sizes="any" type="image/svg+xml" />
        <link rel="apple-touch-icon" href="/apple-icon.png?v=3" sizes="180x180" />
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;700;900&family=Archivo:wght@800;900&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>{children}<SessionGuard /></body>
    </html>
  );
}
