import './globals.css';
import './clip-ui.css';

export const metadata = {
  title: { default: 'CLIP · Compass for Laws, Institutional rules & Practice', template: '%s · CLIP' },
  description: '업무에 필요한 법령, 교내규정, 실무 팁으로 가는 나침반'
};

// 보기 설정(다크/라이트, 글자 크기)을 화면이 그려지기 전에 적용
const THEME_INIT = "try{var d=document.documentElement,t=JSON.parse(localStorage.getItem('clip:theme')||'null'),f=JSON.parse(localStorage.getItem('clip:fs')||'1');if(t)d.dataset.theme=t;if(f>1)d.style.zoom=f}catch(e){}";

export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="ko" suppressHydrationWarning>
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;700;900&family=Archivo:wght@800;900&display=swap" rel="stylesheet" />
        <script dangerouslySetInnerHTML={{ __html: THEME_INIT }} />
      </head>
      <body>{children}</body>
    </html>
  );
}
