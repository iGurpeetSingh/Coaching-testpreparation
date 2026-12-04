-- ALIENS COMPANY — Unified Coaching ERP + AI Learning Platform
-- Initial Supabase schema. Run once in Supabase SQL Editor.
-- This migration is intentionally safe to re-run (CREATE IF NOT EXISTS / DROP POLICY IF EXISTS).
-- No platform owner is seeded here. The owner UID will be assigned separately by the project owner.

begin;

create extension if not exists pgcrypto;

-- ---------------------------------------------------------------------------
-- 1. Identity, tenant and role catalogue
-- ---------------------------------------------------------------------------

create table if not exists public.profiles (
  id uuid primary key references auth.users(id) on delete cascade,
  full_name text,
  phone text,
  avatar_url text,
  timezone text not null default 'Asia/Kolkata',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.institutes (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  slug text not null unique,
  status text not null default 'active' check (status in ('active','suspended','archived')),
  timezone text not null default 'Asia/Kolkata',
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.roles (
  code text primary key,
  name text not null,
  description text,
  is_system boolean not null default true
);

create table if not exists public.permissions (
  code text primary key,
  description text not null
);

create table if not exists public.role_permissions (
  role_code text not null references public.roles(code) on delete cascade,
  permission_code text not null references public.permissions(code) on delete cascade,
  primary key (role_code, permission_code)
);

create table if not exists public.institute_memberships (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid references public.institutes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  role_code text not null references public.roles(code),
  membership_status text not null default 'active' check (membership_status in ('active','invited','suspended')),
  created_at timestamptz not null default now(),
  unique (user_id, institute_id, role_code),
  constraint owner_is_global check (
    (role_code = 'platform_owner' and institute_id is null)
    or (role_code <> 'platform_owner' and institute_id is not null)
  )
);

create unique index if not exists institute_memberships_one_owner_role
  on public.institute_memberships(user_id)
  where role_code = 'platform_owner';

create index if not exists institute_memberships_user_idx on public.institute_memberships(user_id);
create index if not exists institute_memberships_institute_idx on public.institute_memberships(institute_id);

insert into public.roles (code, name, description) values
  ('platform_owner', 'Platform Owner / Super Admin', 'Global platform administration.'),
  ('institute_admin', 'Institute Admin', 'Manages one institute and its staff, learners and operations.'),
  ('admission_manager', 'Admission Manager', 'Manages admissions operations and counsellors.'),
  ('counsellor', 'Counsellor', 'Manages assigned enquiries and follow-ups.'),
  ('teacher', 'Teacher / Tutor', 'Manages assigned learners, lessons and homework.'),
  ('student', 'Student', 'Uses the learning workspace and assigned academic resources.'),
  ('parent', 'Parent / Guardian', 'Views linked children and approved updates.')
on conflict (code) do update set name = excluded.name, description = excluded.description;

insert into public.permissions (code, description) values
  ('institute.manage', 'Create and manage institute settings.'),
  ('members.manage', 'Invite and manage institute members.'),
  ('admissions.read', 'Read admissions records.'),
  ('admissions.write', 'Create and update admissions records.'),
  ('teaching.read', 'Read teaching records.'),
  ('teaching.write', 'Manage assigned teaching records.'),
  ('learning.read', 'Read assigned learning records.'),
  ('learning.write', 'Create and manage personal learning records.'),
  ('communications.use', 'Use authorized institute conversations.'),
  ('billing.read', 'Read approved billing records.'),
  ('billing.write', 'Manage billing records.'),
  ('reports.read', 'Read institute reports.'),
  ('files.manage', 'Manage authorized institute files.'),
  ('audit.read', 'Read audit log entries.')
on conflict (code) do nothing;

insert into public.role_permissions (role_code, permission_code)
select r.code, p.code
from public.roles r
cross join public.permissions p
where
  r.code = 'platform_owner'
  or (r.code = 'institute_admin' and p.code <> 'audit.read')
  or (r.code = 'admission_manager' and p.code in ('admissions.read','admissions.write','communications.use','files.manage','reports.read'))
  or (r.code = 'counsellor' and p.code in ('admissions.read','admissions.write','communications.use','files.manage'))
  or (r.code = 'teacher' and p.code in ('teaching.read','teaching.write','learning.read','communications.use','files.manage','reports.read'))
  or (r.code = 'student' and p.code in ('learning.read','learning.write','communications.use'))
  or (r.code = 'parent' and p.code in ('learning.read','communications.use'))
on conflict do nothing;

-- ---------------------------------------------------------------------------
-- 2. Academic foundation
-- ---------------------------------------------------------------------------

create table if not exists public.courses (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  name text not null,
  code text,
  description text,
  course_level text,
  duration_label text,
  status text not null default 'active' check (status in ('active','inactive','archived')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institute_id, code)
);

create table if not exists public.subjects (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  name text not null,
  code text,
  description text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institute_id, code)
);

create table if not exists public.chapters (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  subject_id uuid not null references public.subjects(id) on delete cascade,
  title text not null,
  sequence_no integer not null default 0,
  description text,
  created_at timestamptz not null default now()
);

create table if not exists public.batches (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  name text not null,
  code text,
  start_date date,
  end_date date,
  status text not null default 'active' check (status in ('active','upcoming','completed','archived')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institute_id, code)
);

-- ---------------------------------------------------------------------------
-- 3. AdmitCRM
-- ---------------------------------------------------------------------------

create table if not exists public.lead_sources (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  name text not null,
  source_type text not null default 'other',
  is_active boolean not null default true,
  created_at timestamptz not null default now(),
  unique (institute_id, name)
);

create table if not exists public.enquiries (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  enquiry_code text not null,
  student_name text not null,
  student_phone text,
  student_email text,
  parent_name text,
  parent_phone text,
  interested_course_id uuid references public.courses(id) on delete set null,
  source_id uuid references public.lead_sources(id) on delete set null,
  source_detail text,
  status text not null default 'new' check (status in ('new','contacted','qualified','demo_test','application','offer','admitted','not_interested','lost','on_hold','disqualified')),
  priority text not null default 'normal' check (priority in ('low','normal','high','urgent')),
  assigned_to uuid references auth.users(id) on delete set null,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institute_id, enquiry_code)
);

create table if not exists public.followups (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  assigned_to uuid references auth.users(id) on delete set null,
  due_at timestamptz not null,
  channel text not null default 'call' check (channel in ('call','whatsapp','email','meeting','other')),
  status text not null default 'pending' check (status in ('pending','completed','missed','cancelled')),
  outcome text,
  notes text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.counselling_sessions (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  counsellor_id uuid references auth.users(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled','completed','cancelled','rescheduled','no_show')),
  notes text,
  feedback text,
  created_at timestamptz not null default now()
);

create table if not exists public.demo_sessions (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  teacher_id uuid references auth.users(id) on delete set null,
  batch_id uuid references public.batches(id) on delete set null,
  starts_at timestamptz not null,
  ends_at timestamptz,
  status text not null default 'scheduled' check (status in ('scheduled','attended','cancelled','rescheduled','no_show')),
  feedback text,
  created_at timestamptz not null default now()
);

create table if not exists public.applications (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  enquiry_id uuid not null references public.enquiries(id) on delete cascade,
  application_code text not null,
  course_id uuid references public.courses(id) on delete set null,
  status text not null default 'submitted' check (status in ('draft','submitted','under_review','approved','rejected','withdrawn')),
  academic_details jsonb not null default '{}'::jsonb,
  submitted_at timestamptz,
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  review_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institute_id, application_code)
);

-- ---------------------------------------------------------------------------
-- 4. TutorDesk: people, teaching, attendance and homework
-- ---------------------------------------------------------------------------

create table if not exists public.teachers (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  employee_code text,
  designation text,
  bio text,
  status text not null default 'active' check (status in ('active','inactive','invited')),
  created_at timestamptz not null default now(),
  unique (institute_id, user_id),
  unique (institute_id, employee_code)
);

create table if not exists public.students (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  admission_enquiry_id uuid references public.enquiries(id) on delete set null,
  enrollment_code text,
  full_name text not null,
  date_of_birth date,
  grade_label text,
  email text,
  phone text,
  status text not null default 'active' check (status in ('active','inactive','graduated','withdrawn')),
  learning_profile jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institute_id, enrollment_code)
);

