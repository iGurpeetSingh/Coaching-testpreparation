# Feature Inventory

| Feature | Current state | Next work |
|---|---|---|
| React/Vite app foundation | Implemented | Continue module screens |
| Lavender design system | Implemented | Accessibility and QA refinements |
| Three workspace navigation | Implemented | Complete per-role experiences |
| Supabase client | Implemented | Verify against owner's project |
| Email/password sign-in UI | Implemented | Apply schema and test verification flow |
| Password reset UI | Implemented | Test configured Auth redirect |
| Profile auto-create trigger | In schema; pending application | Verify after schema run |
| Institute memberships | Schema + frontend lookup | Owner bootstrap and invitation workflow |
| Role-aware navigation | Initial role map implemented | Full permission matrix and negative tests |
| RLS tenant boundaries | Initial policies and relationship checks | Test every CRUD operation and edge case |
| AdmitCRM enquiry pipeline | UI shell only | Lead CRUD, assignments, follow-ups, applications |
| TutorDesk student/teacher records | Schema foundation + UI shell | Rosters, lesson schedule, attendance, homework |
| DoubtDesk doubt records | Schema foundation + UI shell | Doubt workflow, AI provider and teacher answers |
| Shared messages | Schema foundation | Conversation management and realtime delivery |
| Notifications | Schema foundation | Delivery events and preferences |
| Billing | Schema foundation | Receipts, reconciliation, parent fee permissions |
| Storage | Metadata table only | Buckets, MIME/size validation and Storage RLS |
| AI services | AI conversation tables only | Protected server-side provider integration |
| Reports/analytics | Not implemented | Metric definitions and real queries |
| Exports | Not implemented | CSV/PDF export |
| E2E test suite | Not implemented | Test each role and full 20-step workflow |

No feature marked "schema foundation" should be treated as a completed user-facing workflow.
