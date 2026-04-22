# Main Warehouse Strategy

## Related Notes

- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md)
- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Fulfillment Routing Evolution Notes](./fulfillment-routing-evolution-notes.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)
- [Main Warehouse Runbook](./main-warehouse-runbook.md)
- [City Domain and Routing Principles](./city-domain-and-routing-principles.md)
- [Wave B City + Routing Blueprint](./wave-b-city-routing-blueprint.md)

## Decision

Adopt a hard cutover to a system-managed `Main Warehouse` as the only central stock model.

- `Main Warehouse` becomes the canonical central fulfillment/stock location.
- `MainStock` is deprecated and removed from runtime logic (not dual-written).
- Orders, purchases, returns, transfers, and stock requests all use warehouse-native paths.

This directly addresses the pre-transfer lead-time problem and avoids long-term dual-model complexity.

Context: app is still pre-production, so we optimize for clean architecture over compatibility preservation.

Implementation mode:

- execute in two waves (Wave A core cutover, Wave B routing UX),
- keep architecture long-term and single-source (no permanent bridges).

## Why This Fits Current Architecture

- Order persistence is warehouse-required today (`Order.fulfillmentWarehouseId`, `OrderItem.warehouseStockId`) (`prisma/schema.prisma:1262`, `prisma/schema.prisma:1314`).
- Order lifecycle transitions and stock movements are already warehouse-centric (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`).
- Delivery company/city resolution remains warehouse-scoped for integration coverage while pricing/eligibility authority is city-domain scoped (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`, `src/lib/fulfillment-routing/route-order.ts`).

Treating central stock as a warehouse keeps the core order/delivery contracts stable and removes `mainStock` branching from business logic.

## Guardrails for a Safe "Main Warehouse"

### Identity and Visibility

- Create exactly one system warehouse record for central fulfillment.
- Make it non-deletable/non-deactivatable from normal warehouse CRUD, with updates restricted to delivery-company assignment plus seller-visibility stock inclusion toggle.
- Do not attach normal warehouse managers to this system warehouse.
- Keep it hidden from manual seller warehouse selection and normal warehouse-manager workflows.

Relevant coupling to protect:

- warehouse manager assignment logic is based on `managedWarehouseId` (`src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`).
- many warehouse dashboard pages depend on managed warehouse context (`src/app/[lang]/(dashboard-layout)/dashboards/warehouse/_lib/warehouse-context.ts`).

### Inventory Consistency

- Move all central stock writes to `WarehouseStock(mainWarehouseId)` only.
- Remove runtime writes to `db.mainStock`.
- Keep one central-stock mutation service to avoid drift between modules.

High-value write paths to unify:

- order creation and status transitions (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`)
- main-stock transfer flow (`src/app/[lang]/(dashboard-layout)/dashboards/admin/stock/transfer/_lib/actions.ts`)
- stock-request fulfillment from `MAIN_STOCK` (`src/components/dashboards/stock-requests/_lib/actions.ts`)
- purchases into central stock (`src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/_lib/actions.ts`)
- returns from central stock (`src/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/actions.ts`)

### Delivery Reliability

- Main warehouse must have an explicit delivery company mapping and city coverage.
- Keep existing delivery handoff code unchanged by preserving a valid `fulfillmentWarehouseId` (`src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions.ts`).
- Pricing/warehouse-city routing policy ownership is shifting to canonical city-domain policy tables; delivery-company records remain integration adapters.

### Seller Stock UX Rule

- Seller product/detail views should show aggregated available stock across all fulfillment sources (Main Warehouse + other warehouses), not per-warehouse breakdown.
- Routing decides fulfillment warehouse at submit time; seller UI should stay warehouse-agnostic.

Reference for current aggregate stock helper shape: `src/lib/products/stock-summary.ts`.

## Smart Auto-Routing with Main Warehouse

### Candidate Selection

For a new order, compute candidates from active fulfillment warehouses plus Main Warehouse.

Eligibility per candidate:

1. has stock for all requested variants,
2. can serve destination city through its delivery company/fee visibility rules,
3. passes business rules (enabled, not overloaded, optional seller visibility constraints).

### Ranking (Deterministic)

Recommended first ranking order:

1. warehouse with explicit local-fee link for destination city,
2. lower delivery fee,
3. lower operational load (queue/processing metric),
4. stable tie-breaker by warehouse ID.

Distance can be added later after warehouse/city geodata is introduced.

### Commit-Time Safety

- Recompute routing inside order transaction before stock mutation.
- Resolve `warehouseStockId` server-side from `(routedWarehouseId, variantAssignmentId)` instead of trusting client-provided stock IDs.
- Fail with a precise message if no candidate can satisfy full cart.

## Seller UX Evolution

- Remove manual warehouse choice from seller page (`src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`).
- Keep customer + city step first.
- Route a provisional warehouse after city selection for product browsing.
- Re-route at submit time with full cart for final correctness.

This keeps UX simple while preserving transactional correctness under concurrent stock changes.

## Cutover Direction (No Dual Write)

1. Create protected `Main Warehouse` system record.
2. Migrate all `MainStock` quantities/reservations into `WarehouseStock(mainWarehouseId)`.
3. Switch purchases/returns/transfer/stock-request/order-edit logic to warehouse-native central stock.
4. Switch stock dashboards and product stock summaries to warehouse-native aggregate.
5. Enable seller warehouse-agnostic order UX with backend auto-routing.
6. Remove `MainStock` runtime usage and then drop schema/model in cleanup migration.

Execution reference: [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md).

## Open Technical Notes

- Add audit fields to orders for debugging routing decisions (selected candidate set, chosen reason).
- Exclude system Main Warehouse from generic warehouse manager and notification assumptions where needed (`src/lib/notifications/order-events.ts`).
- Keep stock-request `MAIN_STOCK` as business vocabulary while mapping implementation to `mainWarehouseId` internally.
- Barcode location semantics currently include `MAIN_STOCK` (`prisma/schema.prisma:792`); decide whether to keep this enum as historical label or converge barcode location to warehouse ID based tracking.

## QR and Barcode Relations

### What Stays Stable

- Existing QR identity remains valid; no reprint/regeneration needed.
- Standard QR is assignment-based (`productCode-variantId-assignmentId`) and independent from `MainStock` vs `WarehouseStock` storage model.
- One standard barcode per assignment remains the rule (`prisma/schema.prisma:810`).

### Authority Rule (Critical)

- Stock truth must come from `WarehouseStock` only after cutover.
- `Barcode.currentLocation` / `Barcode.warehouseId` is non-authoritative for availability in `STANDARD` mode.
- Any availability check using `currentLocation === MAIN_STOCK` should be removed or replaced by warehouse stock aggregate logic.

Examples currently coupled to barcode location semantics:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/products/[id]/_lib/actions.ts`

### QR Parsing Consistency Rule

- Adopt one shared QR parser utility that parses from the right (last 2 segments are IDs) to support product codes containing hyphens.
- Replace all ad-hoc split logic in scanner flows.

Key scanner/query touchpoints:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/purchases/new/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/new/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/returns/new/_lib/queries.ts`

### Practical Policy During Cutover

- Keep barcode records and scan history intact.
- Continue writing `BarcodeScans` for purchase/sale audit where already implemented.
- Do not block cutover on perfect barcode location modeling; prioritize stock-table correctness first.
