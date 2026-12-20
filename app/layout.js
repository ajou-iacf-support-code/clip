import './globals.css';
import './clip-ui.css';

export const metadata = {
  title: { default: 'CLIP · Compass for Laws, Institutional rules & Practice', template: '%s · CLIP' },
  description: '업무에 필요한 법령, 교내규정, 실무 팁으로 가는 나침반'
};

export const viewport = { width: 'device-width', initialScale: 1 };

export default function RootLayout({ children }) {
  return (
    <html lang="ko">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="" />
        <link href="https://fonts.googleapis.com/css2?family=Noto+Sans+KR:wght@300;400;500;700;900&family=Archivo:wght@800;900&display=swap" rel="stylesheet" />
      </head>
      <body>{children}</body>
    </html>
  );
}
