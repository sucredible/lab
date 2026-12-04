-- 로컬 검증: 선생님 A와 B가 서로의 데이터를 볼 수도, 건드릴 수도 없는지 확인한다.
\set ON_ERROR_STOP on
\set A '''aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa'''
\set B '''bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb'''
insert into auth.users values (:A), (:B);

create or replace function pg_temp.expect_error(sql text, label text) returns void language plpgsql as $$
begin
  execute sql;
  raise exception 'FAIL: % 이(가) 허용됨', label;
exception when others then
  if sqlerrm like 'FAIL:%' then raise; end if;
  raise notice 'ok: % 차단 (%)', label, sqlerrm;
end $$;

-- 선생님 A로 로그인
set role authenticated;
select set_config('request.jwt.claim.sub', :A, false);
insert into classes (id, name) values ('11111111-0000-0000-0000-000000000001', '2-3');
insert into students (id, class_id, number, nickname) values
  ('22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', 1, '별'),
  ('22222222-0000-0000-0000-000000000002', '11111111-0000-0000-0000-000000000001', 2, '축구왕');
insert into assignments (id, class_id, title) values
  ('33333333-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001', '가정통신문 회신');
insert into submissions (assignment_id, student_id, class_id) values
  ('33333333-0000-0000-0000-000000000001', '22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-000000000001');
insert into periods (idx, label, start_time) values (0, '조회', '08:40'), (1, '1교시', '09:00');
insert into timetable_cells (period_idx, weekday, content, class_id) values (1, 0, '국어', '11111111-0000-0000-0000-000000000001');
select pg_temp.expect_error($$insert into students (class_id, number, nickname) values ('11111111-0000-0000-0000-000000000001', 3, '이름이너무길어서열두글자넘음')$$, '13자 별명');

do $$ begin
  assert (select submitted from assignment_progress) = 1, 'A의 제출 수';
  assert (select total from assignment_progress) = 2, 'A의 학생 수';
end $$;

-- 선생님 B로 로그인
select set_config('request.jwt.claim.sub', :B, false);
do $$ begin
  assert (select count(*) from classes) = 0, 'B에게 A의 반이 보임';
  assert (select count(*) from students) = 0, 'B에게 A의 학생이 보임';
  assert (select count(*) from submissions) = 0, 'B에게 A의 제출이 보임';
  assert (select count(*) from assignment_progress) = 0, 'B에게 A의 진행률이 보임';
  assert (select count(*) from timetable_cells) = 0, 'B에게 A의 시간표가 보임';
end $$;
update students set nickname = '해킹' where true;
delete from submissions where true;
select pg_temp.expect_error($$insert into students (class_id, number, nickname) values ('11111111-0000-0000-0000-000000000001', 9, 'x')$$, 'B가 A의 반에 학생 추가');
select pg_temp.expect_error($$insert into classes (owner_id, name) values ('aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa', '가짜')$$, 'B가 A 명의로 반 생성');

-- B의 반을 만들고, A의 학생을 B의 과제에 연결하려는 시도
insert into classes (id, name) values ('11111111-0000-0000-0000-00000000000b', 'B반');
insert into assignments (id, class_id, title) values ('33333333-0000-0000-0000-00000000000b', '11111111-0000-0000-0000-00000000000b', 'B과제');
select pg_temp.expect_error($$insert into submissions (assignment_id, student_id, class_id) values ('33333333-0000-0000-0000-00000000000b', '22222222-0000-0000-0000-000000000001', '11111111-0000-0000-0000-00000000000b')$$, '다른 반 학생을 과제에 연결');

-- 로그인하지 않은 사용자
reset role;
set role anon;
select pg_temp.expect_error($$select * from students$$, '비로그인 조회');

-- A로 돌아와서 B의 시도가 아무것도 바꾸지 못했는지 확인
reset role;
set role authenticated;
select set_config('request.jwt.claim.sub', :A, false);
do $$ begin
  assert (select count(*) from students where nickname = '해킹') = 0, 'B가 A의 별명을 바꿈';
  assert (select count(*) from submissions) = 1, 'B가 A의 제출을 지움';
end $$;

-- 반을 지우면 학생, 과제, 제출이 함께 지워진다
delete from classes where id = '11111111-0000-0000-0000-000000000001';
do $$ begin
  assert (select count(*) from students) = 0 and (select count(*) from submissions) = 0, 'cascade 삭제';
end $$;
\echo ALL RLS CHECKS PASSED
