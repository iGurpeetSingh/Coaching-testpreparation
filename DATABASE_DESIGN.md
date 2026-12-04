# Database Design — ALIENS Company

## Provider

Supabase PostgreSQL is the selected database/authentication provider for this implementation. The frontend uses `@supabase/supabase-js` and only the Supabase Project URL plus the publishable key. Secrets remain server-side.

## Tenancy model

- One Auth identity is stored by Supabase Auth.
- `public.profiles.id` references `auth.users.id`.
- `public.institutes` stores each coaching institute/workspace.
- `public.institute_memberships` links a user to an institute and one role per membership row. Multiple roles and multiple institutes are supported.
- The global `platform_owner` role is represented by a membership with a NULL institute_id. It is intentionally not pre-created.
- All institute business tables carry `institute_id`.
- RLS helper functions evaluate active memberships and role codes.
- A database trigger validates referenced records belong to the same institute, in addition to foreign-key constraints and RLS.

## Domains

### Identity and institute

`profiles`, `institutes`, `institute_memberships`, `roles`, `permissions`, `role_permissions`.

### Academic catalogue

`courses`, `subjects`, `chapters`, `batches`.

### AdmitCRM

`lead_sources`, `enquiries`, `followups`, `counselling_sessions`, `demo_sessions`, `applications`.

### TutorDesk

`teachers`, `students`, `guardians`, `guardian_links`, `consent_records`, `batch_teachers`, `batch_students`, `lessons`, `attendance`, `homework`, `homework_submissions`, `learning_goals`.

### DoubtDesk

`doubts`, `doubt_answers`, `ai_conversations`, `ai_messages`, `study_folders`, `saved_explanations`, `flashcards`, `review_history`, `community_contributions`.

### Shared services

`conversations`, `conversation_members`, `messages`, `notifications`, `fee_plans`, `invoices`, `payments`, `file_metadata`, `audit_logs`.

## Security baseline

- RLS is enabled on each application table in `supabase/schema.sql`.
- RLS policies use the authenticated user ID and active institute memberships.
- Students are scoped to their own record; teachers to students linked through their assigned batches; guardians to linked children; counsellors to assigned enquiries; administrators to their institute.
- Conversation messages require membership in the conversation. New conversation members must be institute members or be added by an authorized creator/admin.
- Fee records are restricted to institute admins, the student and linked guardians with fee-view permission.
- Cross-institute foreign-key associations are rejected by `validate_institute_relationships()`.
- The browser never receives service-role credentials.
- The Platform Owner role is not granted by default.

## Migration

Initial install: `supabase/schema.sql`.

Verification: `supabase/verify.sql`.

Schema application is a manual owner action in Supabase SQL Editor. It has not been represented as completed until the project owner runs it and the health check succeeds.

## Known follow-up design work

This initial schema is the first functional data foundation, not the entire logical model from the master prompt. Later migrations must add, where required, richer assessment/question-bank entities, document verification, offer and scholarship detail, schedules/availability, parent portal preferences, message delivery/read receipts, AI provider job records, storage buckets/policies, billing reconciliation, audit triggers, report definitions, and additional indexes/constraints.
