// 첨부 파일 올리기 허락: 로그인한 사람이 자기 폴더에, 허용된 종류·크기만
import { handleUpload } from '@vercel/blob/client';
import { NextResponse } from 'next/server';
import { currentUser } from '@/auth';
import { ownerKey } from '@/lib/blobstore';
import { MAX_SIZE, validPath } from '@/lib/tipfiles';

export async function POST(request) {
  try {
    const body = await request.json();
    const json = await handleUpload({
      body,
      request,
      onBeforeGenerateToken: async (pathname) => {
        const user = await currentUser();
        if (!user) throw new Error('로그인이 필요합니다.');
        if (!validPath(ownerKey(user.email), pathname)) throw new Error('올릴 수 없는 파일 종류예요.');
        return { maximumSizeInBytes: MAX_SIZE, addRandomSuffix: true };
      }
    });
    return NextResponse.json(json);
  } catch (e) {
    return NextResponse.json({ error: e?.message || '올리지 못했어요.' }, { status: 400 });
  }
}