create unique index if not exists students_one_profile_per_user_institute
  on public.students(institute_id, user_id) where user_id is not null;

create table if not exists public.guardians (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  user_id uuid references auth.users(id) on delete set null,
  full_name text not null,
  email text,
  phone text,
  created_at timestamptz not null default now()
);

create table if not exists public.guardian_links (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  guardian_id uuid not null references public.guardians(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  relationship text,
  can_view_attendance boolean not null default true,
  can_view_progress boolean not null default true,
  can_view_fees boolean not null default false,
  consented_at timestamptz,
  created_at timestamptz not null default now(),
  unique (guardian_id, student_id)
);

create table if not exists public.consent_records (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  guardian_id uuid references public.guardians(id) on delete set null,
  consent_type text not null,
  status text not null default 'pending' check (status in ('pending','granted','revoked','declined')),
  recorded_at timestamptz not null default now(),
  notes text
);

create table if not exists public.batch_teachers (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  teacher_user_id uuid not null references auth.users(id) on delete cascade,
  created_at timestamptz not null default now(),
  unique (batch_id, teacher_user_id)
);

create table if not exists public.batch_students (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  batch_id uuid not null references public.batches(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  joined_at timestamptz not null default now(),
  status text not null default 'active' check (status in ('active','paused','completed','removed')),
  unique (batch_id, student_id)
);

create table if not exists public.lessons (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  batch_id uuid references public.batches(id) on delete set null,
  subject_id uuid references public.subjects(id) on delete set null,
  teacher_id uuid not null references auth.users(id) on delete restrict,
  title text not null,
  description text,
  objectives jsonb not null default '[]'::jsonb,
  starts_at timestamptz,
  duration_minutes integer check (duration_minutes is null or duration_minutes > 0),
  status text not null default 'planned' check (status in ('planned','in_progress','completed','cancelled')),
  materials jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.attendance (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  lesson_id uuid not null references public.lessons(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  status text not null check (status in ('present','absent','late','excused')),
  marked_by uuid references auth.users(id) on delete set null,
  marked_at timestamptz not null default now(),
  notes text,
  unique (lesson_id, student_id)
);

create table if not exists public.homework (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  batch_id uuid references public.batches(id) on delete cascade,
  lesson_id uuid references public.lessons(id) on delete set null,
  teacher_id uuid not null references auth.users(id) on delete restrict,
  title text not null,
  instructions text,
  due_at timestamptz,
  attachments jsonb not null default '[]'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.homework_submissions (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  homework_id uuid not null references public.homework(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  submitted_at timestamptz,
  content text,
  attachments jsonb not null default '[]'::jsonb,
  marks numeric(7,2),
  teacher_feedback text,
  status text not null default 'pending' check (status in ('pending','submitted','reviewed','resubmission_requested')),
  reviewed_by uuid references auth.users(id) on delete set null,
  reviewed_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (homework_id, student_id)
);

create table if not exists public.learning_goals (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  title text not null,
  description text,
  target_date date,
  status text not null default 'active' check (status in ('active','completed','paused','cancelled')),
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 5. DoubtDesk: questions, AI learning and student library
-- ---------------------------------------------------------------------------

create table if not exists public.doubts (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  subject_id uuid references public.subjects(id) on delete set null,
  chapter_id uuid references public.chapters(id) on delete set null,
  title text,
  question_text text not null,
  attachment_paths text[] not null default '{}',
  status text not null default 'open' check (status in ('open','ai_answered','teacher_answered','in_progress','resolved','reopened','archived')),
  visibility text not null default 'private' check (visibility in ('private','institute_community')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.doubt_answers (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  doubt_id uuid not null references public.doubts(id) on delete cascade,
  responder_id uuid references auth.users(id) on delete set null,
  responder_type text not null check (responder_type in ('ai','teacher','student')),
  answer_text text not null,
  is_verified boolean not null default false,
  helpful_count integer not null default 0 check (helpful_count >= 0),
  created_at timestamptz not null default now()
);

create table if not exists public.ai_conversations (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  title text,
  tutor_mode text not null default 'explain' check (tutor_mode in ('simple','detailed','step_by_step','hint','mistake_check','examples','revision','explain')),
  context jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table if not exists public.ai_messages (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  conversation_id uuid not null references public.ai_conversations(id) on delete cascade,
  sender_type text not null check (sender_type in ('student','assistant','teacher')),
  content text not null,
  attachments jsonb not null default '[]'::jsonb,
  token_usage jsonb,
  created_at timestamptz not null default now()
);

create table if not exists public.study_folders (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  name text not null,
  created_at timestamptz not null default now(),
  unique (student_id, name)
);

create table if not exists public.saved_explanations (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  folder_id uuid references public.study_folders(id) on delete set null,
  doubt_id uuid references public.doubts(id) on delete set null,
  title text not null,
  content text not null,
  created_at timestamptz not null default now()
);

create table if not exists public.flashcards (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  folder_id uuid references public.study_folders(id) on delete set null,
  front_text text not null,
  back_text text not null,
  next_review_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.review_history (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  item_type text not null,
  item_id uuid,
  result text,
  reviewed_at timestamptz not null default now()
);

create table if not exists public.community_contributions (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  doubt_id uuid not null references public.doubts(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete cascade,
  answer_text text not null,
  status text not null default 'submitted' check (status in ('submitted','approved','rejected','reported')),
  helpful_votes integer not null default 0 check (helpful_votes >= 0),
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 6. Shared communication, billing, files and audit
-- ---------------------------------------------------------------------------

create table if not exists public.conversations (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  conversation_type text not null check (conversation_type in ('admissions','teacher_student','parent_teacher','student_community','classroom','announcement','direct')),
  title text,
  created_by uuid references auth.users(id) on delete set null,
  created_at timestamptz not null default now()
);

create table if not exists public.conversation_members (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  joined_at timestamptz not null default now(),
  last_read_at timestamptz,
  unique (conversation_id, user_id)
);

create table if not exists public.messages (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  conversation_id uuid not null references public.conversations(id) on delete cascade,
  sender_id uuid not null references auth.users(id) on delete restrict,
  body text,
  attachment_paths text[] not null default '{}',
  edited_at timestamptz,
  deleted_at timestamptz,
  created_at timestamptz not null default now(),
  constraint message_has_content check (coalesce(length(trim(body)), 0) > 0 or cardinality(attachment_paths) > 0)
);

create table if not exists public.notifications (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid references public.institutes(id) on delete cascade,
  user_id uuid not null references auth.users(id) on delete cascade,
  title text not null,
  body text,
  category text not null default 'general',
  action_url text,
  read_at timestamptz,
  created_at timestamptz not null default now()
);

create table if not exists public.fee_plans (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  course_id uuid references public.courses(id) on delete set null,
  name text not null,
  amount numeric(12,2) not null check (amount >= 0),
  currency text not null default 'INR',
  billing_period text not null default 'one_time' check (billing_period in ('one_time','monthly','quarterly','yearly')),
  is_active boolean not null default true,
  created_at timestamptz not null default now()
);

create table if not exists public.invoices (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  student_id uuid not null references public.students(id) on delete restrict,
  fee_plan_id uuid references public.fee_plans(id) on delete set null,
  invoice_code text not null,
  amount numeric(12,2) not null check (amount >= 0),
  amount_paid numeric(12,2) not null default 0 check (amount_paid >= 0),
  currency text not null default 'INR',
  due_at date,
  status text not null default 'pending' check (status in ('pending','part_paid','paid','overdue','cancelled')),
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (institute_id, invoice_code),
  constraint invoice_paid_not_more_than_total check (amount_paid <= amount)
);

create table if not exists public.payments (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  invoice_id uuid not null references public.invoices(id) on delete restrict,
  amount numeric(12,2) not null check (amount > 0),
  currency text not null default 'INR',
  payment_method text not null default 'offline',
  reference text,
  status text not null default 'recorded' check (status in ('initiated','recorded','failed','refunded')),
  received_at timestamptz not null default now(),
  recorded_by uuid references auth.users(id) on delete set null
);

create table if not exists public.file_metadata (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid not null references public.institutes(id) on delete cascade,
  uploaded_by uuid not null references auth.users(id) on delete restrict,
  bucket_name text not null,
  object_path text not null,
  original_name text not null,
  mime_type text,
  size_bytes bigint check (size_bytes is null or size_bytes >= 0),
  visibility text not null default 'private' check (visibility in ('private','institute')),
  created_at timestamptz not null default now(),
  unique (bucket_name, object_path)
);

create table if not exists public.audit_logs (
  id uuid primary key default gen_random_uuid(),
  institute_id uuid references public.institutes(id) on delete cascade,
  actor_id uuid references auth.users(id) on delete set null,
  action text not null,
  resource_type text not null,
  resource_id uuid,
  details jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

-- ---------------------------------------------------------------------------
-- 7. Indexes
-- ---------------------------------------------------------------------------

create index if not exists enquiries_institute_status_idx on public.enquiries(institute_id, status, created_at desc);
create index if not exists enquiries_assigned_idx on public.enquiries(assigned_to, status);
create index if not exists followups_due_idx on public.followups(institute_id, due_at, status);
create index if not exists applications_enquiry_idx on public.applications(enquiry_id);
create index if not exists students_institute_idx on public.students(institute_id, status);
create index if not exists students_user_idx on public.students(user_id);
create index if not exists batches_institute_status_idx on public.batches(institute_id, status);
create index if not exists batch_students_student_idx on public.batch_students(student_id, status);
create index if not exists batch_teachers_user_idx on public.batch_teachers(teacher_user_id);
create index if not exists lessons_teacher_date_idx on public.lessons(teacher_id, starts_at);
create index if not exists attendance_student_idx on public.attendance(student_id, marked_at desc);
create index if not exists homework_due_idx on public.homework(institute_id, due_at);
create index if not exists doubts_student_idx on public.doubts(student_id, created_at desc);
create index if not exists ai_messages_conversation_idx on public.ai_messages(conversation_id, created_at);
create index if not exists messages_conversation_idx on public.messages(conversation_id, created_at);
create index if not exists conversation_members_user_idx on public.conversation_members(user_id);
create index if not exists notifications_user_unread_idx on public.notifications(user_id, created_at desc) where read_at is null;
create index if not exists invoices_student_idx on public.invoices(student_id, due_at);
create index if not exists payments_invoice_idx on public.payments(invoice_id, received_at desc);
create index if not exists audit_logs_institute_idx on public.audit_logs(institute_id, created_at desc);

-- ---------------------------------------------------------------------------
-- 8. Security helper functions
-- ---------------------------------------------------------------------------

create or replace function public.is_platform_owner()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.institute_memberships m
    where m.user_id = auth.uid()
      and m.role_code = 'platform_owner'
      and m.institute_id is null
      and m.membership_status = 'active'
  );
$$;

create or replace function public.has_institute_role(_institute_id uuid, _roles text[] default null)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select public.is_platform_owner() or exists (
    select 1 from public.institute_memberships m
    where m.user_id = auth.uid()
      and m.institute_id = _institute_id
      and m.membership_status = 'active'
      and (_roles is null or m.role_code = any(_roles))
  );
$$;

create or replace function public.can_access_student(_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1
    from public.students s
    where s.id = _student_id
      and (
        s.user_id = auth.uid()
        or public.has_institute_role(s.institute_id, array['platform_owner','institute_admin'])
        or exists (
          select 1 from public.batch_students bs
          join public.batch_teachers bt on bt.batch_id = bs.batch_id
          where bs.student_id = s.id
            and bs.status = 'active'
            and bt.teacher_user_id = auth.uid()
        )
        or exists (
          select 1 from public.guardian_links gl
          join public.guardians g on g.id = gl.guardian_id
          where gl.student_id = s.id and g.user_id = auth.uid()
        )
      )
  );
$$;

create or replace function public.can_view_student_fees(_student_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $can_view_student_fees$
  select exists (
    select 1 from public.students s
    where s.id = _student_id
      and (
        public.has_institute_role(s.institute_id, array['platform_owner','institute_admin'])
        or s.user_id = auth.uid()
        or exists (
          select 1 from public.guardian_links gl
          join public.guardians g on g.id = gl.guardian_id
          where gl.student_id = s.id
            and g.user_id = auth.uid()
            and gl.can_view_fees = true
        )
      )
  );
$can_view_student_fees$;
create or replace function public.can_access_enquiry(_enquiry_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.enquiries e
    where e.id = _enquiry_id
      and (
        public.has_institute_role(e.institute_id, array['platform_owner','institute_admin','admission_manager'])
        or (e.assigned_to = auth.uid() and public.has_institute_role(e.institute_id, array['counsellor']))
      )
  );
$$;

create or replace function public.can_access_conversation(_conversation_id uuid)
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.conversation_members cm
    where cm.conversation_id = _conversation_id and cm.user_id = auth.uid()
  ) or exists (
    select 1 from public.conversations c
    where c.id = _conversation_id
      and public.has_institute_role(c.institute_id, array['platform_owner','institute_admin'])
  );
$$;

create or replace function public.health_check()
returns jsonb
language sql
stable
security definer
set search_path = public
as $health_check$
  select jsonb_build_object('ok', true, 'service', 'aliens-coaching-platform', 'database', 'connected');
$health_check$;
-- Prevent cross-institute foreign-key links even when a caller supplies a valid
-- UUID belonging to a different institute. RLS and these checks work together.
create or replace function public.assert_same_institute(_table_name text, _record_id uuid, _institute_id uuid)
returns void
language plpgsql
security definer
set search_path = public
as $assert_same_institute$
declare
  parent_institute uuid;
begin
  if _record_id is null then
    return;
  end if;

  execute format('select institute_id from public.%I where id = $1', _table_name)
    into parent_institute
    using _record_id;

  if parent_institute is null or parent_institute <> _institute_id then
    raise exception 'Linked record must belong to the same institute.'
      using errcode = '23514';
  end if;
end;
$assert_same_institute$;
create or replace function public.validate_institute_relationships()
returns trigger
language plpgsql
security definer
set search_path = public
as $validate_institute_relationships$
begin
  case tg_table_name
    when 'subjects' then
      perform public.assert_same_institute('courses', new.course_id, new.institute_id);
    when 'chapters' then
      perform public.assert_same_institute('subjects', new.subject_id, new.institute_id);
    when 'batches' then
      perform public.assert_same_institute('courses', new.course_id, new.institute_id);
    when 'lead_sources' then
      null;
    when 'enquiries' then
      perform public.assert_same_institute('courses', new.interested_course_id, new.institute_id);
      perform public.assert_same_institute('lead_sources', new.source_id, new.institute_id);
      if new.assigned_to is not null and not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.assigned_to and m.institute_id = new.institute_id
          and m.role_code in ('counsellor','admission_manager','institute_admin')
          and m.membership_status = 'active'
      ) then
        raise exception 'Lead assignee must have an active admissions membership in this institute.'
          using errcode = '23514';
      end if;
    when 'followups' then
      perform public.assert_same_institute('enquiries', new.enquiry_id, new.institute_id);
      if new.assigned_to is not null and not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.assigned_to and m.institute_id = new.institute_id
          and m.role_code in ('counsellor','admission_manager','institute_admin')
          and m.membership_status = 'active'
      ) then
        raise exception 'Follow-up assignee must have an active admissions membership in this institute.'
          using errcode = '23514';
      end if;
    when 'counselling_sessions' then
      perform public.assert_same_institute('enquiries', new.enquiry_id, new.institute_id);
      if new.counsellor_id is not null and not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.counsellor_id and m.institute_id = new.institute_id
          and m.role_code in ('counsellor','admission_manager','institute_admin')
          and m.membership_status = 'active'
      ) then
        raise exception 'Counsellor must have an active admissions membership in this institute.'
          using errcode = '23514';
      end if;
    when 'demo_sessions' then
      perform public.assert_same_institute('enquiries', new.enquiry_id, new.institute_id);
      perform public.assert_same_institute('batches', new.batch_id, new.institute_id);
      if new.teacher_id is not null and not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.teacher_id and m.institute_id = new.institute_id
          and m.role_code = 'teacher' and m.membership_status = 'active'
      ) then
        raise exception 'Demo teacher must have an active teacher membership in this institute.'
          using errcode = '23514';
      end if;
    when 'applications' then
      perform public.assert_same_institute('enquiries', new.enquiry_id, new.institute_id);
      perform public.assert_same_institute('courses', new.course_id, new.institute_id);
      if new.reviewed_by is not null and not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.reviewed_by and m.institute_id = new.institute_id
          and m.role_code in ('institute_admin','admission_manager') and m.membership_status = 'active'
      ) then
        raise exception 'Application reviewer must have an active admissions management role in this institute.'
          using errcode = '23514';
      end if;
    when 'students' then
      perform public.assert_same_institute('enquiries', new.admission_enquiry_id, new.institute_id);
      if new.user_id is not null and not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.user_id and m.institute_id = new.institute_id
          and m.role_code = 'student' and m.membership_status = 'active'
      ) then
        raise exception 'Student account must have an active student membership in this institute.'
          using errcode = '23514';
      end if;
    when 'teachers' then
      if not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.user_id and m.institute_id = new.institute_id
          and m.role_code = 'teacher' and m.membership_status = 'active'
      ) then
        raise exception 'Teacher account must have an active teacher membership in this institute.'
          using errcode = '23514';
      end if;
    when 'guardians' then
      if new.user_id is not null and not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.user_id and m.institute_id = new.institute_id
          and m.role_code = 'parent' and m.membership_status = 'active'
      ) then
        raise exception 'Guardian account must have an active parent membership in this institute.'
          using errcode = '23514';
      end if;
    when 'guardian_links' then
      perform public.assert_same_institute('guardians', new.guardian_id, new.institute_id);
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
    when 'consent_records' then
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
      perform public.assert_same_institute('guardians', new.guardian_id, new.institute_id);
    when 'batch_teachers' then
      perform public.assert_same_institute('batches', new.batch_id, new.institute_id);
      if not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.teacher_user_id and m.institute_id = new.institute_id
          and m.role_code = 'teacher' and m.membership_status = 'active'
      ) then
        raise exception 'Batch teacher must have an active teacher membership in this institute.'
          using errcode = '23514';
      end if;
    when 'batch_students' then
      perform public.assert_same_institute('batches', new.batch_id, new.institute_id);
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
    when 'lessons' then
      perform public.assert_same_institute('batches', new.batch_id, new.institute_id);
      perform public.assert_same_institute('subjects', new.subject_id, new.institute_id);
      if not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.teacher_id and m.institute_id = new.institute_id
          and m.role_code = 'teacher' and m.membership_status = 'active'
      ) then
        raise exception 'Lesson teacher must have an active teacher membership in this institute.'
          using errcode = '23514';
      end if;
    when 'attendance' then
      perform public.assert_same_institute('lessons', new.lesson_id, new.institute_id);
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
    when 'homework' then
      perform public.assert_same_institute('batches', new.batch_id, new.institute_id);
      perform public.assert_same_institute('lessons', new.lesson_id, new.institute_id);
      if not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.teacher_id and m.institute_id = new.institute_id
          and m.role_code = 'teacher' and m.membership_status = 'active'
      ) then
        raise exception 'Homework teacher must have an active teacher membership in this institute.'
          using errcode = '23514';
      end if;
    when 'homework_submissions' then
      perform public.assert_same_institute('homework', new.homework_id, new.institute_id);
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
    when 'learning_goals' then
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
    when 'doubts' then
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
      perform public.assert_same_institute('subjects', new.subject_id, new.institute_id);
      perform public.assert_same_institute('chapters', new.chapter_id, new.institute_id);
    when 'doubt_answers' then
      perform public.assert_same_institute('doubts', new.doubt_id, new.institute_id);
    when 'ai_conversations' then
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
    when 'ai_messages' then
      perform public.assert_same_institute('ai_conversations', new.conversation_id, new.institute_id);
    when 'study_folders' then
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
    when 'saved_explanations' then
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
      perform public.assert_same_institute('study_folders', new.folder_id, new.institute_id);
      perform public.assert_same_institute('doubts', new.doubt_id, new.institute_id);
    when 'flashcards' then
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
      perform public.assert_same_institute('study_folders', new.folder_id, new.institute_id);
    when 'review_history' then
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
    when 'community_contributions' then
      perform public.assert_same_institute('doubts', new.doubt_id, new.institute_id);
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
      if not exists (
        select 1 from public.doubts d
        where d.id = new.doubt_id and d.institute_id = new.institute_id
          and d.visibility = 'institute_community'
      ) then
        raise exception 'Community contributions can only be attached to community-visible doubts.'
          using errcode = '23514';
      end if;
    when 'conversation_members' then
      perform public.assert_same_institute('conversations', new.conversation_id, new.institute_id);
      if not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.user_id and m.institute_id = new.institute_id
          and m.membership_status = 'active'
      ) and not public.is_platform_owner() then
        raise exception 'Conversation member must have an active membership in this institute.'
          using errcode = '23514';
      end if;
    when 'messages' then
      perform public.assert_same_institute('conversations', new.conversation_id, new.institute_id);
      if not exists (
        select 1 from public.institute_memberships m
        where m.user_id = new.sender_id and m.institute_id = new.institute_id
          and m.membership_status = 'active'
      ) and not public.is_platform_owner() then
        raise exception 'Message sender must have an active membership in this institute.'
          using errcode = '23514';
      end if;
    when 'invoices' then
      perform public.assert_same_institute('students', new.student_id, new.institute_id);
      perform public.assert_same_institute('fee_plans', new.fee_plan_id, new.institute_id);
    when 'payments' then
      perform public.assert_same_institute('invoices', new.invoice_id, new.institute_id);
    else
      null;
  end case;

  return new;
end;
$validate_institute_relationships$;
revoke all on function public.assert_same_institute(text, uuid, uuid) from public, anon, authenticated;
revoke all on function public.validate_institute_relationships() from public, anon, authenticated;

do $trigger_setup$
declare
  table_name text;
begin
  foreach table_name in array array[
    'subjects','chapters','batches','enquiries','followups','counselling_sessions',
    'demo_sessions','applications','teachers','students','guardians','guardian_links',
    'consent_records','batch_teachers','batch_students','lessons','attendance',
    'homework','homework_submissions','learning_goals','doubts','doubt_answers',
    'ai_conversations','ai_messages','study_folders','saved_explanations','flashcards',
    'review_history','community_contributions','conversation_members','messages',
    'invoices','payments'
  ]
  loop
    execute format('drop trigger if exists validate_institute_links on public.%I', table_name);
    execute format(
      'create trigger validate_institute_links before insert or update on public.%I for each row execute procedure public.validate_institute_relationships()',
      table_name
    );
  end loop;
end;
$trigger_setup$;

revoke all on function public.is_platform_owner() from public;
revoke all on function public.has_institute_role(uuid, text[]) from public;
revoke all on function public.can_access_student(uuid) from public;
revoke all on function public.can_access_enquiry(uuid) from public;
revoke all on function public.can_view_student_fees(uuid) from public;
revoke all on function public.can_access_conversation(uuid) from public;
revoke all on function public.health_check() from public;
grant execute on function public.is_platform_owner() to authenticated;
grant execute on function public.has_institute_role(uuid, text[]) to authenticated;
grant execute on function public.can_access_student(uuid) to authenticated;
grant execute on function public.can_access_enquiry(uuid) to authenticated;
grant execute on function public.can_view_student_fees(uuid) to authenticated;
grant execute on function public.can_access_conversation(uuid) to authenticated;
grant execute on function public.health_check() to anon, authenticated;

-- ---------------------------------------------------------------------------
-- 9. Profile bootstrap and timestamps
-- ---------------------------------------------------------------------------

create or replace function public.handle_new_user()
returns trigger
language plpgsql
security definer
set search_path = public
as $$
begin
  insert into public.profiles (id, full_name)
  values (
    new.id,
    nullif(trim(coalesce(new.raw_user_meta_data ->> 'full_name', new.raw_user_meta_data ->> 'name', '')), '')
  )
  on conflict (id) do nothing;
  return new;
end;
$$;

drop trigger if exists on_auth_user_created on auth.users;
create trigger on_auth_user_created
  after insert on auth.users
  for each row execute procedure public.handle_new_user();

-- Backfill profiles for accounts that may have been created before this schema
-- was applied, so a pre-existing Auth user is not left without a profile row.
insert into public.profiles (id, full_name)
select
  u.id,
  nullif(trim(coalesce(u.raw_user_meta_data ->> 'full_name', u.raw_user_meta_data ->> 'name', '')), '')
from auth.users u
on conflict (id) do nothing;

create or replace function public.set_updated_at()
returns trigger
language plpgsql
set search_path = public
as $set_updated_at$
begin
  new.updated_at = now();
  return new;
end;
$set_updated_at$;
revoke all on function public.set_updated_at() from public, anon, authenticated;

do $$
declare
  table_name text;
begin
  foreach table_name in array array[
    'profiles','institutes','courses','subjects','batches','enquiries','followups',
    'applications','students','lessons','homework','homework_submissions',
    'learning_goals','doubts','ai_conversations','invoices'
  ]
  loop
    execute format('drop trigger if exists set_updated_at on public.%I', table_name);
    execute format(
      'create trigger set_updated_at before update on public.%I for each row execute procedure public.set_updated_at()',
      table_name
    );
  end loop;
end;
$$;

-- ---------------------------------------------------------------------------
-- 10. Row Level Security
-- ---------------------------------------------------------------------------

alter table public.profiles enable row level security;
alter table public.institutes enable row level security;
alter table public.roles enable row level security;
alter table public.permissions enable row level security;
alter table public.role_permissions enable row level security;
alter table public.institute_memberships enable row level security;

alter table public.courses enable row level security;
alter table public.subjects enable row level security;
alter table public.chapters enable row level security;
alter table public.batches enable row level security;

alter table public.lead_sources enable row level security;
alter table public.enquiries enable row level security;
alter table public.followups enable row level security;
alter table public.counselling_sessions enable row level security;
alter table public.demo_sessions enable row level security;
alter table public.applications enable row level security;

alter table public.teachers enable row level security;
alter table public.students enable row level security;
alter table public.guardians enable row level security;
alter table public.guardian_links enable row level security;
alter table public.consent_records enable row level security;
alter table public.batch_teachers enable row level security;
alter table public.batch_students enable row level security;
alter table public.lessons enable row level security;
alter table public.attendance enable row level security;
alter table public.homework enable row level security;
alter table public.homework_submissions enable row level security;
alter table public.learning_goals enable row level security;

alter table public.doubts enable row level security;
alter table public.doubt_answers enable row level security;
alter table public.ai_conversations enable row level security;
alter table public.ai_messages enable row level security;
alter table public.study_folders enable row level security;
alter table public.saved_explanations enable row level security;
alter table public.flashcards enable row level security;
alter table public.review_history enable row level security;
alter table public.community_contributions enable row level security;

alter table public.conversations enable row level security;
alter table public.conversation_members enable row level security;
alter table public.messages enable row level security;
alter table public.notifications enable row level security;
alter table public.fee_plans enable row level security;
alter table public.invoices enable row level security;
alter table public.payments enable row level security;
alter table public.file_metadata enable row level security;
alter table public.audit_logs enable row level security;

-- Identity
drop policy if exists profiles_select_self_or_owner on public.profiles;
create policy profiles_select_self_or_owner on public.profiles
  for select to authenticated using (id = auth.uid() or public.is_platform_owner());
drop policy if exists profiles_update_self on public.profiles;
create policy profiles_update_self on public.profiles
  for update to authenticated using (id = auth.uid()) with check (id = auth.uid());

drop policy if exists institutes_select_member on public.institutes;
create policy institutes_select_member on public.institutes
  for select to authenticated using (public.has_institute_role(id, null));
drop policy if exists institutes_owner_insert on public.institutes;
create policy institutes_owner_insert on public.institutes
  for insert to authenticated with check (public.is_platform_owner());
drop policy if exists institutes_admin_update on public.institutes;
create policy institutes_admin_update on public.institutes
  for update to authenticated using (public.has_institute_role(id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(id, array['platform_owner','institute_admin']));
drop policy if exists institutes_owner_delete on public.institutes;
create policy institutes_owner_delete on public.institutes
  for delete to authenticated using (public.is_platform_owner());

drop policy if exists memberships_select_self_or_admin on public.institute_memberships;
create policy memberships_select_self_or_admin on public.institute_memberships
  for select to authenticated using (
    user_id = auth.uid()
    or public.is_platform_owner()
    or (institute_id is not null and public.has_institute_role(institute_id, array['institute_admin']))
  );
drop policy if exists memberships_owner_insert on public.institute_memberships;
create policy memberships_owner_insert on public.institute_memberships
  for insert to authenticated with check (
    public.is_platform_owner()
    or (
      role_code <> 'platform_owner'
      and institute_id is not null
      and public.has_institute_role(institute_id, array['institute_admin'])
    )
  );
drop policy if exists memberships_admin_update on public.institute_memberships;
create policy memberships_admin_update on public.institute_memberships
  for update to authenticated using (
    public.is_platform_owner()
    or (role_code <> 'platform_owner' and public.has_institute_role(institute_id, array['institute_admin']))
  ) with check (
    public.is_platform_owner()
    or (role_code <> 'platform_owner' and public.has_institute_role(institute_id, array['institute_admin']))
  );
drop policy if exists memberships_admin_delete on public.institute_memberships;
create policy memberships_admin_delete on public.institute_memberships
  for delete to authenticated using (
    public.is_platform_owner()
    or (role_code <> 'platform_owner' and public.has_institute_role(institute_id, array['institute_admin']))
  );

drop policy if exists roles_read_authenticated on public.roles;
create policy roles_read_authenticated on public.roles for select to authenticated using (true);
drop policy if exists permissions_read_authenticated on public.permissions;
create policy permissions_read_authenticated on public.permissions for select to authenticated using (true);
drop policy if exists role_permissions_read_authenticated on public.role_permissions;
create policy role_permissions_read_authenticated on public.role_permissions for select to authenticated using (true);

-- Shared academic catalogue: institute members can read; admins/teachers maintain.
do $$
declare
  table_name text;
begin
  foreach table_name in array array['courses','subjects','chapters','batches']
  loop
    execute format('drop policy if exists institute_member_read on public.%I', table_name);
    execute format('create policy institute_member_read on public.%I for select to authenticated using (public.has_institute_role(institute_id, null))', table_name);
    execute format('drop policy if exists institute_admin_teacher_write on public.%I', table_name);
    execute format(
      'create policy institute_admin_teacher_write on public.%I for all to authenticated using (public.has_institute_role(institute_id, array[''platform_owner'',''institute_admin'',''teacher''])) with check (public.has_institute_role(institute_id, array[''platform_owner'',''institute_admin'',''teacher'']))',
      table_name
    );
  end loop;
end;
$$;

-- Lead sources can be read by institute members and maintained by admissions managers.
drop policy if exists lead_sources_member_read on public.lead_sources;
create policy lead_sources_member_read on public.lead_sources for select to authenticated
  using (public.has_institute_role(institute_id, null));
drop policy if exists lead_sources_admissions_write on public.lead_sources;
create policy lead_sources_admissions_write on public.lead_sources for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']));

-- Fee plans are visible to institute members; only admins maintain them.
drop policy if exists fee_plans_member_read on public.fee_plans;
create policy fee_plans_member_read on public.fee_plans for select to authenticated
  using (public.has_institute_role(institute_id, null));
drop policy if exists fee_plans_admin_write on public.fee_plans;
create policy fee_plans_admin_write on public.fee_plans for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

-- AdmitCRM
drop policy if exists enquiries_read_assigned on public.enquiries;
create policy enquiries_read_assigned on public.enquiries for select to authenticated
  using (
    public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager'])
    or (assigned_to = auth.uid() and public.has_institute_role(institute_id, array['counsellor']))
  );
drop policy if exists enquiries_insert_admissions on public.enquiries;
create policy enquiries_insert_admissions on public.enquiries for insert to authenticated
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager','counsellor']));
drop policy if exists enquiries_update_assigned on public.enquiries;
create policy enquiries_update_assigned on public.enquiries for update to authenticated
  using (
    public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager'])
    or (assigned_to = auth.uid() and public.has_institute_role(institute_id, array['counsellor']))
  )
  with check (
    public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager'])
    or (assigned_to = auth.uid() and public.has_institute_role(institute_id, array['counsellor']))
  );
drop policy if exists enquiries_delete_admin on public.enquiries;
create policy enquiries_delete_admin on public.enquiries for delete to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists followups_read_assigned on public.followups;
create policy followups_read_assigned on public.followups for select to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or assigned_to = auth.uid());
drop policy if exists followups_write_assigned on public.followups;
create policy followups_write_assigned on public.followups for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or assigned_to = auth.uid())
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager','counsellor']) and (assigned_to = auth.uid() or public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager'])));

