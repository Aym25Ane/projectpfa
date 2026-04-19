# City-Owned Routing Schema Plan

## Related Notes

- [City Domain and Routing Principles](./city-domain-and-routing-principles.md)
- [Wave B City + Routing Blueprint](./wave-b-city-routing-blueprint.md)
- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)

## Goal

Move pricing and warehouse-city linkage authority from delivery-company fee structures to canonical city-domain policy tables, while keeping delivery-company city mapping for integration handoff.

## Target Ownership Model

### City Domain Owns Business Routing Policy

- Which warehouses can serve a city.
- Whether a city is visible for a warehouse.
- Pricing policy used by route ranking/commit.
- Optional city/warehouse-specific overrides.

### Delivery Company Domain Owns Integration Mapping

- External city IDs/names per company.
- API compatibility and provider sync metadata.
- Delivery status mapping and transport concerns.

## Proposed Prisma Additions

### 1) `CityWarehousePolicy`

Purpose: warehouse eligibility + visibility for a canonical city.

Suggested fields:

- `id Int @id @default(autoincrement())`
- `cityId Int`
- `warehouseId Int`
- `isVisible Boolean @default(true)`
- `isEligible Boolean @default(true)`
- `priority Int @default(0)`
- `createdAt DateTime @default(now())`
- `updatedAt DateTime @updatedAt`

Suggested constraints/indexes:

- `@@unique([cityId, warehouseId])`
- `@@index([warehouseId, isVisible, isEligible])`
- `@@index([cityId, isVisible, isEligible])`

### 2) `CityPricingPolicy`

Purpose: city-owned fee source for routing and order pricing snapshots.

Suggested fields:

- `id Int @id @default(autoincrement())`
- `cityId Int`
- `pricingModel CityPricingModel @default(FLAT)`
- `baseFee Float`
- `localFee Float?`
- `returnFee Float @default(0)`
- `currency String @default("MAD")`
- `isActive Boolean @default(true)`
- `effectiveFrom DateTime @default(now())`
- `effectiveTo DateTime?`
- `createdAt DateTime @default(now())`
- `updatedAt DateTime @updatedAt`

Suggested enum:

- `CityPricingModel { FLAT, FUTURE_DISTANCE, FUTURE_ZONE }`

Suggested constraints/indexes:

- `@@index([cityId, isActive, effectiveFrom])`
- one active policy per city enforced in application or partial unique index migration SQL.

### 3) Optional: `CityWarehousePricingOverride`

Purpose: explicit overrides when one warehouse/city pair needs different fee from city default.

Suggested fields:

- `id Int @id @default(autoincrement())`
- `cityId Int`
- `warehouseId Int`
- `overrideFee Float?`
- `overrideLocalFee Float?`
- `isActive Boolean @default(true)`
- `createdAt DateTime @default(now())`
- `updatedAt DateTime @updatedAt`

Suggested constraints:

- `@@unique([cityId, warehouseId])`

## Existing Model Role Changes

### Keep and Re-scope

- `City`: canonical identity remains primary key for routing.
- `DeliveryCompanyCity`: remains provider mapping layer (`companyId + cityId -> externalCityId/externalName`).

### Transitional (to de-authorize)

- `DeliveryFee`: no longer authoritative for route pricing/eligibility after cutover.
- `DeliveryFeeWarehouse`: no longer authoritative for visibility/links after cutover.

## Order Model Adjustments (Recommended)

Current order snapshots are directionally correct (`destinationCityId`, `destinationCityName`, `deliveryFeeAmount`).

Recommended additions for observability and historical pricing provenance:

- `pricingPolicyId Int?` (points to `CityPricingPolicy` used at commit)
- `pricingSource String?` (`CITY_POLICY`, `CITY_WAREHOUSE_OVERRIDE`)
- `routingDecision Json?` (candidate set + chosen reason)

These fields reduce ambiguity when debugging post-cutover incidents.

## Migration Sequence

### Phase S1: Additive Schema

1. Add new city-owned policy tables.
2. Keep legacy delivery-fee tables unchanged.
3. Add optional order provenance fields.

### Phase S2: Backfill from Legacy

