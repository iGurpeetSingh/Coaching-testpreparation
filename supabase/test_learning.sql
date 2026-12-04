-- CI-only smoke test for the academic -> lesson -> student learning flow.
-- Runs after schema.sql and test.sql, against the local PostgreSQL service only.

-- Supabase Auth creates the account before the one-time invitation is accepted.
insert into auth.users(id, raw_user_meta_data)
values ('00000000-0000-0000-0000-000000000004', '{"full_name":"Test Student"}')
on conflict (id) do nothing;

set role authenticated;

do $learning_test_setup$
declare
  v_teacher_profile_id uuid;
  v_invite_code text;
  v_student_profile_id uuid := '30000000-0000-0000-0000-000000000003';
  v_course_id uuid := '40000000-0000-0000-0000-000000000001';
  v_subject_id uuid := '50000000-0000-0000-0000-000000000001';
  v_chapter_id uuid := '60000000-0000-0000-0000-000000000001';
  v_batch_id uuid := '70000000-0000-0000-0000-000000000001';
  v_lesson_id uuid := '80000000-0000-0000-0000-000000000001';
  v_institute_id uuid := '10000000-0000-0000-0000-000000000001';
begin
  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001', true);
  perform set_config('request.jwt.claim.email','admin-a@example.com', true);

  v_teacher_profile_id := public.activate_self_as_teacher(v_institute_id);
  if v_teacher_profile_id is null then
    raise exception 'Admin self teacher activation did not return a teacher profile';
  end if;

  insert into public.courses(id,v_institute_id,name,code,created_by)
  values(v_course_id,v_institute_id,'Learning Test Course','LEARN-TEST','00000000-0000-0000-0000-000000000001');

  insert into public.subjects(id,v_institute_id,v_course_id,name,code)
  values(v_subject_id,v_institute_id,v_course_id,'Science','SCI');

  insert into public.chapters(id,v_institute_id,v_subject_id,title,sequence_no)
  values(v_chapter_id,v_institute_id,v_subject_id,'Light - Reflection and Refraction',1);

  insert into public.batches(id,v_institute_id,v_course_id,name,code,status)
  values(v_batch_id,v_institute_id,v_course_id,'Science Test Batch','SCI-TEST','active');

  insert into public.students(id,v_institute_id,full_name,email,grade_label,status)
  values(v_student_profile_id,v_institute_id,'Test Student','student-a@example.com','Class 10','active');

  insert into public.batch_students(v_institute_id,v_batch_id,student_id,status)
  values(v_institute_id,v_batch_id,v_student_profile_id,'active');

  v_invite_code := public.create_student_invite(v_student_profile_id, 168);
  if v_invite_code is null or length(v_invite_code) < 32 then
    raise exception 'Student invitation code was not generated securely';
  end if;

  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004', true);
  perform set_config('request.jwt.claim.email','student-a@example.com', true);

  if public.accept_student_invite(v_invite_code) <> v_student_profile_id then
    raise exception 'Student invite did not link the student profile';
  end if;

  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000001', true);
  perform set_config('request.jwt.claim.email','admin-a@example.com', true);

  insert into public.lessons(
    id,v_institute_id,v_batch_id,v_subject_id,v_chapter_id,teacher_id,title,content_markdown,is_published,published_at
  )
  values(
    v_lesson_id,v_institute_id,v_batch_id,v_subject_id,v_chapter_id,'00000000-0000-0000-0000-000000000001',
    'Introduction to Reflection','Reflection is the bouncing back of light.\n\nThe angle of incidence equals the angle of reflection.',true,now()
  );

  perform set_config('request.jwt.claim.sub','00000000-0000-0000-0000-000000000004', true);
  perform set_config('request.jwt.claim.email','student-a@example.com', true);

  if not exists(select 1 from public.lessons where id = v_lesson_id and is_published = true) then
    raise exception 'Student cannot read a published lesson assigned to their active batch';
  end if;

  insert into public.lesson_progress(v_institute_id,v_lesson_id,student_id,status,progress_percent,last_paragraph)
  values(v_institute_id,v_lesson_id,v_student_profile_id,'in_progress',50,1)
  on conflict(v_lesson_id,student_id) do update
    set progress_percent = excluded.progress_percent,
        last_paragraph = excluded.last_paragraph,
        status = excluded.status,
        updated_at = now();

  if not exists(select 1 from public.lesson_progress lp where lp.v_lesson_id = v_lesson_id and lp.student_id = v_student_profile_id and lp.progress_percent = 50) then
    raise exception 'Student lesson progress was not saved';
  end if;
end;
$learning_test_setup$;

do $learning_objects_check$
begin
  if to_regclass('public.lesson_progress') is null then
    raise exception 'lesson_progress table is missing';
  end if;
  if to_regclass('public.student_invites') is null then
    raise exception 'student_invites table is missing';
  end if;
  if not exists (
    select 1 from information_schema.columns
    where table_schema='public' and table_name='lessons' and column_name='content_markdown'
  ) then
    raise exception 'Lesson content column is missing';
  end if;
end;
$learning_objects_check$;

reset role;
