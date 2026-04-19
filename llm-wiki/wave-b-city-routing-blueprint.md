# Wave B City + Routing Blueprint

## Related Notes

- [City Domain and Routing Principles](./city-domain-and-routing-principles.md)
- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)
- [Testing Strategy](./testing-strategy.md)
- [City-Owned Routing Schema Plan](./city-owned-routing-schema-plan.md)

## Goal

Implement a long-term city model that supports warehouse-agnostic order creation and deterministic backend routing, while preserving provider-specific city IDs for delivery integration.

## Confirmed Product Rules

1. Exact delivery fee is displayed only after route is chosen.
2. Warehouse city visibility remains manually configurable per warehouse.

## Confirmed Direction Update (2026-04-13)

Pricing and warehouse-city linkage logic will be moved into the canonical city domain layer.

- Delivery-company tables remain for external integration mapping.
- Routing must read pricing/link eligibility from city-domain rules.
- Existing delivery-company fee/link structures become compatibility/migration layer only.

## Current Problem (As-Is)

Today, city identity, fee policy, and provider mapping are coupled inside `DeliveryFee`.

- Seller chooses warehouse first, then city list is warehouse-company scoped.
- City selection returns `deliveryFeeId` directly.
- Order creation persists client-provided `deliveryFeeId`/`deliveryFeeAmount`.
- Provider city mapping (`externalCityId`) is read from `DeliveryFee` later at delivery handoff.

This works for warehouse-first UX, but blocks clean warehouse-agnostic routing because city identity is not canonical.

## Target Domain Model

### 1) Canonical City

New table: `City`

- `id Int`
- `name String` (display label)
- `normalizedName String @unique` (for deterministic matching)
- `isActive Boolean`
- optional region metadata (`region`, `latitude`, `longitude`) for future routing.

### 2) Provider City Mapping

New table: `DeliveryCompanyCity`

- `id Int`
- `companyId Int`
- `cityId Int`
- `externalCityId String?`
- `externalName String?`
- `isActive Boolean`
- `lastSyncedAt DateTime?`

Constraints/indexes:

- `@@unique([companyId, cityId])`
- `@@index([companyId, isActive])`
- `@@index([cityId, isActive])`

### 3) Delivery Fee Rules

Canonical target (updated): city-owned routing policy tables become authoritative for pricing and warehouse eligibility.

Transitional step (already in progress): extend `DeliveryFee`:

- add `cityId Int` (FK to `City`) and index with company/type.
- keep legacy `city String` temporarily for compatibility/readability, then deprecate once migrated.

Target uniqueness:

- `@@unique([companyId, cityId, deliveryType])`

Updated ownership target:

- `CityPricingPolicy` (or equivalent city-owned policy table) defines route fee policy.
- `CityWarehousePolicy` (or equivalent city-owned link table) defines warehouse eligibility/visibility.
- Delivery-company mapping (`DeliveryCompanyCity`) stays separate and provider-facing.

### 4) Order City Snapshot

Extend `Order` with destination city snapshot for stable history:

- `destinationCityId Int?` (FK `City`)
- `destinationCityName String` (snapshot at order creation)

`deliveryFeeId` remains for pricing rule provenance; snapshot fields protect historical reporting if fee rows are edited later.

## Routing-Ready Flow Design

### Seller UX

1. Seller enters customer data.
2. Seller picks canonical city (not warehouse).
3. Seller adds products from aggregate stock view constrained by eligible warehouses for that city.
4. System computes route preview from full cart and selected city.
5. UI shows exact fee + chosen route.
6. Submit triggers transactional re-route and stock validation.

### Server Authority

Client submits:

- customer payload,
- canonical `cityId`,
- cart items with `variantAssignmentId`, quantity, and selling price.

Server resolves:

- chosen warehouse,
- `warehouseStockId` per item,
- exact `deliveryFeeId` + `deliveryFeeAmount`,
- provider city reference via `DeliveryCompanyCity` and/or `getExternalCityRef` compatibility bridge.

Client no longer sends authoritative `warehouseId`, `warehouseStockId`, or final `deliveryFeeAmount`.

