// 첨부 파일 받기: 로그인한 사람만, 공개 팁이거나 내 팁일 때만
import { currentUser } from '@/auth';
import { getTip } from '@/lib/tipsdb';
import { getBlob } from '@/lib/blobstore';

export const dynamic = 'force-dynamic';

const text = (msg, status) => new Response(msg, { status, headers: { 'Content-Type': 'text/plain; charset=utf-8' } });

export async function GET(request) {
  const user = await currentUser();
  if (!user) return text('로그인한 사람만 받을 수 있어요.', 401);
  const sp = new URL(request.url).searchParams;
  const tip = await getTip(sp.get('tip'));
  if (!tip || (tip.visibility !== 'pub' && tip.ownerEmail !== user.email)) return text('파일을 찾을 수 없어요.', 404);
  const file = tip.files[Number(sp.get('f'))];
  if (!file) return text('파일을 찾을 수 없어요.', 404);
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
