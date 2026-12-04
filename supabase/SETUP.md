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

In Supabase → Authentication → Sign In / Providers → Email, enable Email. Keep **Confirm email** enabled for real accounts when custom SMTP is configured.

## 5. Fix “email rate limit exceeded”

This error is returned by Supabase Auth, not by the React form. Supabase's built-in email service is only for testing: it currently sends a maximum of **2 emails per hour for the entire project** and is restricted to addresses belonging to the Supabase organization team. It cannot be increased while using the built-in provider.

Choose one of these paths:

### Temporary development test — no SMTP required

1. Open Supabase Dashboard → Authentication → Sign In / Providers → Email.
2. Temporarily turn **Confirm email** off.
3. Save the provider settings.
4. Return to the ALIENS website and create the account.
5. Sign in explicitly with the same email and password.

With confirmation disabled, Supabase marks the email as confirmed without proving ownership. Use this only for a controlled development test. Turn it back on before inviting real users, and do not use this as the production email-verification policy.

### Production setup — recommended

1. Create an account with an email provider such as Resend, Brevo, Postmark, AWS SES, or SendGrid.
2. Verify a sender/domain with that provider and obtain its SMTP host, port, username, and password.
3. In Supabase Dashboard → Authentication → SMTP Settings, enable Custom SMTP and enter those SMTP credentials plus the sender name and sender email.
4. Save the settings, then send a test signup confirmation email.
5. Keep **Confirm email** enabled. Adjust the email rate limit under Authentication → Rate Limits only after Custom SMTP is configured.

Do not place SMTP credentials, a Supabase service-role key, or an `sb_secret_...` key in frontend code or any `VITE_*` environment variable.

Before retrying a signup that returned the rate-limit error, check Authentication → Users for that email. Do not repeatedly submit the form.

## 6. First account and Platform Owner

After the schema is installed and the account is created, the intended owner account's Auth user UUID must be confirmed before running a privileged SQL statement to assign the global `platform_owner` membership.

The Platform Owner membership is deliberately **not** seeded automatically. Do not give an ordinary user the Platform Owner role. Do not use an email address as the membership ID; use the exact UUID from Supabase Authentication → Users.

Only after the owner membership exists should the owner create the first institute and assign institute memberships.

## 7. What is not configured yet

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
