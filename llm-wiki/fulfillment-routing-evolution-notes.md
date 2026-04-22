# Fulfillment Routing Evolution Notes

## Related Notes

- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md)
- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)

## Feature Context

Requested direction:

1. support creating/fulfilling seller orders from main stock as well as warehouses,
2. add smart routing so sellers no longer choose warehouses manually.

This page captures impact areas and architecture options based on current code.

## Impact Map (Current Couplings)

### Schema-Level Coupling

- `Order.fulfillmentWarehouseId` is required (`prisma/schema.prisma:1281`).
- `OrderItem.warehouseStockId` is required (`prisma/schema.prisma:1319`).
- These two constraints make warehouse mandatory at write time for every order.

### Service-Level Coupling

- Shared order creation action validates and mutates only `warehouseStock` (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`).
- Stock transitions in order lifecycle assume warehouse inventory records (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`).
- Delivery routing uses warehouse company and local-fee links to choose internal vs external handling (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/delivery-routing-dialog.tsx`).

### UI/Query Coupling

- Seller and admin order creation UIs require warehouse context before city lookup/fee computation.
- City search remains warehouse-company scoped for integration coverage, but now resolves canonical city options and city-policy visibility/eligibility from `searchDeliveryCities` in `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`.
- Warehouse-specific dashboards and filters rely on `fulfillmentWarehouseId`.

## Option Space

### Option A - Keep Warehouse as Fulfillment Anchor (Recommended Incremental)

- Continue requiring `fulfillmentWarehouseId` in orders.
- Introduce a routing service that auto-selects the best warehouse (or a designated virtual/main-stock warehouse).
- Seller UI stops exposing warehouse selection; backend resolves it.
- For main-stock fulfillment, use one of:
  - a dedicated "Main Stock Fulfillment" warehouse record, or
  - pre-transfer reserve from main stock into selected fulfillment warehouse at order creation/confirmation.

Why this is safer now:

- Preserves existing delivery integration, stock mutation, and reporting contracts.
- Minimizes breakage across many pages already coupled to warehouse IDs.

### Option A.1 - Main Stock as "Main Warehouse" (Selected Direction)

- Introduce one non-deletable, system-managed `Main Warehouse` record and treat central inventory as warehouse inventory for order fulfillment.
- Keep existing order schema contracts (`fulfillmentWarehouseId`, `warehouseStockId`) unchanged.
- Add server-side routing to choose among normal warehouses and Main Warehouse; remove seller manual warehouse selection.
- Perform hard cutover (no dual write): migrate quantities/reservations to `WarehouseStock(mainWarehouseId)` and phase out `MainStock` runtime usage.

Why this is preferred over pre-transfer:

- Avoids physical lead-time dependency for order creation/fulfillment.
- Maintains current delivery and lifecycle code paths with lower migration risk than dual-source schemas.
- Reduces long-term complexity by removing parallel central-stock models.

Seller UX implication:

- Seller product/details should display aggregated stock (Main Warehouse + other warehouses), not per-warehouse stock; fulfillment source is chosen by backend routing at order submit.

Execution sequencing:

- Wave A first: hard stock model cutover and stabilization.
- Wave B next: auto-routing + seller warehouse-agnostic ordering UX.

See dedicated plan: [Main Warehouse Strategy](./main-warehouse-strategy.md).

### Option B - True Dual-Source Fulfillment (Warehouse or Main Stock)

- Introduce nullable/union fulfillment source model (`MAIN_STOCK` vs `WAREHOUSE`) and item-level source references.
- Requires broad schema, query, and lifecycle rewrite across order, delivery, stock, dashboards, and analytics.

Why high risk now:

- Touches core invariants and nearly all order stock transitions.
- Higher migration complexity and performance risk if not staged.

## Smart Routing Strategy (Practical)

### Routing Inputs

- destination city selected by seller,
- warehouse visibility and stock availability for requested variants,
- delivery-company support for destination city,
- city-policy visibility/eligibility and city-owned fee amount,
- optional business weights (priority, load, cost).

### Suggested Data Direction for Cities

- Keep platform-owned canonical city list (`City`) for seller UX consistency.
- Maintain per-company city mapping table (many-to-many with external IDs/codes), instead of embedding all semantics in `DeliveryFee` alone.
- Continue using `DeliveryFee` for pricing rules; map canonical city -> delivery company city reference for API calls.

This avoids forcing sellers to reason about provider-specific city names while keeping integrations robust.

### Nearness / Distance

- Current schema has no warehouse geo coordinates.
- Add latitude/longitude on warehouse and city centroid (or serviceable polygon/zone reference) to compute nearest candidate.
- Start with deterministic fallback if geo data missing: stock + company coverage + fee.

## Performance and Reliability Notes

- Build routing as a server-side pure decision function with narrow read set and predictable indexes.
- Cache static inputs (city map, warehouse capabilities) and keep stock checks live/transactional at commit time.
- Preserve final pre-commit stock validation in transaction (already done in current order creation).
- Add routing-decision audit fields/logs so misroutes are diagnosable.

## Suggested Rollout Plan

Use [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md) as canonical sequence.

High-level sequence:

1. Wave A: schema guardrails + data migration + runtime/read-path cutover + QR normalization.
2. Stabilize with integrity checks and zero `db.mainStock` runtime usage.
3. Wave B: routing service, seller flow simplification, and commit-time warehouse/stock resolution.
