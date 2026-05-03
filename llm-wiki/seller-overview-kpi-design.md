# Seller Overview KPI Design

## Scope

This page covers the KPI strip on seller overview route:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/overview/page.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/_components/dashboard-stats-cards.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/_lib/dashboard-queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/seller/types.ts`

## Design Layer

- KPI card styling is intentionally aligned to the v0 reference repo at `../b_BO0AkexRGLB`.
- The seller overview keeps existing server-side data loading and route structure.
- Only the KPI presentation layer and KPI definitions were changed; the charts and surrounding overview sections remain on the existing Maroc Affiliate implementation.

## KPI Sections

The overview KPI block is organized into three sections:

1. `Overall performance`
2. `Order status`
3. `Withdrawals`

The top row uses four large cards:

- `Turnover (Delivered)`
- `Total Orders`
- `Total Net Benefit`
- `Delivery Rate`

The status grid includes:

- `Not Confirmed`
- `Processing`
- `Waiting Pickup`
- `In Progress`
- `Completed`
- `Returned`
- `Cancelled`

The withdrawal section includes:

- `Total Orders Withdrawn`
- `Total Orders Not Withdrawn`

## Metric Definitions

- `totalRevenue` on overview now means delivered turnover only:
  - source: `Order.totalPrice`
  - filter: seller-scoped, selected period, `Order.status = COMPLETED`
- `totalNetBenefit` is seller net benefit from non-voided `OrderBenefit` records in the selected period.
- `deliveryRate` currently uses the same finalized-outcome formula previously used by `successRate`:
  - `completed / (completed + returned + cancelled) * 100`
- `waitingPickupOrders` comes from seller delivery orders whose `currentInternalStatus = WAITING_PICKUP`.
- `withdrawnOrdersCount` counts non-voided completed-period `OrderBenefit` rows with `withdrawalStatus = WITHDRAWN`.
- `notWithdrawnOrdersCount` counts non-voided completed-period `OrderBenefit` rows with `withdrawalStatus IN (AVAILABLE, REQUESTED, APPROVED)`.

## Notes

- `successRate`, `avgOrderValue`, `availableForWithdrawal`, and `pendingWithdrawal` still exist in the dashboard stats contract for compatibility, but they are no longer shown in the overview KPI block.
- `inDeliveryOrders` keeps the same underlying data; only the overview KPI label changed from `In Delivery` to `In Progress`.
- Localized KPI copy lives in:
  - `src/data/dictionaries/en/dashboards/seller.json`
  - `src/data/dictionaries/fr/dashboards/seller.json`
  - `src/data/dictionaries/ar/dashboards/seller.json`
