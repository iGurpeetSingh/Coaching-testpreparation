-- Run after supabase/schema.sql has succeeded.
select public.health_check() as database_health;

select
  tablename,
  rowsecurity as rls_enabled
from pg_tables t
join pg_class c on c.relname = t.tablename
join pg_namespace n on n.oid = c.relnamespace and n.nspname = 'public'
where t.schemaname = 'public'
  and t.tablename in (
    'profiles','institutes','roles','permissions','role_permissions','institute_memberships',
    'courses','subjects','chapters','batches','lead_sources','enquiries','followups',
    'counselling_sessions','demo_sessions','applications','teachers','students','guardians',
    'guardian_links','consent_records','batch_teachers','batch_students','lessons','attendance',
    'homework','homework_submissions','learning_goals','doubts','doubt_answers',
    'ai_conversations','ai_messages','study_folders','saved_explanations','flashcards',
    'review_history','community_contributions','conversations','conversation_members','messages',
    'notifications','fee_plans','invoices','payments','file_metadata','audit_logs'
  )
order by tablename;

select code, name
from public.roles
order by code;

-- This should return zero before the Platform Owner UUID is intentionally assigned.
select count(*) as platform_owner_memberships
from public.institute_memberships
where role_code = 'platform_owner';
