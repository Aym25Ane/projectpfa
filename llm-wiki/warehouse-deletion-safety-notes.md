# Warehouse Deletion Safety Notes

## Problem

Warehouse hard delete is high risk because warehouse is a central foreign-key anchor for:

- stock rows and reservations,
- fulfillment orders,
- delivery/internal-delivery records,
- stock requests and movements,
- POS/cash traces,
- routing policy rows,
- assigned personnel and user links.

Even when app-level checks are partial, DB constraints can still block deletion with opaque errors.

## Current Safety Model

### Archive-first default

- New action: `archiveWarehouses({ ids })`
- Behavior:
  - sets `isActive = false`
  - sets `isVisibleToSeller = false`
  - blocks system warehouses

Path:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`

### Hard-delete guardrails

- `deleteWarehouses({ ids })` now requires **empty dependency impact**.
- It blocks hard delete when any dependency count is non-zero.

### Dependency preflight

- New action: `getWarehouseDeletionImpact({ ids })`
- Returns per-warehouse impact summary:
  - counts for stock, orders, delivery/internal-delivery, stock requests, movements,
    POS/cash, routing policy rows, users/personnel links, etc.
- Used by UI before confirm.

## UI Behavior

- Delete dialog now loads and displays dependency impact.
- Primary safe action is **Archive Instead**.
- **Hard Delete** button remains disabled when preflight detects blockers.

Path:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/delete-warehouse-dialog.tsx`

## Operational Guidance

For non-empty warehouses:

1. Archive first.
2. Move/close operational data through explicit flows (transfer stock, resolve active processes).
3. Hard-delete only for empty/test warehouses after preflight confirms zero dependencies.

## Generalized Pattern

This mirrors the repo-level guidance documented at:

- `docs/safe-destructive-operations.md`

Use the same pattern for other entities with deep relations (products, delivery companies, users, etc.).