drop policy if exists counselling_read on public.counselling_sessions;
create policy counselling_read on public.counselling_sessions for select to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or counsellor_id = auth.uid());
drop policy if exists counselling_write on public.counselling_sessions;
create policy counselling_write on public.counselling_sessions for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or (counsellor_id = auth.uid() and public.has_institute_role(institute_id, array['counsellor'])))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or (counsellor_id = auth.uid() and public.has_institute_role(institute_id, array['counsellor'])));

drop policy if exists demos_read on public.demo_sessions;
create policy demos_read on public.demo_sessions for select to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or (teacher_id = auth.uid() and public.has_institute_role(institute_id, array['teacher'])));
drop policy if exists demos_write on public.demo_sessions;
create policy demos_write on public.demo_sessions for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or (teacher_id = auth.uid() and public.has_institute_role(institute_id, array['teacher'])))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or (teacher_id = auth.uid() and public.has_institute_role(institute_id, array['teacher'])));

drop policy if exists applications_read on public.applications;
create policy applications_read on public.applications for select to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or public.can_access_enquiry(enquiry_id));
drop policy if exists applications_write on public.applications;
create policy applications_write on public.applications for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or public.can_access_enquiry(enquiry_id))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']) or public.can_access_enquiry(enquiry_id));

-- TutorDesk: student can read their own row; admin and assigned teacher can read/manage it.
drop policy if exists students_read_authorized on public.students;
create policy students_read_authorized on public.students for select to authenticated
  using (public.can_access_student(id));