## Migration Strategy (Pre-Production Friendly, Long-Term Safe)

### Step A: Schema Additions

1. Add `City` and `DeliveryCompanyCity`.
2. Add `cityId` to `DeliveryFee` (nullable first).
3. Add `destinationCityId`/`destinationCityName` to `Order` (nullable first).

### Step B: Backfill

1. Build canonical cities from distinct `DeliveryFee.city` (normalized).
2. Fill `DeliveryFee.cityId` from normalized city mapping.
3. Build `DeliveryCompanyCity` using existing `DeliveryFee(companyId, cityId, externalCityId)`.
4. Backfill order snapshots from `Order.deliveryFee` join.

### Step C: Runtime Switch

1. Switch city selectors to canonical `City` reads.
2. Route/fee services use `cityId` and company mapping.
3. Make create-order server-side resolution authoritative.

### Step D: Tighten Constraints

1. Make `DeliveryFee.cityId` required.
2. Make `Order.destinationCityName` required.
3. Keep `DeliveryFee.city` only as transitional display if still needed; otherwise deprecate.

## Service Layer Blueprint

### `src/lib/city-domain/`

- `normalize-city.ts` (single normalization rule)
- `city-queries.ts` (canonical city list and filters)
- `company-city-mapping.ts` (resolve external refs)

### `src/lib/fulfillment-routing/`

- `route-order.ts` (candidate selection + ranking)
- `resolve-fee.ts` (exact fee for chosen warehouse + city)
- `types.ts` (route decision payload and audit metadata)

## File-Level Implementation Plan

### Prisma

- `prisma/schema.prisma`
- new migration files under `prisma/migrations/*`

### Seller/Admin Order Create

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/city-selector.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/validations.ts`

### Delivery Integration

- `src/lib/delivery-client/index.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/actions.ts`

### Delivery Fee Admin

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`

## Performance Considerations

- Add DB indexes for route-critical joins:
  - `DeliveryFee(companyId, cityId, deliveryType)`
  - `DeliveryCompanyCity(companyId, cityId)`
  - `DeliveryFeeWarehouse(warehouseId, deliveryFeeId, isVisible, isLocalFeeLink)`
  - `WarehouseStock(warehouseId, productVariantAssignmentId)` already present.
- Keep candidate routing query narrow and deterministic.
- Cache low-volatility city and mapping data; keep stock checks transactional.

## Testing Plan

### Unit

1. city normalization and dedup behavior.
2. company-city mapping resolver.
3. routing ranking tie-break behavior.
4. fee resolution local/inter-city correctness.

### Integration

1. seller create with cityId only -> server resolves warehouse/stock/fee.
2. same city name across two providers with different external IDs -> correct provider ref chosen.
3. warehouse visibility exclusions remove candidate route options.
4. exact fee shown only after route preview and matches transactional create result.

## Rollout Sequence

1. Ship schema + backfill scripts.
2. Switch read path to canonical city selector.
3. Ship routing preview + server authoritative create.
4. Remove seller warehouse picker.
5. Harden constraints and remove legacy city identity dependencies.

## Implementation Status

### Completed (Phase 1 foundation)

- Added canonical city schema foundation:
  - `City`
  - `DeliveryCompanyCity`
  - `DeliveryFee.cityId`
  - `Order.destinationCityId`
  - `Order.destinationCityName`
- Added migration with backfill logic:
  - `prisma/migrations/20260412213000_add_canonical_city_domain/migration.sql`
- Added shared city normalization helper:
  - `src/lib/city-domain/index.ts`
- Linked city snapshots in order write/edit paths:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/sync-actions.ts`
- Updated delivery city ingestion paths to maintain canonical mapping:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/actions.ts` (G-LOG sync)
  - `scripts/import-ozone-cities.js` (Ozone bootstrap/import)
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/utils.ts`
- Added canonical city read query for upcoming UI switch:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts#getCanonicalCitiesForOrder`

### Completed (Phase 2 stabilization slice)

