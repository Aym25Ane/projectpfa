# Main Warehouse Cutover Plan

## Related Notes

- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Fulfillment Routing Evolution Notes](./fulfillment-routing-evolution-notes.md)
- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md)
- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Main Warehouse Runbook](./main-warehouse-runbook.md)
- [City Domain and Routing Principles](./city-domain-and-routing-principles.md)
- [Wave B City + Routing Blueprint](./wave-b-city-routing-blueprint.md)
- [City-Owned Routing Schema Plan](./city-owned-routing-schema-plan.md)

## Goal

Execute Option A hard cutover:

- central stock is `WarehouseStock(mainWarehouseId)`,
- seller order creation is warehouse-agnostic with backend auto-routing,
- `MainStock` runtime usage is removed.

## Engineering Position

This plan intentionally optimizes for a long-term architecture (not a temporary bridge):

- no dual-write model,
- no permanent compatibility layer around `MainStock`,
- one canonical stock authority for central inventory: `WarehouseStock(mainWarehouseId)`.

Pre-production context reduces migration-risk constraints, so we prioritize correctness, simplicity, and maintainability.

## Non-Negotiable Invariants

1. Central available stock is computed only from `WarehouseStock(mainWarehouseId)`.
2. Order persistence keeps current warehouse invariants (`fulfillmentWarehouseId`, `warehouseStockId`).
3. No business write path may call `db.mainStock` once Wave A is complete.
4. Seller-facing stock display is aggregated only (no per-warehouse breakdown requirement).
5. QR identity format remains stable; parser behavior is unified across flows.

## Scope Boundaries

- In scope: stock model cutover, seller/order routing changes, stock dashboards and queries.
- Out of scope (initial wave): advanced geodistance routing and major delivery algorithm changes beyond existing fee/city coverage logic.

## Implementation Waves

### Wave A - Core Cutover + Stabilization

Deliver a stable warehouse-native stock system first:

- system Main Warehouse model + guardrails,
- central stock migration to `WarehouseStock(mainWarehouseId)`,
- all central stock write/read paths moved off `MainStock`,
- QR/barcode normalization,
- integrity checks and stabilization.

### Wave B - Auto-Routing + Seller Warehouse-Agnostic Orders

After Wave A is stable:

- add routing engine,
- remove seller manual warehouse selection,
- resolve fulfillment warehouse and stock IDs server-side at commit.

Wave B prerequisite decision (confirmed):

- city selection must move toward canonical city identity,
- exact fee is shown only after backend route selection,
- warehouse-city visibility remains manual per warehouse.

## Phase 0 - Safety Baseline

1. Add constants/config for system Main Warehouse identity.
2. Add invariant checks (startup/script): exactly one active Main Warehouse.
3. Add SQL/report scripts for pre/post verification:
   - total central quantity by assignment,
   - total reserved by assignment,
   - negative available detection.
4. Add repo guard check (script/CI step) to fail on new `db.mainStock` usage after Wave A cutover.

Exit criteria:

- We can detect data integrity issues before and after every migration step.

## Phase 1 - Schema + System Warehouse Guardrails

1. Extend `Warehouse` with system flags (example: `isSystem`, `systemType`) and optional routing priority fields.
2. Protect warehouse CRUD/actions so system warehouse cannot be deleted/deactivated/manager-assigned accidentally.
3. Ensure seller-facing warehouse lists exclude system warehouse for manual selection UIs.
4. Define a single resolver utility to fetch/validate `mainWarehouseId` and reuse it in all central-stock modules.

Key touchpoints:

- `prisma/schema.prisma`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`

Exit criteria:

- Main Warehouse exists, is protected, and does not leak into manual warehouse operations.

## Phase 2 - Data Migration (MainStock -> Main Warehouse Stock)

1. Create migration script:
   - upsert `WarehouseStock` rows for `mainWarehouseId` from all `MainStock` rows,
   - copy both `quantity` and `reservedQuantity`.
2. Run parity verification script and fail on mismatches.
3. Freeze writes briefly during cutover window (single deploy step) to avoid drift.
4. Store migration report artifact (assignment counts, mismatch counts, totals) for auditability.

Exit criteria:

- For every assignment: `MainStock == WarehouseStock(mainWarehouseId)` before runtime switch.

## Phase 3 - Runtime Write Path Cutover

Switch all central-stock mutations to warehouse-native writes.

1. Purchases: write to `WarehouseStock(mainWarehouseId)` and stock movements from/to warehouse semantics.
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/_lib/actions.ts`
2. Returns: consume from `WarehouseStock(mainWarehouseId)`.
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/actions.ts`
3. Stock transfer: source reads/writes from `WarehouseStock(mainWarehouseId)`.
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts`
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/queries.ts`
4. Stock requests with `sourceType=MAIN_STOCK`: internally map to `mainWarehouseId` warehouse stock.
   - `src/components/dashboards/stock-requests/_lib/actions.ts`
   - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions.ts`
   - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/actions.ts`
5. Remove legacy main-stock reservation adjustments from order edit flows.
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`