drop policy if exists students_admin_insert on public.students;
create policy students_admin_insert on public.students for insert to authenticated
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']));
drop policy if exists students_admin_update on public.students;
create policy students_admin_update on public.students for update to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']));
drop policy if exists students_admin_delete on public.students;
create policy students_admin_delete on public.students for delete to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists teachers_read_self_or_admin on public.teachers;
create policy teachers_read_self_or_admin on public.teachers for select to authenticated
  using (user_id = auth.uid() or public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']));
drop policy if exists teachers_admin_write on public.teachers;
create policy teachers_admin_write on public.teachers for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists guardians_read_linked_or_admin on public.guardians;
create policy guardians_read_linked_or_admin on public.guardians for select to authenticated
  using (
    user_id = auth.uid()
    or public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
    or exists (select 1 from public.guardian_links gl where gl.guardian_id = id and public.can_access_student(gl.student_id))
  );
drop policy if exists guardians_admin_write on public.guardians;
create policy guardians_admin_write on public.guardians for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists guardian_links_read_related on public.guardian_links;
create policy guardian_links_read_related on public.guardian_links for select to authenticated
  using (public.can_access_student(student_id) or exists (select 1 from public.guardians g where g.id = guardian_id and g.user_id = auth.uid()));
drop policy if exists guardian_links_admin_write on public.guardian_links;
create policy guardian_links_admin_write on public.guardian_links for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists consent_read_related on public.consent_records;
create policy consent_read_related on public.consent_records for select to authenticated
  using (public.can_access_student(student_id));
drop policy if exists consent_admin_write on public.consent_records;
create policy consent_admin_write on public.consent_records for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists batch_teachers_read on public.batch_teachers;
create policy batch_teachers_read on public.batch_teachers for select to authenticated
  using (teacher_user_id = auth.uid() or public.has_institute_role(institute_id, array['platform_owner','institute_admin','teacher']));
drop policy if exists batch_teachers_admin_write on public.batch_teachers;
create policy batch_teachers_admin_write on public.batch_teachers for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists batch_students_read on public.batch_students;
create policy batch_students_read on public.batch_students for select to authenticated
  using (public.can_access_student(student_id));
drop policy if exists batch_students_admin_write on public.batch_students;
create policy batch_students_admin_write on public.batch_students for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','admission_manager']));

drop policy if exists lessons_read_authorized on public.lessons;
create policy lessons_read_authorized on public.lessons for select to authenticated
  using (
    (teacher_id = auth.uid() and public.has_institute_role(institute_id, array['teacher']))
    or public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
    or exists (
      select 1 from public.batch_students bs
      join public.students s on s.id = bs.student_id
      where bs.batch_id = lessons.batch_id and s.user_id = auth.uid() and bs.status = 'active'
    )
  );
drop policy if exists lessons_teacher_write on public.lessons;
create policy lessons_teacher_write on public.lessons for all to authenticated
  using ((teacher_id = auth.uid() and public.has_institute_role(institute_id, array['teacher'])) or public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (
    public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
    or (teacher_id = auth.uid() and public.has_institute_role(institute_id, array['teacher']))
  );

drop policy if exists attendance_read_authorized on public.attendance;
create policy attendance_read_authorized on public.attendance for select to authenticated
  using (
    public.can_access_student(student_id)
    or public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
  );
drop policy if exists attendance_teacher_write on public.attendance;
create policy attendance_teacher_write on public.attendance for all to authenticated
  using (
    public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
    or exists (select 1 from public.lessons l where l.id = lesson_id and l.teacher_id = auth.uid())
  )
  with check (
    public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
    or exists (select 1 from public.lessons l where l.id = lesson_id and l.teacher_id = auth.uid())
  );

drop policy if exists homework_read_authorized on public.homework;
create policy homework_read_authorized on public.homework for select to authenticated
  using (
    teacher_id = auth.uid()
    or public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
    or exists (
      select 1 from public.batch_students bs
      join public.students s on s.id = bs.student_id
      where bs.batch_id = homework.batch_id and s.user_id = auth.uid() and bs.status = 'active'
    )
  );
drop policy if exists homework_teacher_write on public.homework;
create policy homework_teacher_write on public.homework for all to authenticated
  using (teacher_id = auth.uid() or public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']) or (teacher_id = auth.uid() and public.has_institute_role(institute_id, array['teacher'])));

drop policy if exists homework_submissions_read on public.homework_submissions;
create policy homework_submissions_read on public.homework_submissions for select to authenticated
  using (
    public.can_access_student(student_id)
    or public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
    or exists (select 1 from public.homework h where h.id = homework_id and h.teacher_id = auth.uid())
  );
drop policy if exists homework_submissions_student_insert on public.homework_submissions;
create policy homework_submissions_student_insert on public.homework_submissions for insert to authenticated
  with check (exists (select 1 from public.students s where s.id = student_id and s.user_id = auth.uid()));
drop policy if exists homework_submissions_teacher_update on public.homework_submissions;
create policy homework_submissions_teacher_update on public.homework_submissions for update to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']) or exists (select 1 from public.homework h where h.id = homework_id and h.teacher_id = auth.uid()))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']) or exists (select 1 from public.homework h where h.id = homework_id and h.teacher_id = auth.uid()));

