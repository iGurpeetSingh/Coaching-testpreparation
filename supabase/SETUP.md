# Supabase setup — ALIENS Coaching Cloud

This repository uses Supabase PostgreSQL + Supabase Auth. The browser connects with the **publishable key**; Row Level Security (RLS) remains the database authorization boundary.

## 1. Confirm Vercel environment variables

In Vercel → Project → Settings → Environment Variables, confirm these two variables exist for Production, Preview and Development:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Both were configured in the Vercel project during the setup conversation. Do not add a service-role key to Vercel frontend variables.

For local development, copy `.env.example` to `.env.local` and fill in the same values from Supabase → Connect. Do not commit `.env.local`.

## 2. Apply the database schema

The repository's initial schema is `supabase/schema.sql`.

1. Open the correct existing Supabase project.
2. Open **SQL Editor**.
3. Create a new query.
4. Open [schema.sql in this repository](https://github.com/iGurpeetSingh/Coaching-testpreparation/blob/main/supabase/schema.sql), copy the complete file, and paste it into SQL Editor.
5. Run the query once. It is written to be re-runnable for the initial setup, but do not edit or partially run it while the query is executing.
6. Confirm the SQL Editor reports success.

This creates the initial identity, institute, role, admissions, teaching, learning, communication, billing, file-metadata and audit tables. It also seeds the role/permission catalogue, creates the profile-on-signup trigger, adds indexes and enables RLS policies.

**The migration does not create an institute, assign the Platform Owner, create test users, or insert demo records.**

## 3. Verify the database

After the schema query succeeds, run the contents of `supabase/verify.sql` in SQL Editor. The health check should return `ok: true`, and the table/RLS checks should show the new tables with row-level security enabled.

The frontend calls the same `health_check()` RPC and displays the result under the Institute setup section.

## 4. Configure Supabase Auth URLs

In Supabase → Authentication → URL Configuration:

- Set Site URL to the actual Production Domain shown under Vercel Project → Settings → Domains.
- Add that production URL to Redirect URLs.
- Add the relevant Vercel preview domain pattern if preview deployments will be used.
- Add `http://localhost:5173/**` for local development.

In Supabase → Authentication → Providers, enable Email. Keep email verification enabled for real accounts unless the institute owner explicitly chooses a different account-verification policy.

## 5. First account and Platform Owner

After the schema is installed, create the intended owner account using the application Sign up screen and verify its email if verification is enabled.

The Platform Owner membership is deliberately **not** seeded automatically. The owner account's verified Supabase Auth user UUID must be confirmed before running a privileged SQL statement to assign the global `platform_owner` membership.

Do not give an ordinary user the Platform Owner role. Do not use an email address as the membership ID; use the exact UUID from Supabase Authentication → Users.

Only after the owner membership exists should the owner create the first institute and assign institute memberships.

## 6. What is not configured yet

This is the first database foundation, not the full production application. The following remain later implementation tasks:

- Platform Owner bootstrap and institute creation workflow.
- Complete admin/member invitation and role-management UI.
- Storage buckets and object-level Storage policies.
- Server-side AI provider integration and protected Edge Functions.
- Payment gateway integration.
- Email, WhatsApp, push and realtime notification delivery.
- Automated audit-event capture and reporting.
- Expanded workflows and role-by-role end-to-end tests.

Never place the Supabase `service_role` key or any `sb_secret_...` key in a `VITE_*` variable or browser code.
