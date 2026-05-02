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
- Seller flow is warehouse-agnostic at the UI layer. The page only loads dictionary data; fulfillment warehouse selection is deferred to route preview / create-time resolution.

## UI Stack (Seller)

- Main seller client component: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`.
- Warehouse selector is removed from seller create/edit split-group UX.
- Customer form, product grid/dialog, cart table, and notes reuse admin order creation components from `admin/orders/new/_components/*`.
- Seller computes local UI totals/profit, resolves city + route after cart composition, then submits through shared admin actions.
- Product selection cards now surface the effective product selling price directly in the grid. In seller-scoped flows, that price comes from seller-specific pricing when configured; in admin/warehouse edit flows for a seller-owned order, the grid now reuses the same seller visibility/pricing query instead of falling back to base product pricing (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`).
- Split-order edit bootstrap now preserves the original confirmation state from the anchor order across both initial customer-form hydration and the follow-up automatic customer lookup. Confirmed orders stay checked on entry instead of being silently cleared by passive customer-info refreshes, and force-confirmed orders stay in force-confirm mode unless current risk evaluation explicitly overrides them (`src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`).

## Customer + City + Delivery Fee Resolution

- Customer form component: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx`.
- City selector component: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/city-selector.tsx`.
- Seller create flow renders city selection after cart composition and calls `CitySelector` with `warehouseId={undefined}`.
- City options are fetched through the shared city search action and filtered by canonical city policy / warehouse eligibility rules in `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`.
- Fee and route preview are resolved server-side via canonical city routing (`previewOrderRoute`) and city-owned pricing policy (`src/lib/fulfillment-routing/route-order.ts`, `src/lib/city-routing-policy/resolve-city-pricing.ts`).

## Current Fee Calculation Path (Seller Deep Dive)

Seller flow is cart-first and computes fee after city finalization:

1. Seller enters customer identity/address data without choosing a warehouse.
2. Seller adds products from aggregated seller-visible stock.
3. Seller selects destination city.
4. Seller flow calls `previewOrderRoute({ destinationCityId, items, sellerScoped: true })` and stores:
   - `deliveryFeeId`,
   - calculated amount,
   - local vs inter-city flag,
   - routed warehouse and pricing provenance snapshots.
5. Seller submit sends shared payload to `createOrder` with:
   - `warehouseId`,
   - routed per-item stock chosen server-side at create time,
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

- Seller, admin, and warehouse single-order edit pages now all normalize through `ensureSingleOrderSplitGroup(...)` and the unified `SellerOrderCreation` edit path (`src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/[id]/edit/page.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/page.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/orders/[id]/edit/page.tsx`).
- Split-group seller edit now dispatches to `SellerSplitOrderEdit`, which reuses the seller create flow with preloaded group data and submits through `editOrderGroup` (`src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-split-order-edit.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`).
- `editOrderGroup` reverses stock for all editable children, re-runs single/split routing inside one transaction, creates replacement order(s), then marks the old children `CANCELLED` with replacement notes. This keeps audit links and stock movement history intact.
- Edit-mode route preview and submit-time validation now add back the edited group’s own stock before checking availability, and routing can still consider the group’s original fulfillment warehouses even when seller visibility would otherwise hide them. This prevents pricing/customer-only edits from failing with false stock errors while keeping transactional stock revalidation in `editOrderGroup` authoritative (`src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`, `src/lib/fulfillment-routing/route-order.ts`, `src/lib/fulfillment-routing/plan-split-order.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/queries.ts`).
- The same edit-stock credit is now applied inside the product dialog variant matrix, so removing a line from the cart immediately makes that variant addable again during the same edit session instead of leaving it stuck at zero available (`src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`).
- Replacement orders created by `editOrderGroup` now keep seller identity stable for order-number generation, notifications, and split-group creator lineage instead of attributing the replacement set to the acting admin/warehouse user (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/queries.ts`).
- Admin processing table allows inline city update which recalculates delivery fee while retaining the same fulfillment warehouse (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/processing-orders-table-columns.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`).

## Split Order Group UI (Option A — Visual Link) (2026-04-22)

Split children are shown as individual rows in all order tables with a visual link to siblings.

### What was done

- Added `splitGroup` (with sibling order list) to `getOrders`, `getInDeliveryOrdersWithoutDelivery`, `getOrderById`, and `getOrderForEdit` queries (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/queries.ts`, `.../[id]/edit/_lib/queries.ts`).
- Updated `OrderWithRelations` type to include `splitGroup` (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components/orders-table-columns.tsx`).
- Created reusable `SplitGroupBadge` component (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_components/split-group-badge.tsx`) — small inline badge next to order number, links to filtered table view.
- Integrated `SplitGroupBadge` into every order table column set:
  - new-orders-table-columns.tsx (admin + seller + warehouse)
  - processing-orders-table-columns.tsx (admin + seller + warehouse)
  - in-delivery-orders-table-columns.tsx (admin)
  - warehouse-in-delivery-orders-table-columns.tsx (warehouse)
  - orders-table-columns.tsx (legacy general)
- Added split group notice banner to `SinglePageOrderEdit` (edit page for admin/seller/warehouse) showing sibling order numbers with warehouse and link.
- Added split group notice banner to `UnifiedOrderDetails` (detail page for admin/seller) showing sibling order numbers with link.
- Updated `OrderForEdit` type to include `splitGroup` (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/types.ts`).
- Updated `UnifiedOrder` type to include `splitGroup` (`src/components/orders/unified-order-details.tsx`).
- Fixed `customerId: 0` Zod validation bug in split order creation (`src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx`, `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`).

### How it works

- Each split child is a normal single-warehouse order with `splitGroupId` linking to `OrderSplitGroup`.
- In tables: a small `Split (2)` badge appears next to the order number when the order belongs to a group of 2+.
- In detail/edit: a blue info banner shows all sibling orders with links to navigate between them.
- No table restructuring — each order remains its own row with its own actions.

### Future evolution

- Option B (grouped rows with expand/collapse) is the next step if UX requires it.
- Bulk status operations on split groups could be added later (confirm all, cancel all).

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
- Local-fee classification is now additionally constrained by the warehouse's own city identity: a warehouse must be city-linked **and** its normalized `Warehouse.city` must match the destination canonical city before `CityPricingPolicy.localFee` is applied. This prevents catch-all warehouses like `Main Warehouse (city = "System")` from incorrectly producing `LOCAL` / zero-fee previews for every linked city.
- Routing rank now prioritizes local first, then city warehouse policy priority, then global warehouse routing priority, then fee tie-breakers. If a city has no warehouse-policy rows, all active candidate warehouses are allowed as fallback.
- Seller variant add flow now has per-cell loading state with `try/catch/finally` cleanup to avoid stuck loading chips when stock fetch fails.
- Remaining route helper contract is covered by targeted tests:
  - `tests/unit/city-pricing-source.test.ts`
  - `tests/unit/fulfillment-routing.test.ts`
  - `tests/unit/order-create-routing-resolution.test.ts`
  - `tests/integration/order-create-city-policy-routing.test.ts`