drop policy if exists goals_read_related on public.learning_goals;
create policy goals_read_related on public.learning_goals for select to authenticated using (public.can_access_student(student_id));
drop policy if exists goals_teacher_write on public.learning_goals;
create policy goals_teacher_write on public.learning_goals for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']) or exists (select 1 from public.batch_students bs join public.batch_teachers bt on bt.batch_id = bs.batch_id where bs.student_id = learning_goals.student_id and bt.teacher_user_id = auth.uid()))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']) or exists (select 1 from public.batch_students bs join public.batch_teachers bt on bt.batch_id = bs.batch_id where bs.student_id = learning_goals.student_id and bt.teacher_user_id = auth.uid()));

-- DoubtDesk: private by default, student and authorized teacher only.
drop policy if exists doubts_read_related on public.doubts;
create policy doubts_read_related on public.doubts for select to authenticated
  using (
    public.can_access_student(student_id)
    or (visibility = 'institute_community' and public.has_institute_role(institute_id, null))
  );
drop policy if exists doubts_student_insert on public.doubts;
create policy doubts_student_insert on public.doubts for insert to authenticated
  with check (exists (select 1 from public.students s where s.id = student_id and s.user_id = auth.uid()));
drop policy if exists doubts_update_related on public.doubts;
create policy doubts_update_related on public.doubts for update to authenticated
  using (public.can_access_student(student_id) or public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.can_access_student(student_id) or public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists doubt_answers_read_related on public.doubt_answers;
create policy doubt_answers_read_related on public.doubt_answers for select to authenticated
  using (exists (select 1 from public.doubts d where d.id = doubt_id and (public.can_access_student(d.student_id) or (d.visibility = 'institute_community' and public.has_institute_role(d.institute_id, null)))));
drop policy if exists doubt_answers_write_authorized on public.doubt_answers;
create policy doubt_answers_write_authorized on public.doubt_answers for insert to authenticated
  with check (
    responder_id = auth.uid()
    and exists (
      select 1 from public.doubts d
      where d.id = doubt_id
        and d.institute_id = institute_id
        and (
          (responder_type = 'student' and exists (
            select 1 from public.students s where s.id = d.student_id and s.user_id = auth.uid()
          ))
          or (responder_type = 'teacher' and public.can_access_student(d.student_id)
            and public.has_institute_role(institute_id, array['teacher']))
        )
    )
  );

drop policy if exists ai_conversations_read_student on public.ai_conversations;
create policy ai_conversations_read_student on public.ai_conversations for select to authenticated
  using (public.can_access_student(student_id));
drop policy if exists ai_conversations_student_write on public.ai_conversations;
create policy ai_conversations_student_write on public.ai_conversations for all to authenticated
  using (exists (select 1 from public.students s where s.id = student_id and s.user_id = auth.uid()))
  with check (exists (select 1 from public.students s where s.id = student_id and s.user_id = auth.uid()));

drop policy if exists ai_messages_read_authorized on public.ai_messages;
create policy ai_messages_read_authorized on public.ai_messages for select to authenticated
  using (exists (select 1 from public.ai_conversations c where c.id = conversation_id and public.can_access_student(c.student_id)));
drop policy if exists ai_messages_student_write on public.ai_messages;
create policy ai_messages_student_write on public.ai_messages for insert to authenticated
  with check (
    sender_type = 'student'
    and exists (select 1 from public.ai_conversations c join public.students s on s.id = c.student_id where c.id = conversation_id and s.user_id = auth.uid())
  );

do $$
declare
  table_name text;
begin
  foreach table_name in array array['study_folders','saved_explanations','flashcards','review_history']
  loop
    execute format('drop policy if exists student_own_read on public.%I', table_name);
    execute format('create policy student_own_read on public.%I for select to authenticated using (exists (select 1 from public.students s where s.id = student_id and (s.user_id = auth.uid() or public.has_institute_role(s.institute_id, array[''platform_owner'',''institute_admin'']))))', table_name);
    execute format('drop policy if exists student_own_write on public.%I', table_name);
    execute format('create policy student_own_write on public.%I for all to authenticated using (exists (select 1 from public.students s where s.id = student_id and s.user_id = auth.uid())) with check (exists (select 1 from public.students s where s.id = student_id and s.user_id = auth.uid()))', table_name);
  end loop;
end;
$$;

drop policy if exists contributions_read_authorized on public.community_contributions;
create policy contributions_read_authorized on public.community_contributions for select to authenticated
  using (
    public.has_institute_role(institute_id, array['platform_owner','institute_admin','teacher'])
    or (status = 'approved' and public.has_institute_role(institute_id, null))
    or public.can_access_student(student_id)
  );
drop policy if exists contributions_student_insert on public.community_contributions;
create policy contributions_student_insert on public.community_contributions for insert to authenticated
  with check (
    exists (select 1 from public.students s where s.id = student_id and s.user_id = auth.uid() and s.institute_id = institute_id)
    and exists (select 1 from public.doubts d where d.id = doubt_id and d.institute_id = institute_id and d.visibility = 'institute_community')
  );
drop policy if exists contributions_moderator_update on public.community_contributions;
create policy contributions_moderator_update on public.community_contributions for update to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin','teacher']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin','teacher']));

