# City Warehouse Priority Routing Plan

## Related Notes

- [City Domain and Routing Principles](./city-domain-and-routing-principles.md)
- [City-Owned Routing Schema Plan](./city-owned-routing-schema-plan.md)
- [Wave B City + Routing Blueprint](./wave-b-city-routing-blueprint.md)
- [Seller Order Creation Flow](./seller-order-creation-flow.md)

## Goal

Introduce a deterministic routing algorithm where city-level warehouse priority drives warehouse selection after local-fee precedence, with global warehouse priority as fallback when higher-ranked city warehouse candidates cannot fulfill stock.

## Current Behavior (Baseline)

- Route resolution is implemented in `src/lib/fulfillment-routing/route-order.ts`.
- Current ranking order is: local first, then lower fee amount, then preferred warehouse, then warehouse id.
- Candidate warehouses are filtered by city policy visibility/eligibility set from `getEligibleWarehouseSetForCity` (`src/lib/city-routing-policy/get-city-warehouse-policy.ts`).
- `CityWarehousePolicy.priority` exists in schema but is not currently consumed by routing.
- City policy management UI currently exposes visibility toggles but not priority controls (`src/app/[lang]/(dashboard-layout)/dashboards/admin/warehouses/_components/warehouse-city-visibility.tsx`).

## Proposed Routing Algorithm

### Precedence

1. Local-fee condition first.
2. City-to-warehouse priority second.
3. Global warehouse priority third.
4. Fee amount and deterministic id tie-breakers last.

### Candidate Build

For one `destinationCityId` and full cart:

1. Load active warehouses (seller-scoped if seller flow).
2. Filter by city policy candidates (`isVisible=true` and `isEligible=true`) for the destination city.
3. For each candidate, verify full cart stock fulfillment (`all items` in the same warehouse).
4. Resolve effective pricing:
   - city-warehouse override first,
   - city policy base otherwise,
   - city policy local fee only when warehouse is city-linked and local fee is active.

### Rank Tuple

Use lexicographic rank for each feasible candidate:

- `localBucket` (`0` if local, `1` otherwise)
- `cityPriority` (from `CityWarehousePolicy.priority`, lower is better)
- `warehousePriority` (from global warehouse priority field, lower is better)
- `effectiveFeeAmount` (lower is better)
- `warehouseId` (stable deterministic tie-break)

This ensures strict local-first behavior while still honoring city routing intent.

## Admin Configuration Model

### City-Level Configuration (Primary)

For each city + warehouse relation, manage:

- `isVisible`: controls city discoverability for that warehouse in selectors.
- `isEligible`: controls whether routing may pick that warehouse for that city.
- `priority`: ordering weight for city-specific fallback chain.

Recommended UI surface: city-centric matrix/table in admin Cities module, because routing starts from selected city.

### Warehouse-Level Configuration (Fallback)

Add warehouse-level global fallback ordering field (example: `Warehouse.routingPriority`).

- Used only after local bucket and city priority in ranking.
- Provides deterministic ordering when city priorities tie or are absent.

## Eligibility Notes (Operational Meaning)

Eligibility and visibility are separate controls and should remain separate.

- `isVisible` is UX-facing: whether the city should appear for that warehouse in city selectors.
- `isEligible` is routing-facing: whether the warehouse is legally/operationally allowed to fulfill the city.

Routing should only consider warehouses where both are true for that city. This prevents accidental routing to hidden or operationally blocked warehouses.

### Practical Uses of `isEligible`

- Temporary warehouse-service restrictions for specific cities.
- Operational blackouts while keeping city discoverability for planning.
- Controlled rollout of new city coverage without deleting mappings.
- Safety valve during incidents (disable routing candidate without touching pricing records).

## Tradeoffs

### Benefits

- More predictable operational routing decisions for each city.
- Cleaner incident response (flip eligibility/priority instead of changing pricing).
- Better alignment with warehouse ownership and SLA planning.

### Costs/Risks

- Higher admin configuration overhead across many city-warehouse pairs.
- Misconfiguration risk (bad priorities can increase delivery cost).
- Need stronger validation to avoid ambiguous policies.

### Mitigations

- Add bulk actions (set sequential priorities, enable/disable eligibility in batch).
- Add diagnostics for cities with no eligible warehouses.
- Persist route decision snapshot in `Order.routingDecision` for debugging.

## Implementation Plan

1. Extend schema and services:
   - consume `CityWarehousePolicy.priority` in route ranking,
   - add warehouse global priority field and migration,
   - keep city policy local-fee precedence rules unchanged.
2. Admin UI updates:
   - add city-warehouse priority + eligibility editor in Cities module,
   - optionally expose warehouse global priority in Warehouses module.
3. Routing refactor:
   - move from fee-first to local -> city priority -> warehouse priority ranking,
   - keep full-cart stock feasibility gate as hard requirement.
4. Search/select alignment:
   - align `searchDeliveryCities` behavior with explicit policy model.
5. Testing:
   - unit: rank precedence matrix and tie-breakers,
   - integration: multi-item large carts with fallback chain and no partial writes.

## Test Matrix Additions

- Local candidate with worse city priority should still win over non-local.
- City priority #1 insufficient stock should fall back to #2.
- Equal city priority should use global warehouse priority.
- Equal priorities should use fee then id tie-break deterministically.
- Ineligible warehouse must never be selected even if cheapest.
- Hidden warehouse-city pair must not appear in selectors for that warehouse context.

## Open Decisions

1. Strict policy mode:
   - should city priority always beat cheaper fee within same local bucket?
2. Missing-policy mode:
   - for city with no `CityWarehousePolicy` rows, allow fallback or fail closed?
3. Preferred warehouse behavior:
   - keep as tie-break only, or remove to fully enforce policy ranking?

## Decision Update (2026-04-14)

Confirmed behavior:

1. City priority beats fee, unless local fee is applied.
2. If city has no explicit policy rows, allow all warehouses as lowest-priority fallback.
3. Global warehouse priority applies only when city priorities tie or are missing.

Implementation alignment notes:

- Route rank now follows:
  - local bucket,
  - city warehouse priority,
  - global warehouse routing priority,
  - fee,
  - preferred warehouse tie-break,
  - warehouse id.
- Eligibility remains hard gating when city policy rows exist.
- Admin city-visibility panel now exposes eligibility and city-priority controls per city/warehouse row.
- Routing policy ownership moved to warehouse update flow; city-level dialog is deprecated.
