# Role and Permission Matrix

The source of truth for data access is the RLS policy set in `supabase/schema.sql`. Frontend navigation filtering is convenience only and never replaces RLS.

| Role | Workspace access in current UI | Data scope |
|---|---|---|
| Platform Owner | AdmitCRM, TutorDesk, DoubtDesk and shared setup | Global platform; assigned by controlled bootstrap only |
| Institute Admin | All three workspaces and shared setup | Own institute |
| Admission Manager | AdmitCRM and shared services | Admissions records for own institute |
| Counsellor | AdmitCRM and shared services | Enquiries assigned to the counsellor; admissions policy |
| Teacher / Tutor | TutorDesk and shared services | Own teaching records and students linked through assigned batches |
| Student | DoubtDesk and shared services | Own student record and own learning records; approved community content |
| Parent / Guardian | Shared services only in the current UI | Only linked children; fee visibility requires explicit `can_view_fees` |

## Notes

- Users can hold multiple roles and memberships.
- A user may belong to multiple institutes.
- Membership status must be `active`.
- A role without a membership does not grant institute access.
- Platform Owner is global and is not created automatically.
- Parent Portal screens are not implemented in this frontend foundation yet.
- Permissions catalog is seeded to document baseline capabilities. The current RLS policies enforce the active role/resource conditions described in the schema.
- UI visibility does not grant access. PostgreSQL RLS validates each operation.
