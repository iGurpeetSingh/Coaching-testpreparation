-- ALIENS Learning Engine: courses -> subjects -> chapters -> lessons -> student progress.
-- Run after supabase/schema.sql. Safe to re-run.

begin;

alter table public.lessons
  add column if not exists chapter_id uuid references public.chapters(id) on delete set null,
  add column if not exists content_markdown text not null default '',
  add column if not exists video_url text,
  add column if not exists is_published boolean not null default false,
  add column if not exists published_at timestamptz;

create index if not exists lessons_chapter_idx on public.lessons(chapter_id);
create index if not exists lessons_batch_published_idx on public.lessons(batch_id, is_published, starts_at);

-- Students can only access published lessons assigned to their active batch.
drop policy if exists lessons_read_authorized on public.lessons;
create policy lessons_read_authorized on public.lessons
  for select to authenticated
  using (
    public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
    or (teacher_id = auth.uid() and public.has_institute_role(institute_id, array['teacher']))
    or (
      is_published = true
      and exists (
        select 1
        from public.batch_students bs
        join public.students s on s.id = bs.student_id
        where bs.batch_id = lessons.batch_id
          and s.user_id = auth.uid()
          and bs.status = 'active'
          and s.status = 'active'
      )
    )
  );

create table if not exists public.lesson_progress (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null default 'not_started'
    check (status in ('not_started','in_progress','completed')),
  progress_percent integer not null default 0 check (progress_percent between 0 and 100),
  last_paragraph integer not null default 0 check (last_paragraph >= 0),
  last_position_seconds integer not null default 0 check (last_position_seconds >= 0),
  started_at timestamptz,
  completed_at timestamptz,
  updated_at timestamptz not null default now(),
  unique (lesson_id, student_id)
);

create index if not exists lesson_progress_student_idx
  on public.lesson_progress(student_id, updated_at desc);

alter table public.lesson_progress enable row level security;

drop policy if exists lesson_progress_student_read on public.lesson_progress;
create policy lesson_progress_student_read on public.lesson_progress
  for select to authenticated
  using (
    exists (
      select 1 from public.students s
      where s.id = lesson_progress.student_id and (
        s.user_id = auth.uid()
        or public.has_institute_role(s.institute_id, array['platform_owner','institute_admin'])
        or exists (
          select 1 from public.batch_students bs
          join public.batch_teachers bt on bt.batch_id = bs.batch_id
          where bs.student_id = s.id and bs.status = 'active'
            and bt.teacher_user_id = auth.uid()
        )
      )
    )
  );

drop policy if exists lesson_progress_student_insert on public.lesson_progress;
create policy lesson_progress_student_insert on public.lesson_progress
  for insert to authenticated
  with check (
    exists (
      select 1 from public.students s
      join public.lessons l on l.id = lesson_id
      join public.batch_students bs on bs.student_id = s.id and bs.batch_id = l.batch_id
      where s.id = lesson_progress.student_id
        and s.user_id = auth.uid()
        and s.institute_id = lesson_progress.institute_id
        and l.id = lesson_progress.lesson_id
        and l.institute_id = lesson_progress.institute_id
        and l.is_published = true
        and bs.status = 'active'
    )
  );

drop policy if exists lesson_progress_student_update on public.lesson_progress;
create policy lesson_progress_student_update on public.lesson_progress
  for update to authenticated
  using (exists (
    select 1 from public.students s
    where s.id = lesson_progress.student_id and s.user_id = auth.uid()
  ))
  with check (exists (
    select 1 from public.students s
    where s.id = lesson_progress.student_id and s.user_id = auth.uid()
  ));

grant select, insert, update on public.lesson_progress to authenticated;

-- Admins can activate their own account as a Teacher for a small institute.
-- This lets an owner/admin author and test lessons without weakening lesson RLS.
create or replace function public.activate_self_as_teacher(_institute_id uuid)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $activate_self_as_teacher$
declare
  teacher_id uuid;
begin
  if auth.uid() is null then
    raise exception 'Sign in is required.' using errcode = '42501';
  end if;
  if not public.has_institute_role(_institute_id, array['platform_owner','institute_admin']) then
    raise exception 'Only an institute administrator can activate their own teacher profile.'
      using errcode = '42501';
  end if;

  insert into public.institute_memberships(institute_id, user_id, role_code, membership_status)
  values (_institute_id, auth.uid(), 'teacher', 'active')
  on conflict (user_id, institute_id, role_code)
  do update set membership_status = 'active';

  insert into public.teachers(institute_id, user_id, designation, status)
  values (_institute_id, auth.uid(), 'Teacher / Tutor', 'active')
  on conflict (institute_id, user_id)
  do update set status = 'active'
  returning id into teacher_id;

  return teacher_id;
