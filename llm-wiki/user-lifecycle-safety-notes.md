# User Lifecycle Safety Notes

## Problem

User and seller accounts are high-central entities with deep operational links:

- seller orders and financial history,
- team role/member ownership,
- risk/liability records,
- support/audit activity,
- stock and batch operations,
- affiliate graph links.

Hard deletion without a complete impact check is unsafe and can break operational traceability.

## Current Safety Model

### Archive-first default

- New action: `archiveUsers({ ids })`
- Archive behavior:
  - `isVerifiedByAdmin = false`
  - `emailVerified = null`
  - `mustChangePassword = true`
  - `sessionVersion += 1`
  - suspend team membership (`ACTIVE/PENDING -> SUSPENDED`)
  - disable delivery personnel availability (`isActive=false`, `isOnDuty=false`, `isAvailable=false`)

### Hard-delete guardrails

- `deleteUsers({ ids })` now blocks non-empty users and allows hard delete only for empty users.
- Additional safety:
  - current session user cannot delete/archive self.

### Dependency preflight

- New action: `getUserDeletionImpact({ ids })`
- Returns per-user blockers (seller orders, team ownership, withdrawals/benefits, risk/liability, support activity, stock/batch activity, affiliate links, etc.).

Path:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions.ts`

## UI Behavior

- User delete dialog now displays dependency impact before confirmation.
- **Archive Instead** is available as safe default.
- **Hard Delete** is disabled when blockers exist.

Path:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_components/delete-user-dialog.tsx`

## Related Pattern

- `docs/safe-destructive-operations.md`
- `llm-wiki/warehouse-deletion-safety-notes.md`
- `llm-wiki/delivery-company-lifecycle-safety-notes.md`
- `llm-wiki/product-lifecycle-safety-notes.md`
