// 규정 파일 올리기 허락: 관리자만, hwpx·pdf만, 자기 폴더에
import { handleUpload } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { currentUser } from '@/auth';
import { isAdmin } from '@/lib/usersdb';
import { ownerKey } from '@/lib/blobstore';
import { MAX_LAW_SIZE } from '@/lib/lawkinds';

export async function POST(request) {
  try {
    const body = await request.json();
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const user = await currentUser();
        if (!user || !isAdmin(user.email)) throw new Error('관리자만 올릴 수 있어요.');
        if (!new RegExp(`^laws/${ownerKey(user.email)}/[0-9a-z._-]+\\.(hwpx|pdf)$`, 'i').test(pathname)) throw new Error('올릴 수 없는 파일 종류예요.');
        return { maximumSizeInBytes: MAX_LAW_SIZE, addRandomSuffix: true };
      }
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: e?.message || '올리지 못했어요.' }, { status: 400 });
  }
}
