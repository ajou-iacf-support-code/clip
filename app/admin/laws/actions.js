'use server';
// 규정 올리기 (관리자와, 규정 올리기를 맡은 부관리자)
import { revalidatePath } from 'next/cache';
import { clearDict } from '@/lib/dict';
import { clearRoutes } from '@/lib/navi';
import { currentUser } from '@/auth';
import { can, logAdmin } from '@/lib/usersdb';
import { ownerKey, getBlob, delBlobs } from '@/lib/blobstore';
import { parseLawFile } from '@/lib/lawparse';
import { findLawByName, saveLaw, removeUploaded } from '@/lib/lawsdb';
import { MAX_LAW_SIZE, SCHOOL_KINDS, LAW_KINDS } from '@/lib/lawkinds';

async function admin() {
  const u = await currentUser();
  return u && (await can(u.email, 'laws')) ? u : null;
}
const okPath = (me, p) => new RegExp(`^laws/${ownerKey(me.email)}/[0-9a-zA-Z._-]+\\.(hwpx|pdf)$`).test(String(p || ''));

async function readBlob(pathname) {
  const r = await getBlob(pathname);
  if (!r || r.statusCode !== 200) throw new Error('올린 파일을 찾지 못했어요. 다시 올려 주세요.');
  const buf = Buffer.from(await new Response(r.stream).arrayBuffer());
  if (buf.length > MAX_LAW_SIZE) throw new Error('파일이 너무 커요.');
  return buf;
}

// 1단계: 올린 파일을 읽어서 미리보기
export async function previewLawAction({ pathname, filename }) {
  const me = await admin();
  if (!me) return { error: '이 일을 할 권한이 없어요.' };
  if (!okPath(me, pathname)) return { error: '올릴 수 없는 파일이에요.' };
  try {
    const r = await parseLawFile(await readBlob(pathname), filename);
    const existing = await findLawByName(r.meta.name);
    const body = r.articles.filter((a) => a.slug !== 'addenda' && !/^(annex|form)-/.test(a.slug));
    return {
      ok: true,
      meta: r.meta,
      chapterCount: r.chapterCount,
      articleCount: r.articleCount,
      hasAddenda: r.hasAddenda,
      warnings: r.warnings,
      existing: existing ? { id: existing.id, name: existing.name } : null,
      sample: body.slice(0, 5).map((a) => ({ chapter: a.chapter, no: a.no, title: a.title, text: (a.text[0] || '').slice(0, 140) }))
    };
  } catch (e) {
    await delBlobs([pathname]);
    return { error: e.message || '파일을 읽지 못했어요.' };
  }
}

// 2단계: 고친 값으로 저장 (파일은 서버에서 다시 읽습니다)
export async function saveLawAction({ pathname, filename, size, kind, meta }) {
  const me = await admin();
  if (!me) return { error: '이 일을 할 권한이 없어요.' };
  if (!okPath(me, pathname)) return { error: '올릴 수 없는 파일이에요.' };
  if (![...SCHOOL_KINDS, ...LAW_KINDS].includes(kind)) return { error: '종류를 골라 주세요.' };
  const clean = (v, n = 200) => String(v ?? '').replace(/\s+/g, ' ').trim().slice(0, n);
  const m = { name: clean(meta?.name, 120), short: clean(meta?.short, 60), enforced: clean(meta?.enforced, 40), number: clean(meta?.number, 120), revision: clean(meta?.revision, 20), dept: clean(meta?.dept, 40) };
  if (!m.name) return { error: '규정 이름을 입력해 주세요.' };
  try {
    const r = await parseLawFile(await readBlob(pathname), filename);
    const res = await saveLaw({ meta: m, kind, articles: r.articles, file: { p: pathname, n: clean(filename, 150), s: Number(size) || 0 } });
    await logAdmin(me.email, `규정 ${res.replaced ? '바꾸기' : '올리기'}: ${m.name}${m.enforced ? ` (시행 ${m.enforced})` : ''}`);
    await clearDict();
    await clearRoutes();
    revalidatePath('/', 'layout'); // 법령 원문·검색에 바로 반영
    return { ok: true, id: res.id, replaced: res.replaced, count: r.articleCount };
  } catch (e) {
    return { error: e.message || '저장하지 못했어요.' };
  }
}

// "다시 올리기": 보관소에 올려 둔 파일 치우기
export async function discardLawUploadAction(pathname) {
  const me = await admin();
  if (!me || !okPath(me, pathname)) return;
  await delBlobs([pathname]);
}

export async function deleteLawAction(formData) {
  const me = await admin();
  if (!me) return;
  const id = String(formData.get('id') || '');
  await removeUploaded(id);
  await logAdmin(me.email, `규정 삭제: ${String(formData.get('name') || id).slice(0, 120)}`);
  await clearDict();
  await clearRoutes();
  revalidatePath('/', 'layout');
}
