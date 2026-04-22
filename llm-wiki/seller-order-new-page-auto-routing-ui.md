# Seller New Order Page - Auto-Routing UI Notes

## Scope

`/dashboards/seller/orders/new` should align with warehouse-agnostic routing.

## Current Behavior (after update)

- Manual warehouse selector removed from seller new-order UI.
- Seller flow is now customer-first then product-first, with city/routing finalized after cart composition.
- Product selection reads aggregate stock across seller-eligible warehouses (`isVisibleToSeller=true`) plus system main warehouse (`isSystem=true`).
- City selection in step 3 triggers route preview against current cart items and resolves routed warehouse + delivery fee.
- Delivery fee is intentionally hidden until route context is finalized with selected city and current items.
- Final order creation is gated behind a confirmation dialog showing route, fees, totals, and item summary.

## Why

Matches confirmed direction in:

- `llm-wiki/main-warehouse-strategy.md`
- `llm-wiki/city-domain-and-routing-principles.md`

Seller should not choose warehouse directly; backend route resolution is authoritative.

## Implementation Touchpoints

- Seller page:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/page.tsx`
- Seller creation component:
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Shared route preview/action used by seller flow:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`

## UX Notes

- Added explicit "Auto-routing flow" hint card on seller page.
- Added inline badge in seller creation component indicating auto-routing mode.
- Seller product list switched from warehouse-bound product grid to aggregated product/variant cards for warehouse-agnostic add-to-cart.
- Added explicit city+routing finalization section between cart and summary.
- Create button opens a pre-create summary dialog before commit.