-- Shared communication
drop policy if exists conversations_read_members on public.conversations;
create policy conversations_read_members on public.conversations for select to authenticated
  using (public.can_access_conversation(id));
drop policy if exists conversations_create_member on public.conversations;
create policy conversations_create_member on public.conversations for insert to authenticated
  with check (created_by = auth.uid() and public.has_institute_role(institute_id, null));

drop policy if exists conversation_members_read on public.conversation_members;
create policy conversation_members_read on public.conversation_members for select to authenticated
  using (user_id = auth.uid() or public.can_access_conversation(conversation_id));
drop policy if exists conversation_members_add on public.conversation_members;
create policy conversation_members_add on public.conversation_members for insert to authenticated
  with check (
    exists (select 1 from public.conversations c where c.id = conversation_id and c.institute_id = institute_id and c.created_by = auth.uid())
    or public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
  );

drop policy if exists messages_read_members on public.messages;
create policy messages_read_members on public.messages for select to authenticated
  using (public.can_access_conversation(conversation_id));
drop policy if exists messages_insert_member on public.messages;
create policy messages_insert_member on public.messages for insert to authenticated
  with check (sender_id = auth.uid() and public.can_access_conversation(conversation_id));
drop policy if exists messages_update_sender on public.messages;
create policy messages_update_sender on public.messages for update to authenticated
  using (sender_id = auth.uid() and public.can_access_conversation(conversation_id))
  with check (sender_id = auth.uid() and public.can_access_conversation(conversation_id));