Exit criteria:

- No business write path depends on `db.mainStock`.

## Phase 4 - Read Path + UI Cutover

1. Rebuild main-stock dashboards/queries on `WarehouseStock(mainWarehouseId)`.
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/main/_lib/queries.ts`
2. Update product stock summaries to aggregate warehouse stocks (including main warehouse), without requiring `assignment.mainStock`.
   - `src/lib/products/stock-summary.ts`
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/_lib/queries.ts`
3. Seller UX: only aggregated stock in product details (no per-warehouse breakdown).
4. Update non-core consumers that still compute stock from assignment `mainStock`:
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/queries.ts`
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/messaging-queries.ts`
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/automation/whatsapp-reminders/_lib/messaging-actions.ts`
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/_components/product-variants-table.tsx`
   - `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/edit/_lib/queries.ts`

Exit criteria:

- Seller/admin stock views remain correct without `MainStock` reads.

## Phase 5 - Wave B: Auto-Routing + Seller Order Flow

1. Introduce routing service that selects fulfillment warehouse using:
   - stock availability,
   - delivery city/company eligibility,
   - deterministic ranking.
2. Seller order create flow becomes warehouse-agnostic:
   - no manual warehouse selector,
   - server resolves warehouse and warehouse stock IDs at commit.
3. Keep final transactional stock validation.

Key touchpoints:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`

Exit criteria:

- Seller submits orders without picking warehouse; orders are fulfilled from routed warehouse.

## Phase 6 - Decommission MainStock

1. Remove remaining `db.mainStock` reads.
2. Remove `MainStock` model and related schema links in a cleanup migration.
3. Keep historical stock movement semantics coherent (with warehouse IDs/audit notes).
4. Remove residual UI/relation references that imply assignment-level `mainStock` existence.

Exit criteria:

- Codebase has no runtime dependency on `MainStock`.

## Test Matrix

Run at minimum:

1. Purchase -> central stock increase.
2. Transfer central -> warehouse.
3. Warehouse stock request from `MAIN_STOCK` source.
4. Seller order auto-route to normal warehouse.
5. Seller order auto-route to Main Warehouse.
6. Order confirm/revert/edit item quantity removes/adds reservations correctly.
7. Delivery city change recalculates fee with routed warehouse context.
8. WhatsApp reminder stock suggestions remain correct with warehouse-native aggregate stock.
9. Product edit safety checks still behave correctly after `MainStock` removal.

## QR/Barcode Workstream

### Objective

Keep QR workflows functional while removing `MainStock` coupling and preventing stock truth drift.

### Tasks

1. Create shared QR parser utility (right-to-left parsing) and migrate scanner flows to it.
2. Replace central-stock QR validations that currently read `mainStock` with `WarehouseStock(mainWarehouseId)`.
3. Remove barcode-location-based availability logic (`currentLocation`) from business-critical stock checks.
4. Keep barcode scan audit writes (`BarcodeScans`) unchanged.
5. Add cross-flow tests for product codes containing hyphens.

### Files to Touch

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts`

Shared utility target:

- `src/lib/qr/` (new shared parsing helper module)

### Exit Criteria

- QR scan success/failure behavior is unchanged for users.
- No QR path requires `db.mainStock` after cutover.
- Product codes containing hyphens parse correctly in all scanner flows.

## Expanded Coverage Checklist (Wave A)

Cutover is considered complete only when each group is green:

- Core writes: purchases, returns, transfer, stock-request fulfillment, order edit reservation updates.
- Core reads: main stock dashboard, transfer/return product pickers, stock request source queries.
- Supporting reads: product detail stock summaries, seller aggregate stock summaries, reminders/messaging stock projections.
- QR/scanner flows: purchases, order create, order edit, returns, stock requests, transfer scan.
- Guards: warehouse CRUD protections + query-level system warehouse filtering.
- Safety: parity scripts + no `db.mainStock` runtime calls.

## Main Risks and Mitigations

- Risk: hidden legacy `db.mainStock` paths cause inconsistent stock.
  - Mitigation: temporary lint/check script grepping `db.mainStock` and blocking merge.
- Risk: system warehouse appears in manager/seller manual lists.
  - Mitigation: query-level exclusions + protected flags.
- Risk: barcode/location semantics diverge.
  - Mitigation: define explicit mapping policy during cutover and apply consistently.
- Risk: QR parser differences across modules cause false negatives.
  - Mitigation: one shared parser utility and cross-flow test cases.
- Risk: hidden non-core modules (automation/reporting) continue reading old `mainStock` fields.
  - Mitigation: complete Wave A coverage checklist and enforce grep-based verification before merge.

## Rollback (Pre-Production)

Because environment is pre-production, preferred rollback is forward-fix. If needed:

1. Keep migration snapshots/dumps before cutover.
2. Re-run backfill script reverse direction for central stock if a blocker appears.
3. If rollback is needed, restore DB snapshot and re-run migration with fixes; do not keep a permanent dual-model fallback.
