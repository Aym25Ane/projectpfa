# Delivery Company Lifecycle Safety Notes

## Problem

Delivery companies are not shallow configuration rows. They anchor:

- warehouse assignments,
- city mappings and delivery fee rows,
- external status catalogs,
- delivery order history,
- webhook audit logs.

Hard delete without a complete impact check can break delivery traceability and force opaque FK/runtime errors.

## Current Safety Model

### Archive-first default

- New actions:
  - `archiveDeliveryCompany({ id })`
  - `archiveDeliveryCompanies(ids)`
- Behavior: set `isActive = false`.

### Hard delete guardrails

- `deleteDeliveryCompany({ id })` and `deleteDeliveryCompanies(ids)` now use dependency preflight and block non-empty records.
- Hard delete is only allowed for empty delivery companies (no dependent operational/history rows).

### Dependency preflight

- New action: `getDeliveryCompanyDeletionImpact({ ids })`
- Returns per-company impact with blocking reasons.

Path:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/actions.ts`

## UI Behavior

- Delete dialog now fetches and displays impact summary before confirm.
- **Archive Instead** is explicit.
- **Hard Delete** is disabled if blockers exist.

Path:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/delete-delivery-company-dialog.tsx`

## Related Pattern

- Generalized destructive-operation safeguards are documented in:
  - `docs/safe-destructive-operations.md`
- Warehouse implementation reference:
  - `llm-wiki/warehouse-deletion-safety-notes.md`