drop policy if exists notifications_read_own on public.notifications;
create policy notifications_read_own on public.notifications for select to authenticated using (user_id = auth.uid());
drop policy if exists notifications_update_own on public.notifications;
create policy notifications_update_own on public.notifications for update to authenticated using (user_id = auth.uid()) with check (user_id = auth.uid());

-- Billing is restricted to administration/finance actors; students/parents only see their own invoices.
drop policy if exists invoices_read_owner_or_student on public.invoices;
create policy invoices_read_owner_or_student on public.invoices for select to authenticated
  using (public.can_view_student_fees(student_id));
drop policy if exists invoices_admin_write on public.invoices;
create policy invoices_admin_write on public.invoices for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists payments_read_owner_or_student on public.payments;
create policy payments_read_owner_or_student on public.payments for select to authenticated
  using (
    public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
    or exists (select 1 from public.invoices i where i.id = invoice_id and public.can_view_student_fees(i.student_id))
  );
drop policy if exists payments_admin_write on public.payments;
create policy payments_admin_write on public.payments for all to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']))
  with check (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists file_metadata_read_authorized on public.file_metadata;
create policy file_metadata_read_authorized on public.file_metadata for select to authenticated
  using (
    uploaded_by = auth.uid()
    or (visibility = 'institute' and public.has_institute_role(institute_id, null))
    or public.has_institute_role(institute_id, array['platform_owner','institute_admin'])
  );
drop policy if exists file_metadata_insert_authorized on public.file_metadata;
create policy file_metadata_insert_authorized on public.file_metadata for insert to authenticated
  with check (uploaded_by = auth.uid() and public.has_institute_role(institute_id, null));
drop policy if exists file_metadata_delete_owner on public.file_metadata;
create policy file_metadata_delete_owner on public.file_metadata for delete to authenticated
  using (uploaded_by = auth.uid() or public.has_institute_role(institute_id, array['platform_owner','institute_admin']));

drop policy if exists audit_logs_read_admin on public.audit_logs;
create policy audit_logs_read_admin on public.audit_logs for select to authenticated
  using (public.has_institute_role(institute_id, array['platform_owner','institute_admin']));
drop policy if exists audit_logs_insert_actor on public.audit_logs;
create policy audit_logs_insert_actor on public.audit_logs for insert to authenticated
  with check (actor_id = auth.uid() and public.has_institute_role(institute_id, null));

-- First-install bootstrap: the first authenticated account can create the
-- first institute exactly once and becomes its institute_admin. After the first
-- institute exists, all future institute creation must be done by an authorized
-- platform owner workflow.
create or replace function public.create_first_institute(_name text, _slug text)
returns uuid
language plpgsql
security definer
set search_path = public, auth
as $create_first_institute$
declare
  new_institute_id uuid;
  safe_name text := trim(coalesce(_name, ''));
  safe_slug text := lower(trim(coalesce(_slug, '')));
begin
  if auth.uid() is null then
    raise exception 'You must be signed in to create the first institute.'
      using errcode = '42501';
  end if;

  if length(safe_name) < 2 or length(safe_name) > 120 then
    raise exception 'Institute name must contain between 2 and 120 characters.'
      using errcode = '22023';
  end if;

  if length(safe_slug) < 3 or length(safe_slug) > 80
     or safe_slug !~ '^[a-z0-9]+(-[a-z0-9]+)*
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant select on public.roles, public.permissions, public.role_permissions to authenticated;
grant select, insert, update, delete on
  public.profiles, public.institutes, public.institute_memberships,
  public.courses, public.subjects, public.chapters, public.batches,
  public.lead_sources, public.enquiries, public.followups, public.counselling_sessions,
  public.demo_sessions, public.applications,
  public.teachers, public.students, public.guardians, public.guardian_links, public.consent_records,
  public.batch_teachers, public.batch_students, public.lessons, public.attendance,
  public.homework, public.homework_submissions, public.learning_goals,
  public.doubts, public.doubt_answers, public.ai_conversations, public.ai_messages,
  public.study_folders, public.saved_explanations, public.flashcards, public.review_history,
  public.community_contributions, public.conversations, public.conversation_members, public.messages,
  public.notifications, public.fee_plans, public.invoices, public.payments, public.file_metadata, public.audit_logs
to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.health_check() to anon, authenticated;

commit;

-- After this migration, the project owner can create the first global owner
-- membership using the verified auth.users UUID. Do not run that step until
-- the intended account has been created and the UID has been confirmed.
 then
    raise exception 'Institute URL slug must be 3-80 characters and contain only lowercase letters, numbers and single hyphens.'
      using errcode = '22023';
  end if;

  -- Serialize first-run setup so two new users cannot both become the first admin.
  perform pg_advisory_xact_lock(hashtextextended('aliens-company-first-institute', 0));

  if exists (select 1 from public.institutes limit 1) then
    raise exception 'The first institute has already been created. Ask a platform administrator to invite your account.'
      using errcode = '42501';
  end if;

  insert into public.institutes (name, slug, created_by)
  values (safe_name, safe_slug, auth.uid())
  returning id into new_institute_id;

  insert into public.institute_memberships (
    institute_id, user_id, role_code, membership_status
  )
  values (
    new_institute_id, auth.uid(), 'institute_admin', 'active'
  );

  return new_institute_id;
end;
$create_first_institute$;

revoke all on function public.create_first_institute(text, text) from public, anon;
grant execute on function public.create_first_institute(text, text) to authenticated;

-- ---------------------------------------------------------------------------
-- 11. Least-privilege SQL grants (RLS remains the data-access boundary)
-- ---------------------------------------------------------------------------

grant usage on schema public to anon, authenticated;
grant select on public.roles, public.permissions, public.role_permissions to authenticated;
grant select, insert, update, delete on
  public.profiles, public.institutes, public.institute_memberships,
  public.courses, public.subjects, public.chapters, public.batches,
  public.lead_sources, public.enquiries, public.followups, public.counselling_sessions,
  public.demo_sessions, public.applications,
  public.teachers, public.students, public.guardians, public.guardian_links, public.consent_records,
  public.batch_teachers, public.batch_students, public.lessons, public.attendance,
  public.homework, public.homework_submissions, public.learning_goals,
  public.doubts, public.doubt_answers, public.ai_conversations, public.ai_messages,
  public.study_folders, public.saved_explanations, public.flashcards, public.review_history,
  public.community_contributions, public.conversations, public.conversation_members, public.messages,
  public.notifications, public.fee_plans, public.invoices, public.payments, public.file_metadata, public.audit_logs
to authenticated;
grant usage, select on all sequences in schema public to authenticated;
grant execute on function public.health_check() to anon, authenticated;

commit;

-- After this migration, the project owner can create the first global owner
-- membership using the verified auth.users UUID. Do not run that step until
-- the intended account has been created and the UID has been confirmed.
