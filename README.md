# ALIENS COMPANY — Coaching Cloud

A unified React + Vite frontend and Supabase database foundation for three connected workspaces:

- **AdmitCRM** — admissions and enquiry management
- **TutorDesk** — teachers, lessons and student management
- **DoubtDesk** — student learning and AI tutoring

## Run locally

```bash
npm install
cp .env.example .env.local
# Add the Supabase Project URL and publishable key to .env.local
npm run dev
```

Create a production build:

```bash
npm run build
npm run preview
```

## Supabase setup

The Supabase JavaScript client, authentication screens, session handling, membership lookup and database health check are implemented.

Before creating accounts, run the complete initial schema from [`supabase/schema.sql`](./supabase/schema.sql) in the intended Supabase project's SQL Editor. Follow [`supabase/SETUP.md`](./supabase/SETUP.md), then run [`supabase/verify.sql`](./supabase/verify.sql).

The Vercel project uses these frontend environment variables:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

The publishable key is not a secret; Row Level Security is mandatory. Never add a Supabase service-role or secret key to a `VITE_*` variable or client-side code.

## Current implementation scope

The current database foundation includes identity, institute memberships, roles and permissions, admission enquiries, follow-ups, applications, academic catalogues, teachers, students, guardians, batches, lessons, attendance, homework, doubts, AI conversation records, study library records, institute conversations, notifications, fee plans, invoices, payments, file metadata and audit log storage.

Row Level Security is enabled across application tables. Database triggers create a profile for new Auth users, maintain selected `updated_at` columns and reject cross-institute foreign-key links.

The Platform Owner membership and institute records are intentionally not seeded. The verified owner Auth UID will be assigned in a separate, controlled bootstrap step.

AI provider execution, Storage buckets/policies, WhatsApp/email/push integrations, payment gateway, advanced reporting, and full end-to-end business workflows are not yet complete.

## Deployment

Configured for Vercel with Vite output in `dist` and SPA route rewrites. GitHub Actions runs a production frontend build on pushes and pull requests to `main`.

## Design tokens

The core light palette follows the supplied Python repository's lavender theme:

- Background: `#fbf9ff`
- Panels: `#ffffff`
- Soft panel: `#f8f5fd`
- Borders: `#e9e2f2`
- Text: `#342d43`
- Muted text: `#91899f`
- Accent: `#8964c6`
- Accent dark: `#7050aa`
