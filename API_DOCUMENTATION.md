# API Documentation

## Client configuration

The Vite application initializes Supabase from:

- `VITE_SUPABASE_URL`
- `VITE_SUPABASE_PUBLISHABLE_KEY`

Implementation: `src/lib/supabase.js`.

Do not use the service-role key in browser code.

## Authentication operations

Implemented in `src/context/AuthContext.jsx`:

- `signUp({ fullName, email, password })`
- `signIn(email, password)`
- `signOut()`
- `resetPassword(email)`
- `refreshMemberships()`

The application restores the session and reads active rows from `public.institute_memberships`. Sign-up creates a profile through the database trigger once `supabase/schema.sql` has been installed.

## Health check RPC

Function: `public.health_check()`

Invocation:

```js
const { data, error } = await supabase.rpc('health_check');
```

Returns a non-sensitive JSON status containing `ok`, `service` and `database`. It does not reveal project configuration or user data.

## Database access

The browser uses the Supabase Data API for approved table operations. Tables are documented in `DATABASE_DESIGN.md`. All user-data queries must rely on RLS. Do not use client-supplied institute IDs as proof of access.

## Not implemented yet

- Admissions CRUD service layer and full workflows.
- Teaching CRUD and schedule conflict service.
- Student doubt and AI tutor server workflow.
- Storage upload/signing service.
- Message delivery and realtime subscriptions.
- Billing/payment provider.
- PDF/CSV export services.
- Privileged owner-bootstrap endpoint.

These are roadmap items and are not represented as live APIs.
