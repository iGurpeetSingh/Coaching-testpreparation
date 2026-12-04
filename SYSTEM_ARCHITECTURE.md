# System Architecture

## Architecture style

A modular monolith: one repository and one React application, backed by one Supabase project/database. The three product workspaces remain separate in navigation and user experience but share identity, institute memberships, authorization and common services.

## Implemented runtime foundation

- **Frontend:** React + Vite + JavaScript.
- **Hosting:** Vercel static deployment.
- **Identity:** Supabase Auth.
- **Database:** Supabase PostgreSQL.
- **Client:** `@supabase/supabase-js`, initialized from Vite environment variables.
- **Authorization:** Postgres Row Level Security, active institute memberships and role-aware frontend navigation.
- **Database contract:** `supabase/schema.sql`.
- **Health check:** `public.health_check()`.

## Logical modules

1. Identity and Institute.
2. AdmitCRM.
3. TutorDesk.
4. DoubtDesk.
5. Shared Communication.
6. Notifications.
7. Billing.
8. File Metadata.
9. Analytics and Reporting (planned).
10. AI Services (planned server-side integration).

## Trust boundaries

The browser contains only the Supabase URL and publishable key. Every database table is protected by RLS. The database validates cross-institute foreign-key relationships. A user can only access a workspace that is permitted by an active membership.

The service-role key, AI provider keys, payment secrets and other privileged credentials must remain in trusted server-side functions or secret stores and must never use a `VITE_*` variable.

## Account lifecycle

1. Supabase Auth creates the user.
2. A database trigger creates the matching profile.
3. A controlled administrator assigns an institute membership and role.
4. The frontend reads active memberships and displays only permitted workspaces.
5. Data requests are filtered again by RLS in PostgreSQL.

The Platform Owner role is a global membership with `institute_id IS NULL`; no owner is seeded by the migration.

## Deployment flow

A push to `main` runs the GitHub Actions production build. The Vercel Git integration deploys the same branch. The app requires the two configured frontend Supabase environment variables at build/runtime.

## Planned server-side boundary

AI tutoring, external communication, payments, privileged membership bootstrap, secure file operations and audit-event automation will be implemented in protected Edge Functions or another approved server-side runtime. They must validate the caller's session and permissions before accessing privileged operations.
