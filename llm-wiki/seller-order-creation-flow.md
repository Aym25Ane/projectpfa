# Seller Order Creation Flow

## Related Notes

- [Warehouse Fulfillment System](./warehouse-fulfillment-system.md)
- [Fulfillment Routing Evolution Notes](./fulfillment-routing-evolution-notes.md)
- [Main Warehouse Strategy](./main-warehouse-strategy.md)
- [Main Warehouse Cutover Plan](./main-warehouse-cutover-plan.md)
- [Split Order Suggestion Plan](./split-order-suggestion-plan.md)

## Scope

This page documents how seller dashboard order creation currently works and which shared modules it depends on.

## Entry Route and Access

- Seller create page: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/page.tsx`.
- It fetches warehouses using shared admin query `getWarehousesForOrder({ sellerVisibleOnly: true })`, so seller creation is restricted to active seller-visible warehouses with stock.
- If no warehouse is available, the flow stops with an empty-state warning.

## UI Stack (Seller)

- Main seller client component: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`.
- Warehouse selector is mandatory and auto-selects first warehouse.
- Customer form, product grid/dialog, cart table, and notes reuse admin order creation components from `admin/orders/new/_components/*`.
- Seller computes local UI totals/profit and submits order payload with selected warehouse, selected city fee, and items.

## Customer + City + Delivery Fee Resolution

- Customer form component: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx`.
- City selector component: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/city-selector.tsx`.
- City options are fetched by `searchDeliveryCities(warehouseId, ...)`, filtered by canonical city mapping (`DeliveryCompanyCity`) plus warehouse city policy visibility/eligibility (`CityWarehousePolicy`) (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`).
- Fee and route preview are resolved server-side via canonical city routing (`previewOrderRoute`) and city-owned pricing policy (`src/lib/fulfillment-routing/route-order.ts`, `src/lib/city-routing-policy/resolve-city-pricing.ts`).

## Current Fee Calculation Path (Seller Deep Dive)

Seller flow is warehouse-first and computes fee before submit:

1. Seller picks warehouse in `seller-order-creation.tsx`.
2. Shared customer form (`customer-info-form.tsx`) calls city selector with `warehouseId`.
3. City selector loads options from `searchDeliveryCities(warehouseId, ...)`:
   - warehouse must have `deliveryCompanyId`,
   - cities come from active canonical mappings for that company,
   - city visibility/eligibility follows `CityWarehousePolicy` (default visible+eligible when no policy row exists).
4. On city select, form calls `previewOrderRoute({ destinationCityId, preferredWarehouseId, items })` and stores:
   - `deliveryFeeId`,
   - calculated amount,
   - local vs inter-city flag,
   - routed warehouse and pricing provenance snapshots.
5. Seller submit sends shared payload to `createOrder` with:
   - `warehouseId`,
   - per-item `warehouseStockId`,
   - `deliveryFeeId` and `deliveryFeeAmount`.

## Routing Hardening Coverage

- Integration coverage now validates warehouse-agnostic create-order routing against city-owned policy data across city search, route preview, and transactional commit (`tests/integration/order-create-city-policy-routing.test.ts`).
- Coverage explicitly includes preview/create drift cases:
  - city policy changes between preview and create (create-time route re-resolution),
  - stock drift between preview and create (reroute when possible, hard-fail when not possible),
  - city selector eligibility behavior (`searchDeliveryCities`) for both policy-gated and no-policy fallback paths.

## Split Suggestion Fallback (2026-04-18)

- Seller create flow now attempts split planning when single-warehouse preview fails:
  - first call: `previewOrderRoute(...)`,
  - fallback call on failure: `previewSplitOrderPlan(...)`,
  - file: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`.
- Seller can review and confirm split suggestion from a dedicated confirmation dialog.
- Split creation is server-authoritative via `createSplitOrders(...)` in shared admin order actions:
  - route planning and stock validation are recomputed transactionally at create time,
  - each split child remains a normal single-warehouse order,
  - no partial writes on failure.
- Split planning engine path:
  - `src/lib/fulfillment-routing/plan-split-order.ts`.
- Feature flag gate:
  - split suggestion UI/action paths are enabled only when `NEXT_PUBLIC_ENABLE_SPLIT_ORDER_SUGGESTION=true`.
- Split traceability:
  - split children are linked through `OrderSplitGroup` (`Order.splitGroupId`) for reporting/support traceability.

## Shared Order Creation Action

- Seller submits directly to admin shared action `createOrder` (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`).
- Validation requires:
  - `warehouseId`
  - `deliveryFeeId`
  - positive `deliveryFeeAmount`
  - each item tied to `warehouseStockId`
    (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/validations.ts`).
- Transaction behavior:
  - validates real-time stock by `warehouseStockId`
  - creates order with `fulfillmentWarehouseId`
  - creates items with `warehouseStockId`
  - updates reservation or quantity depending on status
  - writes stock movements.

## Edit Flow

- Seller edit route delegates to shared admin edit stack and only allows specific statuses (`src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/[id]/edit/page.tsx`).
- Admin processing table allows inline city update which recalculates delivery fee while retaining the same fulfillment warehouse (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/processing-orders-table-columns.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`).

## Key Implications for Future Routing Changes

- Seller flow is a thin layer over admin order modules; changing fulfillment behavior must be implemented in shared admin actions/queries and then reflected in seller UX.
- Any removal of warehouse choice from seller UI still requires a deterministic internal fulfillment assignment before persistence under current schema.

## Direction Update (2026-04-13)

The fee/link ownership model is being shifted:

- Pricing rules and warehouse-city links move to canonical city-domain ownership.
- Delivery-company models keep only provider integration mapping concerns.
- Seller flow should consume city-domain routing preview/commit outputs, not delivery-company fee calculators.

## Direction Update (2026-04-14)

Seller `/dashboards/seller/orders/new` now follows a city-finalized confirmation flow:

1. Capture customer identity/address data without selecting city.
2. Add products from aggregated seller-visible + system-main inventory pool (warehouse hidden from seller).
3. Select city and preview route using current cart items.
4. Display delivery fee only after route is resolved.
5. Require pre-create confirmation dialog (route + fee + totals + items) before transactional create.

Implementation touchpoints:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts` (`getSellerRoutableProductsForOrder`)
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx` (city selector hide/delivery preview toggle support)

Stabilization notes:

- City-policy local fee application is finalized in route resolution (not in `resolveCityPricingForWarehouse`), so city policy resolver now always returns base/inter-city for `CITY_POLICY`; `resolveOrderRoute` applies local fee only for city-linked warehouse candidates.
- Routing rank now prioritizes local first, then city warehouse policy priority, then global warehouse routing priority, then fee tie-breakers. If a city has no warehouse-policy rows, all active candidate warehouses are allowed as fallback.
- Seller variant add flow now has per-cell loading state with `try/catch/finally` cleanup to avoid stuck loading chips when stock fetch fails.
- Remaining route helper contract is covered by targeted tests:
  - `tests/unit/city-pricing-source.test.ts`
  - `tests/unit/fulfillment-routing.test.ts`
  - `tests/unit/order-create-routing-resolution.test.ts`
  - `tests/integration/order-create-city-policy-routing.test.ts`
