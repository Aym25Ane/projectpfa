# Internal Delivery Routing and Company Decoupling Plan

## Related Notes

- [City Domain and Routing Principles](./city-domain-and-routing-principles.md)
- [City-Owned Routing Schema Plan](./city-owned-routing-schema-plan.md)
- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md)
- [Delivery Company Lifecycle Safety Notes](./delivery-company-lifecycle-safety-notes.md)
- [Workflows](./workflows.md)

## Scope

This note explains the current internal-delivery failure mode, the real coupling between the cities page and the warehouses page, and the recommended architecture to fix it without reintroducing provider-first routing.

## Implemented State (2026-05-07)

The following parts of this plan are now implemented:

- `DeliveryCompany.isInternal` was removed from the schema and admin delivery-companies surface.
- admin processing defaults now use current city `Local Links` semantics instead of delivery-company internal flags
- `Warehouse.city` is no longer used by route classification to decide `LOCAL` vs `INTER_CITY`
- manual admin internal handoff is no longer blocked by `routingDecision.deliveryType === "LOCAL"`
- delivery personnel request/available-order checks now use current local-link state instead of only trusting the saved route snapshot

The current local-link source remains `CityWarehousePricingOverride`, because that is what the cities page `Local Links` UI writes today.

## Follow-up Runtime Note (2026-05-07)

After removing `DeliveryCompany.isInternal` from the schema, the admin delivery-companies surface needed one more hardening pass:

- delivery-company list/detail reads now use explicit Prisma `select` payloads instead of relying on default scalar selection
- delivery-company table sort parsing now allow-lists valid sort fields so stale query params cannot request removed columns

