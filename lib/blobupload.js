// 브라우저에서 보관소로 바로 올리기 (서버는 허락 표만 내줍니다)
import { upload } from '@vercel/blob/client';

export async function uploadTipFile(file, pathname, onPct) {
  const b = await upload(pathname, file, {
    access: 'private',
    handleUploadUrl: '/api/tipfiles/upload',
    contentType: file.type || undefined,
    onUploadProgress: (e) => onPct?.(Math.round(e.percentage || 0))
  });
  return b.pathname;
}
