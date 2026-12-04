-- 우리 반 대시보드: 초기 스키마 (Supabase / PostgreSQL)
--
-- 개인정보 원칙
--   * 학생은 "번호 + 별명"만 저장한다. 실명, 생년월일, 연락처, 사진, 학번은 두지 않는다.
--   * 학생 한 명에 대한 자유 서술 칸(메모, 상담 기록 등)을 두지 않는다.
--   * 모든 행은 owner_id(로그인한 선생님)를 가지며, RLS로 본인 행만 읽고 쓸 수 있다.
--   * 반을 지우면 그 반의 학생, 과제, 제출 기록이 모두 함께 지워진다.

-- ---------------------------------------------------------------------------
-- 반 (담임반, 수업반)
-- ---------------------------------------------------------------------------
create table public.classes (
  id          uuid primary key default gen_random_uuid(),
  owner_id    uuid not null default auth.uid() references auth.users (id) on delete cascade,
  name        text not null check (char_length(name) between 1 and 30),   -- 예: "2-3", "3반 국어"
  kind        text not null default 'homeroom' check (kind in ('homeroom', 'subject')),
  school_year smallint not null default extract(year from now())::smallint
              check (school_year between 2000 and 2100),
  archived    boolean not null default false,
  created_at  timestamptz not null default now()
);
create index classes_owner_idx on public.classes (owner_id);

-- ---------------------------------------------------------------------------
-- 학생: 번호 + 별명만
-- ---------------------------------------------------------------------------
create table public.students (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  class_id   uuid not null,
  number     smallint not null check (number between 1 and 99),
  -- 실명이 아닌 별명. 선생님만 알아볼 수 있는 짧은 이름 (예: "별", "축구왕")
  nickname   text not null check (char_length(nickname) between 1 and 12),
  active     boolean not null default true,                 -- 전출 등: 기록은 두고 목록에서만 숨김
  created_at timestamptz not null default now(),
  unique (class_id, number),
  unique (id, class_id),                                    -- submissions 의 복합 FK 용
  foreign key (class_id) references public.classes (id) on delete cascade
);
create index students_owner_idx on public.students (owner_id);

-- ---------------------------------------------------------------------------
-- 시간표: 행(교시) 정의 + 칸
-- ---------------------------------------------------------------------------
create table public.periods (
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  idx        smallint not null check (idx between 0 and 11),   -- 화면의 행 순서
  label      text not null check (char_length(label) between 1 and 10),  -- "조회", "1교시", "점심"
  start_time time,
  primary key (owner_id, idx)
);

create table public.timetable_cells (
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  period_idx smallint not null,
  weekday    smallint not null check (weekday between 0 and 4),   -- 0=월 … 4=금
  content    text not null default '' check (char_length(content) <= 30),  -- "국어", "2-3 국어"
  class_id   uuid references public.classes (id) on delete set null,     -- 선택: 이 칸의 반
  primary key (owner_id, period_idx, weekday),
  foreign key (owner_id, period_idx) references public.periods (owner_id, idx) on delete cascade
);

-- ---------------------------------------------------------------------------
-- 과제와 제출현황
-- ---------------------------------------------------------------------------
create table public.assignments (
  id         uuid primary key default gen_random_uuid(),
  owner_id   uuid not null default auth.uid() references auth.users (id) on delete cascade,
  class_id   uuid not null,
  title      text not null check (char_length(title) between 1 and 50),
  due_date   date,
  archived   boolean not null default false,
  created_at timestamptz not null default now(),
  unique (id, class_id),
  foreign key (class_id) references public.classes (id) on delete cascade
);
create index assignments_class_idx on public.assignments (class_id, created_at desc);
create index assignments_owner_idx on public.assignments (owner_id);

-- 행이 있으면 제출(또는 늦게 제출/면제), 없으면 미제출.
-- 복합 FK로 "같은 반의 학생과 과제"끼리만 연결되게 한다.
create table public.submissions (
  assignment_id uuid not null,
  student_id    uuid not null,
  class_id      uuid not null,
  owner_id      uuid not null default auth.uid() references auth.users (id) on delete cascade,
  status        text not null default 'submitted' check (status in ('submitted', 'late', 'exempt')),
  updated_at    timestamptz not null default now(),
  primary key (assignment_id, student_id),
  foreign key (assignment_id, class_id) references public.assignments (id, class_id) on delete cascade,
  foreign key (student_id, class_id)    references public.students (id, class_id)    on delete cascade
);
create index submissions_owner_idx on public.submissions (owner_id);
create index submissions_student_idx on public.submissions (student_id);

-- ---------------------------------------------------------------------------
-- 행 단위 보안 (RLS): 로그인한 선생님은 자기 행만
-- ---------------------------------------------------------------------------
alter table public.classes         enable row level security;
alter table public.students        enable row level security;
alter table public.periods         enable row level security;
alter table public.timetable_cells enable row level security;
alter table public.assignments     enable row level security;
alter table public.submissions     enable row level security;

create policy own_rows on public.classes for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));
create policy own_rows on public.periods for all to authenticated
  using (owner_id = (select auth.uid())) with check (owner_id = (select auth.uid()));

-- 하위 테이블은 owner_id 뿐 아니라 부모(반)도 본인 것이어야 쓸 수 있다.
create policy own_rows on public.students for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.classes c where c.id = class_id and c.owner_id = (select auth.uid()))
  );
create policy own_rows on public.assignments for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.classes c where c.id = class_id and c.owner_id = (select auth.uid()))
  );
create policy own_rows on public.submissions for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and exists (select 1 from public.classes c where c.id = class_id and c.owner_id = (select auth.uid()))
  );
create policy own_rows on public.timetable_cells for all to authenticated
  using (owner_id = (select auth.uid()))
  with check (
    owner_id = (select auth.uid())
    and (class_id is null
         or exists (select 1 from public.classes c where c.id = class_id and c.owner_id = (select auth.uid())))
  );

-- 로그인하지 않은 사용자(anon)에게는 아무 권한도 주지 않는다.
revoke all on public.classes, public.students, public.periods, public.timetable_cells,
              public.assignments, public.submissions from anon;
grant select, insert, update, delete on public.classes, public.students, public.periods,
              public.timetable_cells, public.assignments, public.submissions to authenticated;

-- ---------------------------------------------------------------------------
-- 제출현황 요약 뷰 (화면의 "제출 n / 전체")
-- security_invoker: 뷰도 호출한 선생님의 RLS를 그대로 따른다.
-- ---------------------------------------------------------------------------
create view public.assignment_progress with (security_invoker = true) as
select a.id as assignment_id,
       a.class_id,
       a.title,
       count(s.id) filter (where s.active)                              as total,
       count(sub.student_id) filter (where s.active)                    as submitted
from public.assignments a
left join public.students s on s.class_id = a.class_id
left join public.submissions sub on sub.assignment_id = a.id and sub.student_id = s.id
group by a.id, a.class_id, a.title;

grant select on public.assignment_progress to authenticated;
