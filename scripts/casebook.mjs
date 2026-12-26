// Q&A 사례집 원문은 저작물이라 GitHub에 두지 않고 DB(casebook)에만 둡니다. (2026-12-26에 옮김)
// 배포할 때는 표가 있는지만 봅니다. 비어 있으면 포켓북 A.I.는 사례집 없이 조문만으로 답합니다.
export async function moveCasebook(db) {
  await db.query("create table if not exists casebook (n int primary key, t text not null, q text not null default '', a text not null, r jsonb not null default '[]')");
  const { rows } = await db.query('select count(*)::int as n from casebook');
  console.log(rows[0].n ? `사례집 ${rows[0].n}개가 DB에 있습니다.` : '사례집이 DB에 없습니다.');
  return rows[0].n;
}
