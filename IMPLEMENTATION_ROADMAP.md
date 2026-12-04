# Implementation Roadmap

## Phase A — Database connection foundation

- [x] Add Supabase client configured through Vercel environment variables.
- [x] Add sign-in, sign-up, password reset and session restoration.
- [x] Add active institute membership lookup.
- [x] Add health-check RPC client.
- [x] Create initial schema, role catalogue, indexes and RLS policies.
- [x] Add cross-institute relationship checks.
- [ ] Owner applies `supabase/schema.sql` in Supabase SQL Editor.
- [ ] Run `supabase/verify.sql` and confirm health-check success.
- [ ] Test signup, email verification, sign-in and password reset on the deployed domain.

## Phase B — Controlled bootstrap

- [ ] Confirm intended Platform Owner Auth UUID.
- [ ] Assign global `platform_owner` membership using a controlled SQL operation.
- [ ] Implement owner-only institute creation and setup UI.
- [ ] Implement invite/member management and role assignment.
- [ ] Add role/resource-level authorization tests.

## Phase C — AdmitCRM

- [ ] Enquiry CRUD, source attribution and duplicate detection.
- [ ] Lead assignment and pipeline.
- [ ] Follow-up planner and counselling/demo scheduling.
- [ ] Applications, document metadata, offers and enrollment.
- [ ] Admissions reporting and exports.

## Phase D — TutorDesk

- [ ] Teacher roster and student profile lifecycle.
- [ ] Courses, subjects, batches and memberships.
- [ ] Teacher schedule and lesson desk.
- [ ] Attendance, homework submissions and feedback.
- [ ] Parent links, consent and progress reports.
- [ ] Fees, invoices, receipts and reconciliation.

## Phase E — DoubtDesk

- [ ] Student doubt creation, attachments and history.
- [ ] Teacher answer/review workflows.
- [ ] Protected AI tutor server integration.
- [ ] Step-by-step learning and revision.
- [ ] Student library, flashcards and community moderation.

## Phase F — Shared services

- [ ] Realtime authorized conversations and read receipts.
- [ ] In-app notification generation and preferences.
- [ ] Private file storage buckets and RLS.
- [ ] Audit event capture.
- [ ] Metric definitions, reports and export.

## Phase G — Production readiness

- [ ] Role-by-role negative and positive security tests.
- [ ] End-to-end test of the 20-step master workflow.
- [ ] Performance, pagination, rate limits and upload validation.
- [ ] Backup/recovery and monitoring.
- [ ] Final deployment and security review.

A phase is complete only when its real business logic, persistence, permission checks and tests are in place.
