// 규정 원본 파일 받기: 로그인한 사람만
import { currentUser } from '@/auth';
import { getLawFile } from '@/lib/lawsdb';
import { getBlob } from '@/lib/blobstore';

export const dynamic = 'force-dynamic';
const text = (msg, status) => new Response(msg, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export async function GET(request) {
  const user = await currentUser();
  if (!user) return text('로그인한 사람만 받을 수 있어요.', 401);
  const file = await getLawFile(new URL(request.url).searchParams.get('id') || '');
  if (!file?.p) return text('원본 파일이 없어요.', 404);
  let r;
  try { r = await getBlob(file.p); } catch { return text('파일 보관소에 연결하지 못했어요.', 502); }
  if (!r || r.statusCode !== 200) return text('파일을 찾을 수 없어요.', 404);
  const ascii = file.n.replace(/[^\x20-\x7e]/g, '_').replace(/"/g, '');
  return new Response(r.stream, {
    headers: {
      'Content-Type': r.blob.contentType || 'application/octet-stream',
      'Content-Disposition': `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(file.n)}`,
      'X-Content-Type-Options': 'nosniff',
      'Cache-Control': 'private, no-store'
    }
  });
}
