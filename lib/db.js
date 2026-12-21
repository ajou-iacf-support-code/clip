// DB 연결 (서버에서만 실행됩니다). 연결 풀은 한 번만 만들어 재사용합니다.
import pg from 'pg';

const globalForDb = globalThis;

const pool =
  globalForDb.__clipPool ??
  new pg.Pool({
    connectionString: process.env.DATABASE_URL,
    ssl: { rejectUnauthorized: true },
    max: 5,
  });

if (process.env.NODE_ENV !== 'production') globalForDb.__clipPool = pool;

export function query(text, params) {
  if (!process.env.DATABASE_URL) {
    throw new Error('DATABASE_URL 환경 변수가 없습니다. Vercel 환경 변수 또는 .env.local을 확인하세요.');
  }
  return pool.query(text, params);
}

// 여러 작업을 한 묶음으로 (중간에 실패하면 전부 되돌림)
export async function tx(fn) {
  if (!process.env.DATABASE_URL) throw new Error('DATABASE_URL 환경 변수가 없습니다.');
  const c = await pool.connect();
  try {
    await c.query('begin');
    const r = await fn((text, params) => c.query(text, params));
    await c.query('commit');
    return r;
  } catch (e) {
    await c.query('rollback').catch(() => {});
    throw e;
  } finally {
    c.release();
  }
}