end;
$activate_self_as_teacher$;

revoke all on function public.activate_self_as_teacher(uuid) from public, anon;
grant execute on function public.activate_self_as_teacher(uuid) to authenticated;

-- A one-time invitation code links a new Supabase Auth account to a student profile.
create table if not exists public.student_invites (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  email text not null,
  code_hash text not null unique,
  expires_at timestamptz not null,
  used_at timestamptz,
  created_by uuid not null references auth.users(id),
  created_at timestamptz not null default now()
);

create index if not exists student_invites_student_idx
  on public.student_invites(student_id, created_at desc);

alter table public.student_invites enable row level security;
grant select on public.student_invites to authenticated;

create or replace function public.create_student_invite(_student_id uuid, _expires_in_hours integer default 168)
returns text
language plpgsql
security definer
set search_path = public, auth
as $create_student_invite$
declare
  target_institute uuid;
  target_email text;
  raw_code text;
begin
  select institute_id, lower(trim(email))
    into target_institute, target_email
  from public.students where id = _student_id;

  if target_institute is null then
    raise exception 'Student profile was not found.' using errcode = 'P0002';
  end if;
  if not public.has_institute_role(target_institute, array['platform_owner','institute_admin']) then
    raise exception 'Only an institute administrator can invite a student.'
      using errcode = '42501';
  end if;
  if target_email is null or target_email = '' then
    raise exception 'Add the student email address before creating an invitation.'
      using errcode = '22023';
  end if;
  if _expires_in_hours < 1 or _expires_in_hours > 720 then
    raise exception 'Invitation expiry must be between 1 and 720 hours.'
      using errcode = '22023';
  end if;

  if exists (select 1 from public.students where id = _student_id and user_id is not null) then
    raise exception 'This student profile is already linked to a login account.'
      using errcode = '23505';
  end if;

  raw_code := encode(gen_random_bytes(24), 'hex');
  insert into public.student_invites(institute_id, student_id, email, code_hash, expires_at, created_by)
  values (target_institute, _student_id, target_email, encode(digest(raw_code, 'sha256'), 'hex'),
          now() + make_interval(hours => _expires_in_hours), auth.uid());

  return raw_code;
end;
$create_student_invite$;

create or replace function public.accept_student_invite(_invite_code text)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $accept_student_invite$
declare
  invitation public.student_invites%rowtype;
  current_email text;
begin
  if auth.uid() is null then
    raise exception 'Create your account or sign in before accepting a student invitation.'
      using errcode = '42501';
  end if;

  current_email := lower(trim(coalesce(current_setting('request.jwt.claim.email', true), '')));
  if current_email = '' then
    current_email := lower(trim(coalesce(current_setting('request.jwt.claims', true)::jsonb->>'email', '')));
  end if;
  select * into invitation
  from public.student_invites
  where code_hash = encode(digest(trim(coalesce(_invite_code, '')), 'sha256'), 'hex')
    and used_at is null
    and expires_at > now()
  for update;

  if invitation.id is null then
    raise exception 'Invitation code is invalid, expired or already used.'
      using errcode = '22023';
  end if;
  if current_email <> lower(invitation.email) then
    raise exception 'Sign up using the same email address that the institute invited.'
      using errcode = '42501';
  end if;

  insert into public.institute_memberships(institute_id, user_id, role_code, membership_status)
  values (invitation.institute_id, auth.uid(), 'student', 'active')
  on conflict (user_id, institute_id, role_code)
  do update set membership_status = 'active';

  update public.students
  set user_id = auth.uid(), email = current_email, status = 'active', updated_at = now()
  where id = invitation.student_id and user_id is null;

  if not found then
    raise exception 'Student profile is already linked to another login.'
      using errcode = '23505';
  end if;

  update public.student_invites set used_at = now() where id = invitation.id;
  return invitation.student_id;
end;
$accept_student_invite$;

revoke all on function public.create_student_invite(uuid, integer) from public, anon;
revoke all on function public.accept_student_invite(text) from public, anon;
grant execute on function public.create_student_invite(uuid, integer) to authenticated;
grant execute on function public.accept_student_invite(text) to authenticated;

commit;
