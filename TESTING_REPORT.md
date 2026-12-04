# Testing Report

## CI build

GitHub Actions workflow `.github/workflows/ci.yml` runs `npm install` and `npm run build` on pushes and pull requests to `main`.

The latest build result must be checked against the current commit in the Actions tab. A previous frontend-only build passed, but that alone does not prove database connectivity or SQL migration validity.

## Automated coverage currently available

- Production bundle build via GitHub Actions.
- No dedicated unit, integration, SQL policy or end-to-end test suite has been added yet.

## Required owner-side database verification

1. Run `supabase/schema.sql` in the intended Supabase SQL Editor.
2. Run `supabase/verify.sql`.
3. Confirm health check returns `ok: true`.
4. Confirm all listed application tables have RLS enabled.
5. Confirm the role catalogue contains the seven expected role codes.
6. Confirm no Platform Owner membership exists until the intended UID is assigned.
7. Sign up and verify an email account.
8. Sign in and confirm a new profile row is created.
9. Confirm a non-member account cannot read institute records.

## Required security tests before production data

- A user from Institute A cannot read/update/delete records in Institute B.
- A counsellor can access assigned enquiries only.
- A teacher can access learners linked to their assigned batches only.
- A student cannot read another student's private doubts, AI messages, saved notes or invoices.
- A guardian can access only linked children, and fee visibility requires `can_view_fees = true`.
- A conversation member can read only their conversations; a user cannot self-join a private conversation.
- A normal user cannot assign the Platform Owner role.
- A client cannot access privileged service-role or secret keys.

## Current limitations

The schema has not been executed against the owner's Supabase project from this repository session. The deployed frontend build has not yet been verified against real Supabase credentials and records. Storage upload, AI execution, external communications, billing gateway and complete business workflows remain untested/unimplemented.
