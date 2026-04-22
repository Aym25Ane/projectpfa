# Safe Destructive Operations

This document defines how we handle delete/archive actions for entities with deep relational links (warehouses, products, delivery companies, users, etc.).

## Core Rule

- Default to **archive/deactivate**, not hard delete.
- Allow hard delete only when the record has **zero dependent data**.
- Never rely on raw foreign-key exceptions as UX.

## Why

Core entities are often referenced by inventory, orders, movement logs, payouts, routing, and audit records. Deleting these records can break history integrity, reporting, and operational traceability.

## Required Pattern

For any destructive server action:

1. **Preflight dependency check** (single batched read plan).
2. **Return explicit impact summary** for UI.
3. **Block hard delete** when any dependency exists.
4. **Offer archive/deactivate path** as the safe default.
5. **Protect system records** (cannot archive/delete).
6. **Revalidate cache tags** after archive/delete.

## UX Requirements

- Confirmation dialog must show dependency impact summary.
- If blocked, show why (e.g., `orders`, `stock rows`, `delivery records`).
- Primary action should be archive/deactivate.
- Hard delete should be visually marked as dangerous and only enabled when preflight says it is safe.

## Warehouse Example

Current implementation follows this pattern:

- Impact preflight: `getWarehouseDeletionImpact(...)`
- Safe default: `archiveWarehouses(...)`
- Hard delete gate: `deleteWarehouses(...)` blocks non-empty warehouses
- Paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/delete-warehouse-dialog.tsx`

## Delivery Company Example

Current implementation also applies the pattern to delivery companies:

- Impact preflight: `getDeliveryCompanyDeletionImpact(...)`
- Safe default: `archiveDeliveryCompany(...)` / `archiveDeliveryCompanies(...)`
- Hard delete gate: `deleteDeliveryCompany(...)` / `deleteDeliveryCompanies(...)`
- Paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_components/delete-delivery-company-dialog.tsx`

## Product Example

Current implementation applies the same model to products:

- Impact preflight: `getProductDeletionImpact(...)`
- Safe default: `archiveProducts(...)` (sets `status = DRAFT` and `isPublic = false`)
- Hard delete gate: `deleteProducts(...)`
- Paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_components/delete-products-dialog.tsx`

## User/Seller Example

Current implementation applies archive-first lifecycle controls to admin user deletion:

- Impact preflight: `getUserDeletionImpact(...)`
- Safe default: `archiveUsers(...)` (disable verification + force credential/session refresh)
- Hard delete gate: `deleteUsers(...)`
- Paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_components/delete-user-dialog.tsx`

## Suggested Dependency Checklist (Reusable)

When implementing delete safety for other modules, check:

- direct transactional records (orders/sales/purchases)
- stock/inventory rows (including reserved amounts)
- movement/history/audit logs
- financial records (balances/withdrawals/benefits)
- routing/configuration rows
- personnel/user ownership links
- child entities and external integration mappings

If any item is present, hard delete must be blocked by default.

## Performance Guidance

- Use grouped aggregations (`groupBy`, `count`) instead of row-by-row scans.
- Batch independent checks with `Promise.all`.
- Avoid per-row loops that query the DB repeatedly.
- Return compact counts, not full payloads, for impact previews.

## Exception Handling

- If a true purge is ever required, make it an explicit admin-only operation with:
  - dedicated permission,
  - logged audit trail,
  - dry-run impact preview,
  - explicit typed scope (which tables are purged).