1. Backfill `CityWarehousePolicy` from `DeliveryFeeWarehouse` + `DeliveryFee.cityId`.
2. Backfill `CityPricingPolicy` from best available per-city legacy fee rows (deterministic pick rule documented in migration SQL comments).
3. Mark conflicts into a report table/log for manual admin review.

### Phase S3: Dual-Read, Single-Write

1. Routing reads city-owned tables first.
2. Fallback to legacy tables only if no city-owned policy exists.
3. Admin writes for new edits go to city-owned tables only.

### Phase S4: Cutover

1. Remove fallback from routing/create/edit flows.
2. Enforce city-owned policy presence for active cities.
3. Keep legacy tables read-only for audit window.

Status update (2026-04-13):

- create-order and processing/edit save paths now route by canonical city and city-owned policy.
- city-name fee calculators are removed from active create/processing/edit commit paths.
- legacy multi-step edit components that depended on delivery-fee selection have been removed to prevent drift from canonical routing architecture.
- admin edit read model no longer requires `order.deliveryFee` relation for city snapshot display/state; shipped and warehouse in-delivery city table cells now read `destinationCityName`.
- internal delivery creation (admin + delivery portal) now uses canonical route snapshot and destination city snapshot (`routingDecision.deliveryType`, `destinationCityName`) instead of `deliveryFee.city` ownership assumptions.
- warehouse city visibility controls now read/write canonical `CityWarehousePolicy` using canonical `cityId` (warehouse admin UI no longer writes visibility to `DeliveryFeeWarehouse`).
- added S2 backfill migration SQL to seed `CityWarehousePolicy` and `CityPricingPolicy` from legacy `DeliveryFee` / `DeliveryFeeWarehouse` data with deterministic selection rules (`prisma/migrations/20260413235900_backfill_city_owned_routing_policy/migration.sql`).
- decommissioned runtime/app ownership of `DeliveryFeeWarehouse` and removed it from schema (`prisma/schema.prisma`), with cleanup migration (`prisma/migrations/20260414002000_drop_delivery_fee_warehouse/migration.sql`).
- delivery-fee admin warehouse linking now maps to city-owned warehouse pricing overrides (`CityWarehousePricingOverride`) rather than legacy fee-junction rows.

### Phase S5: Decommission Legacy Ownership

1. Remove legacy fee/link dependencies from code paths.
2. Optional: archive or drop legacy ownership columns/tables once stable.

## Service-Layer Changes

### New modules

- `src/lib/city-routing-policy/get-city-policy.ts`
- `src/lib/city-routing-policy/get-city-warehouse-eligibility.ts`
- `src/lib/city-routing-policy/resolve-city-fee.ts`

### Routing integration

- `src/lib/fulfillment-routing/route-order.ts` should consume city-owned policy resolvers.
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts` should persist policy provenance on commit.
- Edit/processing city update paths should stop calling city-name `calculateDeliveryFee` and use canonical city ID + policy resolver.

## Admin UX Surface Changes

### New City Policy Admin

- Manage city base pricing policy.
- Manage warehouse eligibility/visibility per city.
- Show provider mapping status per company (read-only link to delivery-company mappings).

### Delivery Company Admin

- Keep city sync/mapping controls.
- Remove ownership over platform pricing and warehouse-link toggles.

## Compatibility + Risk Guardrails

- During dual-read period, store `pricingSource` in orders to detect fallback usage.
- Add a health query/report: active cities missing city-owned policy.
- Add regression tests ensuring route choice no longer changes when legacy `DeliveryFee` rows are edited post-cutover.

## Testing Plan Additions

1. Unit: city policy resolver precedence (override > city default > fallback only before cutover).
2. Unit: warehouse eligibility and visibility filter correctness.
3. Integration: processing inline city edit uses city-owned policy and preserves destination city snapshot.
4. Integration: create-order route/fee remains stable when legacy `DeliveryFee` mutates (after cutover flag).

## Definition of Done for This Direction

1. City-owned tables are authoritative in create/edit/processing routing flows.
2. Delivery-company tables are integration-only.
3. No business fee/eligibility logic depends on city-name matching in delivery-fee utils.
4. Order snapshots include enough provenance to audit route/fee decisions.
