# Product Lifecycle Safety Notes

## Problem

Products are deeply connected to historical and operational records:

- variant assignments and stock lineage,
- purchases and order items,
- POS sales/cart-hold items,
- seller pricing/engagement,
- reminders and trend scoring.

Hard deleting products with dependencies can silently destroy traceability or fail with opaque relational errors.

## Current Safety Model

### Archive-first default

- New action: `archiveProducts({ ids })`
- Archive behavior:
  - set product `status = DRAFT`,
  - set product `isPublic = false`.

### Hard-delete guardrails

- `deleteProducts({ ids })` now preflights dependency impact and blocks non-empty products.
- Hard delete is allowed only when dependency impact is empty.

### Variant-assignment removal guardrails

- Product variant assignments remain protected by stock rows, purchases, order items, and stock movements.
- Barcode presence alone no longer protects a variant assignment from removal.
- The remove action deletes assignment-linked barcode rows first, then deletes the assignment.

Paths:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/edit/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/edit/_lib/actions.ts`

### Seller inventory variant visibility

- Seller inventory product detail now filters out inactive product variant assignments at query time.
- This prevents deactivated bad assignments, such as the accidental `-` size rows, from appearing in the color/size matrix.

Path:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/inventory/[id]/_lib/queries.ts`

### Dependency preflight

- New action: `getProductDeletionImpact({ ids })`
- Returns per-product blockers (orders, purchases, POS, variant assignments, pricing/reactions/comments, reminders, barcodes, trending scores).

Path:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_lib/actions.ts`

## UI Behavior

- Product delete dialog now shows dependency impact summary.
- Dialog includes explicit **Archive** safe path.
- **Hard Delete** is disabled when blockers exist.

Path:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/_components/delete-products-dialog.tsx`

## Related Pattern

This follows the same repo-level destructive-operation guardrail:

- `docs/safe-destructive-operations.md`

And aligns with previous entity safety work:

- `llm-wiki/warehouse-deletion-safety-notes.md`
- `llm-wiki/delivery-company-lifecycle-safety-notes.md`
