/** @type {import('next').NextConfig} */
const nextConfig = {
  // pg는 서버에서만 쓰는 패키지이므로 번들에 넣지 않습니다.
  serverExternalPackages: ['pg'],
};

export default nextConfig;
