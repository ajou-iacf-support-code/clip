// 첨부 파일 보관소 (Vercel Blob, 비공개 저장소). 서버에서만 씁니다.
import { createHash } from 'node:crypto';
import { get, del } from '@vercel/blob';

// 사람마다 다른 폴더 이름 (이메일을 그대로 쓰지 않습니다)
export const ownerKey = (email) => createHash('sha256').update(String(email).toLowerCase()).digest('hex').slice(0, 20);

export async function getBlob(pathname) {
  return get(pathname, { access: 'private' });
}

export async function delBlobs(pathnames) {
  const list = (pathnames || []).filter(Boolean);
  if (!list.length) return;
  try { await del(list); } catch (e) { console.error('첨부 파일 지우기 실패', e?.message); }
}
