# Repository Audit

## Target

`iGurpeetSingh/Coaching-testpreparation` (the repository without the extra hyphen between `test` and `preparation`).

## Initial state

The target repository was empty before this implementation began: no source files, application framework, routes, API handlers, database integration or existing business logic were present. The initial Git tree was empty.

The separate repository `iGurpeetSingh/Coaching-test-preparation` is not the target and was not modified. The Python repository is used only as a reference for the lavender colour palette.

## Current implementation

- React 19 + Vite 7 JavaScript frontend foundation.
- Responsive three-workspace application shell.
- Supabase JS client and environment-variable configuration.
- Supabase Auth screens and session restoration.
- Active institute membership lookup and role-aware workspace navigation.
- Initial Supabase schema and RLS policies.
- Vercel SPA configuration and GitHub Actions build workflow.

## Source-system migration status

The original AdmitCRM, TutorDesk and DoubtDesk source repositories were not located in the connected repository list during the audit. Therefore, their prior code, UI details, schema and working features could not be inspected or migrated. The current foundation implements the master prompt's shared architecture and initial workspace structure; it does not claim to preserve unseen source features.

## Classification

| Area | Status |
|---|---|
| Initial repository structure | Empty before this work |
| Existing frontend/backend | Not present |
| Existing database/API | Not present |
| Supabase schema | Added; owner must apply it in SQL Editor |
| Supabase Auth UI/client | Added; pending schema install and runtime test |
| Role-aware navigation | Added; depends on active membership rows |
| AdmitCRM workflows | UI shell only; CRUD workflows pending |
| TutorDesk workflows | UI shell only; CRUD workflows pending |
| DoubtDesk workflows | UI shell only; AI provider pending |
| Production integrations | Not configured |

No existing production data was changed or deleted.