Canonical files:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/validations.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/statuses/_lib/queries.ts`

## Product Clarification (2026-05-07)

The intended product behavior is now clarified as:

1. Internal delivery will be removed from the delivery-companies integration model.
2. `Warehouse.city` is descriptive only and must not be used as routing/business logic authority.
3. A city should default to internal delivery when that city is linked to the fulfillment warehouse through the cities page `Local Links`.
4. Admin can still manually switch any processing order between internal and external delivery, regardless of the default suggestion.

This clarification means the current code has a stronger mismatch than originally documented.

## Executive Summary

The current issue is not just "missing internal delivery company data".

The actual problem is that the codebase still mixes three separate responsibilities:

1. city-owned business routing (`CityPricingPolicy`, `CityWarehousePolicy`)
2. warehouse operational assignment
3. external provider compatibility (`DeliveryCompany`, `DeliveryCompanyCity`, legacy `DeliveryFee`)

Because those concerns are coupled, a warehouse without a delivery company cannot participate in route selection, even for internal/local delivery. At the same time, the internal-delivery send action only accepts orders whose saved `routingDecision.deliveryType` is `LOCAL`.

That makes the system behave like this:

- the UI can suggest or allow internal delivery,
- but the route engine may have already excluded the local/internal warehouse,
- so the order is saved as `INTER_CITY`,
- and the internal-delivery action rejects it later.

## Confirmed Current State (2026-05-07)

Live database observations from the configured environment:

- `DeliveryCompany` currently contains only:
  - `Ozone Express`
  - `G-LOG`
- there is no internal company row
- `Warehouse` currently contains:
  - `FES2` with `city = FES` and `deliveryCompanyId = null`
  - `Main Warehouse` with `city = System` and `deliveryCompanyId = 1` (`Ozone Express`)
- the reported failing order `NOUR 1_2026-05-04_288497` is stored with:
  - `status = PROCESSING`
  - `destinationCityName = Rabat`
  - `fulfillmentWarehouseId = 3`
  - `routingDecision.deliveryType = INTER_CITY`
- `CityWarehousePolicy` marks warehouse `3` eligible for both `Fes` and `Rabat`
- `CityPricingPolicy` exists for both `Fes` and `Rabat`
- `Main Warehouse` is the only warehouse participating in those city-policy rows right now

This means the current rejection is caused by the saved route snapshot being `INTER_CITY`, not directly by the absence of an internal company row.

## Where the Coupling Lives Today

### 1. Route selection still requires a warehouse delivery company

The route engine in `src/lib/fulfillment-routing/route-order.ts` does two different things in the same pass:

- it resolves city-owned pricing through `resolveCityPricingForWarehouse`
- it also requires a legacy `DeliveryFee` reference through `resolveLegacyDeliveryFeeReference`

If a warehouse has no `deliveryCompanyId`, `resolveLegacyDeliveryFeeReference` returns `null`, and that warehouse is skipped entirely.

That means a warehouse cannot be selected for routing unless it has a delivery company, even if:

- stock is available
- `CityWarehousePolicy` marks it eligible
- the warehouse city matches the destination city

### 2. "Local route" is based on warehouse city identity, not city local-link intent

`src/lib/fulfillment-routing/route-order.ts` promotes a route to `LOCAL` only when all of the following are true:

- the warehouse is eligible for the destination city
- pricing comes from city policy
- the warehouse city matches the destination city after normalization
- the city policy has a defined `localFee`

That does not match the clarified product rule, because `Warehouse.city` is intended to be descriptive only.

### 3. Internal delivery is enforced later, using the saved route snapshot

The internal-delivery admin action in `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions.ts` rejects any order where:

- `order.routingDecision.deliveryType !== "LOCAL"`

This is where the user sees:

- `Not eligible for internal delivery (not a local route)`

With the clarified product rule, this gate is incorrect. Manual admin override is supposed to be allowed.

### 4. The processing dialog is more permissive than the server action

`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/delivery-routing-dialog.tsx`:

- suggests `INTERNAL` when either the warehouse company is internal or the route snapshot is `LOCAL`
- allows manual switching for non-internal-company orders

So the UI can let the operator choose internal delivery for an order that the server will still reject.

### 5. Cities-page "Local Links" and routing do not use the same source of truth

The cities page labels local links from:

- `CityWarehousePricingOverride`

Current city create/update actions persist `linkedWarehouseIds` by creating/updating:

- `CityWarehousePricingOverride`

But route eligibility is filtered from:

- `CityWarehousePolicy`

And local classification is still further constrained by:

- `Warehouse.city`
- active `CityPricingPolicy.localFee`

So the current UI label `Local Links` does not map cleanly to the routing rule the user expects.

### 6. Warehouse-to-city admin depends on delivery-company city mappings

The warehouse admin flow in `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts` loads city options from:

- `DeliveryCompanyCity`

and blocks most routing mapping actions when `warehouse.deliveryCompanyId` is missing.

So the warehouses page is still provider-scoped, even though the long-term routing model is city-owned.

### 7. The cities page and warehouses page are not aligned in responsibility

The cities page actions in `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts` currently manage:

- `City`
- `CityPricingPolicy`
- `CityWarehousePricingOverride`

They do not own `CityWarehousePolicy` in a clear, complete way.

The warehouses page owns `CityWarehousePolicy`, but only through delivery-company city mappings.

That split is the main admin-model confusion.

## Root Cause

The root cause is an overloaded meaning of `Warehouse.deliveryCompanyId`.

Today that single field is acting as all of the following:

- the warehouse's external provider
- a prerequisite for route selection
- the source of city visibility options in warehouse admin
- an indirect requirement for legacy `DeliveryFee` anchoring

That is too much responsibility for one relation.

## Why This Broke in Your Environment

Your live setup exposes the flaw clearly:

- `FES2` looks like the warehouse that should support local/internal delivery for Fes-area routes
- but `FES2` has no `deliveryCompanyId`
- so the route engine excludes it before evaluating it as a local candidate
- `Main Warehouse` is used instead because it has a provider and policy rows
- but `Main Warehouse.city = System`, so it cannot become `LOCAL`
- the order is saved as `INTER_CITY`
- the internal send action later rejects it

So the missing internal company is not the only issue. The real issue is that company assignment is still blocking routing participation.

## Revised Target Architecture

### Principle

Internal-delivery defaulting must come from canonical city local links, not from delivery-company presence and not from `Warehouse.city`.

### Responsibility Split

Use this separation consistently:

- `City` + city-owned local-link relation
  - own canonical city identity, platform pricing, and default internal/local linking
- `CityWarehousePolicy`
  - owns which warehouses can serve which cities, plus priority
- `Warehouse`
  - owns stock and operational fulfillment identity
- `DeliveryCompany` + `DeliveryCompanyCity`
  - own only external-provider integration metadata

### What route selection should depend on

The route engine should choose a warehouse from:

- stock availability
- `CityWarehousePolicy`
- city-owned local-link/defaulting
- `CityPricingPolicy`
- warehouse priority
- canonical city rules only

It should not require `warehouse.deliveryCompanyId` in order to produce a valid route.
It should not use `Warehouse.city` to decide whether a route is internal/local.

### What external handoff should depend on

Only when sending to an external company should the system require:

- `warehouse.deliveryCompanyId`
- `DeliveryCompanyCity`
- provider-compatible fee/reference data

That check belongs in the external handoff action, not in core route selection.

## Recommended Implementation Plan

### Phase 1: Stabilize behavior quickly

Goal: remove operator confusion and make internal routing workable without a large schema migration.

1. Tighten the processing dialog.
   - Only allow manual switch to internal when the order is truly eligible.
   - If current rules stay "internal == local only", disable the toggle for non-`LOCAL` orders and explain why inline.
   - Canonical file: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/delivery-routing-dialog.tsx`