- Added deterministic routing service and tie-break ranking with preferred warehouse support:
  - `src/lib/fulfillment-routing/route-order.ts`
- Added route preview server action and wired city selection to exact-fee-after-route:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts#previewOrderRoute`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx`
- Added live re-preview behavior so route/fee can update when cart quantities/items change after city selection:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/single-page-order-creation.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_components/single-page-order-edit.tsx`
- Moved create-order flow to accept warehouse-agnostic payloads and resolve warehouse/fee/stock server-side:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts#createOrder`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/validations.ts`
- Updated city selector contract to canonical payload shape (`{ city, cityId }`) and aligned downstream callers:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/city-selector.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/processing-orders-table-columns.tsx`
- Added/validated routing tests:
  - `tests/unit/fulfillment-routing.test.ts`
  - `tests/unit/order-create-routing-resolution.test.ts`

### Completed (Phase S1 city-owned policy foundation)

- Added additive schema for city-owned policy authority:
  - `CityWarehousePolicy`
  - `CityPricingPolicy`
  - `CityWarehousePricingOverride`
  - enums: `CityPricingModel`, `OrderPricingSource`
  - order provenance fields: `pricingPolicyId`, `pricingSource`, `routingDecision`
  - file: `prisma/schema.prisma`
- Added migration for S1 schema:
  - `prisma/migrations/20260413231500_add_city_owned_routing_policy/migration.sql`
- Added policy resolver scaffolding:
  - `src/lib/city-routing-policy/resolve-city-pricing.ts`
  - `src/lib/city-routing-policy/get-city-warehouse-policy.ts`
  - `src/lib/city-routing-policy/index.ts`
- Integrated routing service with city-owned policy resolver precedence:
  - `src/lib/fulfillment-routing/route-order.ts`
  - precedence now: city-warehouse override -> city policy (no legacy fee pricing fallback)
  - legacy `deliveryFeeId` is retained only as provider-reference anchor while fee amount authority is city policy
  - route payload now carries pricing provenance (`pricingSource`, `pricingPolicyId`)
- Hardened create-order commit to always route server-side (ignore client fee/warehouse/stock authority):
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`
  - persisted pricing provenance snapshots (`pricingPolicyId`, `pricingSource`, `routingDecision`) on order writes
- Expanded routing unit coverage for city-owned pricing behavior:
  - `tests/unit/fulfillment-routing.test.ts`

### Pending (Next)

- Run browser-install/bootstrap for Playwright in CI/dev (`pnpm exec playwright install`) and execute `pnpm test:e2e` with seller credentials.

### Completed (Phase S2 validation: integration test)

- Added integration test covering warehouse-agnostic create-order flow against city-owned policy:
  - `tests/integration/order-create-city-policy-routing.test.ts`
  - validates `searchDeliveryCities` filters by company mapping + city policy visibility
  - validates `previewOrderRoute` routes to the eligible warehouse (city policy blocks ineligible)
  - validates `createOrder` server-side routing overrides client-provided warehouse/fee hints and persists city policy provenance
  - validates stock reservation lands on the routed warehouse

### Completed (Phase S1 extension: delivery + processing/edit cutover)

- Processing inline city update no longer uses city-name delivery-fee calculator; now routes by canonical city ID:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts#updateOrderDeliveryCity`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/validations.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/processing-orders-table-columns.tsx`
- Order edit save flow now previews route by canonical city and persists policy provenance from server route result:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_components/single-page-order-edit.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/validations.ts`
- Delivery handoff city reference now resolves from canonical city + `DeliveryCompanyCity` mapping (not delivery-fee city fields):
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions.ts`
  - `src/lib/delivery-client/index.ts`
- Removed legacy multi-step edit UI modules that were still delivery-fee selector based, keeping single canonical route-edit flow:
  - removed `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_components/edit-customer-info-step.tsx`
  - removed `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_components/edit-order-summary-step.tsx`
  - removed now-unused exports/query/types in edit module index/queries/types.

### Completed (Phase S1 extension: city display/read cleanup)

- Removed remaining admin order edit dependency on `order.deliveryFee` relation for city/initial form state:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_components/single-page-order-edit.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/types.ts`
- Updated city display columns to canonical order city snapshot (`destinationCityName`) in shipped and warehouse in-delivery tables:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/shipped-orders/_components/shipped-orders-table-columns.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/orders/in_delivery/_components/warehouse-in-delivery-orders-table-columns.tsx`
- Updated unified order details city rendering to canonical destination snapshot instead of `deliveryFee.city`:
  - `src/components/orders/unified-order-details.tsx`
- Added regression coverage for city pricing source resolution and legacy provider-reference fallback behavior:
  - `tests/unit/city-pricing-source.test.ts`
- Removed delivery-portal internal-delivery creation dependency on `deliveryFee.city` and fee-link checks:
  - `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts`
  - local-delivery eligibility now uses route snapshot (`routingDecision.deliveryType === LOCAL`) and warehouse ownership
  - internal delivery records now snapshot recipient city from `order.destinationCityName`
- Aligned admin internal-delivery creation path with canonical route snapshot for local eligibility and city snapshot writes:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions.ts`

