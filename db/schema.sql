-- CLIP 데이터베이스 테이블 (여러 번 실행해도 안전합니다)

create table if not exists laws (
  id          text primary key,          -- 예: 'info', 'audit', 'travel'
  name        text not null,             -- 법령 전체 이름
  short       text,                      -- 짧은 이름 (예: 정보공개법)
  kind        text,                      -- 법률 / 대통령령 / 규정 등
  enforced    text,                      -- 시행일 (원문 표기)
  number      text,                      -- 공포번호 등
  dept        text,                      -- 소관 부서
  source_file text,                      -- 원본 파일 이름 (추적용)
  updated_at  timestamptz not null default now()
);

create table if not exists articles (
  id         bigserial primary key,
  law_id     text not null references laws(id) on delete cascade,
  slug       text not null,              -- 주소에 쓰는 값 (예: '9', '11-2')
  no         text not null,              -- 조문 번호 표기 (예: '제9조')
  title      text,                       -- 조문 제목 (예: '공개 대상 정보의 원칙')
  chapter    text,                       -- 소속 장
  body       text not null,              -- 본문 (항 단위 줄바꿈 포함)
  note       text,                       -- 개정 전후 구분 등 메모
  sort_order integer not null,
  unique (law_id, slug)
);

create index if not exists articles_law_order on articles (law_id, sort_order);

-- 규정 올리기(관리자 화면)용 칸
alter table laws add column if not exists category text;   -- 학교 / 법령
alter table laws add column if not exists revision text;   -- 제정 / 일부개정 / 전부개정 …
alter table laws add column if not exists file jsonb;      -- 올린 원본 파일 {p: 보관 경로, n: 이름, s: 크기}
alter table laws add column if not exists src jsonb;       -- 규정 사이트에서 반영한 규정 {sid, date, number}