2. Add an explicit "recompute route" path for processing orders.
   - If city/warehouse configuration changes after order creation, admins need a safe way to refresh `routingDecision`, `deliveryFeeAmount`, `pricingPolicyId`, and `fulfillmentWarehouseId` if needed.
   - Canonical files: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`, `src/lib/fulfillment-routing/route-order.ts`

3. Seed one system internal company for UI consistency only.
   - This is useful for admin clarity and reporting.
   - It should not remain a hard prerequisite for internal route eligibility.
   - This is an operational patch, not the architecture fix.

4. Fix warehouse-city admin so internal-capable warehouses can be mapped without an external provider.
   - The warehouses page should be able to manage `CityWarehousePolicy` even when `deliveryCompanyId` is null.
   - `DeliveryCompanyCity` should remain required only for external-provider operations.

### Phase 2: Decouple routing from provider compatibility

Goal: make city-owned routing the real source of truth.

1. Update `resolveOrderRoute` so warehouses are not skipped when `deliveryCompanyId` is null.
   - The warehouse should remain routable if stock and city policy allow it.

2. Move legacy `DeliveryFee` dependency out of route selection.
   - Current blocker: `Order.deliveryFeeId` is still required in `prisma/schema.prisma`.
   - Best intermediate approach:
     - allow route selection to produce authoritative pricing from city policy,
     - use a platform compatibility fee reference for order persistence if needed,
     - reserve provider-specific resolution for the external handoff step.

3. Treat `routingDecision`, `pricingPolicyId`, `pricingSource`, and `deliveryFeeAmount` as the authoritative pricing/routing snapshot.
   - `deliveryFeeId` becomes compatibility data, not business-routing authority.

### Phase 3: Clean data model and admin ownership

Goal: align UI ownership with the actual architecture.

1. Cities page owns:
   - city CRUD
   - city pricing
   - optional bulk assignment of warehouse eligibility

2. Warehouses page owns:
   - per-warehouse city eligibility
   - visibility
   - priority
   - operational internal-delivery capabilities

3. Delivery companies page owns:
   - external provider metadata
   - external city mapping
   - status mapping
   - API credentials

No page should need to impersonate another domain's source of truth.

## Current Mismatch Against Clarified Product Rules

The current code still disagrees with the clarified requirements in these places:

1. Processing suggestion logic:
   - still references internal delivery company state in `delivery-routing-dialog.tsx`
   - should default from city local-link semantics instead

2. Server internal-delivery enforcement:
   - still blocks manual internal assignment unless `routingDecision.deliveryType === "LOCAL"`
   - this contradicts the clarified "admin can freely switch" rule

3. Route classification:
   - still uses `Warehouse.city` and `CityPricingPolicy.localFee`
   - this contradicts the clarified "do not use warehouse city as routing authority" rule

4. Cities-page local links:
   - currently write `CityWarehousePricingOverride`
   - but the intended business meaning is an internal/local linkage rule
   - this should be represented by the actual routing/defaulting model, not just a pricing override table

5. Warehouse-city admin:
   - still depends on `DeliveryCompanyCity`
   - this contradicts removing internal delivery from delivery-company integration

## Concrete Next Steps

1. Remove internal-company assumptions from processing and routing decisions.
2. Stop using `Warehouse.city` in route classification for internal/local defaulting.
3. Re-model cities-page `Local Links` as the true source of internal default eligibility.
4. Allow admin manual override to internal or external regardless of the default route suggestion.
5. Keep delivery-company requirements only for external handoff/integration.

## Canonical Code Paths

- `src/lib/fulfillment-routing/route-order.ts`
- `src/lib/city-routing-policy/resolve-city-pricing.ts`
- `src/lib/city-routing-policy/get-city-warehouse-policy.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/delivery-routing-dialog.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/actions.ts`
- `prisma/schema.prisma`