### Completed (Phase S2 + S5 slice: warehouse visibility and legacy selector cleanup)

- Warehouse city visibility management now uses canonical city policies instead of delivery-fee junction ownership:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
    - `getWarehouseCityVisibility` now reads company mapped canonical cities (`DeliveryCompanyCity`) + `CityWarehousePolicy`
    - `toggleWarehouseCityVisibility` / `bulkSetWarehouseCityVisibility` now upsert/update `CityWarehousePolicy` by `{ cityId, warehouseId }`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-city-visibility.tsx`
    - switched UI payload key from `deliveryFeeId` to canonical `cityId`
    - removed display coupling to legacy delivery fee amount/type metadata
- Order city selector now enforces canonical + company-mapped + warehouse-visible city set:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts#searchDeliveryCities`
  - filtering now requires active `DeliveryCompanyCity` mapping and visibility/eligibility from `CityWarehousePolicy` (default allow when no policy row)
- Added S2 backfill migration SQL for city-owned policy tables from legacy fee/link structures:
  - `prisma/migrations/20260413235900_backfill_city_owned_routing_policy/migration.sql`
  - backfills `CityWarehousePolicy` and `CityPricingPolicy` with deterministic selection rules documented in SQL comments
- Removed dead legacy delivery-fee helpers no longer used by active order flows:
  - removed `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/delivery-utils.ts`
  - removed `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/delivery-utils.ts`
  - removed `src/lib/delivery-fee-calculator.ts`
  - removed unreferenced legacy query exports from `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`

### Completed (Phase S5: DeliveryFeeWarehouse decommission)

- Migrated remaining delivery-fee warehouse linkage from `DeliveryFeeWarehouse.isLocalFeeLink` to city-owned pricing override ownership (`CityWarehousePricingOverride`).
- Refactored delivery-fee admin read/write paths to use `linkedWarehouses` derived from active city pricing overrides:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_lib/queries.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/types.ts`
  - related table/sheet components under `deliveryFee/_components` and `delivery-companies/[id]/_components`
- Removed remaining app runtime references to `deliveryFee.warehouses`/`DeliveryFeeWarehouse` in POS flows:
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/sync-actions.ts`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/queries.ts`
- Removed dead legacy utility module:
  - removed `src/app/[lang]/(dashboard-layout)/dashboards/admin/deliveryFee/_lib/utils.ts`
- Removed `DeliveryFeeWarehouse` from schema and added cleanup migration:
  - `prisma/schema.prisma`
  - `prisma/migrations/20260414002000_drop_delivery_fee_warehouse/migration.sql`

### Completed (Phase S5 validation: browser-level e2e scaffold)

- Added Playwright setup and browser-level seller flow coverage scaffold:
  - `playwright.config.ts`
  - `tests/e2e/seller-order-create-flow.spec.ts`
  - `package.json` script: `test:e2e`
- Added targeted UI test hooks for stable e2e selectors:
  - `src/components/auth/sign-in-form.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/city-selector.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-grid.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/order-product-dialog.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
