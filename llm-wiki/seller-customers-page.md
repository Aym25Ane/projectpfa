# Seller Customers Page

## Scope

This page documents the seller-scoped customers directory at `/dashboards/seller/customers`.

## Goal

The page gives sellers a lightweight CRM view of customers who already have at least one order created by that seller.

It is intentionally separate from the shared admin/warehouse customers table because seller needs are different:

- seller-only data scope,
- relationship-oriented summary cards,
- repeat / inactive / risk filtering,
- detail drawer with recent orders and most ordered products.

## Entry Route

- Route: `src/app/[lang]/(dashboard-layout)/dashboards/seller/customers/page.tsx`
- Main client shell: `src/app/[lang]/(dashboard-layout)/dashboards/seller/customers/_components/customers-page-client.tsx`

## Seller Scope Rule

Only customers with at least one matching seller order are shown.

Canonical ownership rule:

- `Order.sellerId = effectiveSellerId`
- `Order.customerId = Customer.id`

Team members inherit the parent seller scope through:

- `src/lib/data-scope.ts` (`getEffectiveSellerId`)

## Permission Model

The page is protected by a dedicated seller permission:

- `seller:customers:view`

Enforcement points:

- page gate: `src/app/[lang]/(dashboard-layout)/dashboards/seller/customers/page.tsx`
- server queries: `src/app/[lang]/(dashboard-layout)/dashboards/seller/customers/_lib/queries.ts`
- seller navigation visibility: `src/configs/navigation-permissions.ts`

Baseline seeding:

- `prisma/seed.js`

Operational sync script:

- `scripts/add-seller-customers-view-permission.js`

The sync script safely:

- creates the permission if missing,
- assigns it to `seller` and `admin` roles,
- bumps affected user session versions.

## Query Architecture

Server query layer lives in:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/customers/_lib/queries.ts`

Implementation notes:

- Uses authenticated seller scope from `auth()` + `getEffectiveSellerId(...)`.
- Uses seller-specific SQL aggregation instead of the shared customers table query.
- Initial list query computes:
  - total orders,
  - completed / returned / cancelled counts,
  - total revenue,
  - average order value,
  - first / last order timestamps,
  - latest order number / status / destination city.
- KPI strip is fetched separately for:
  - total customers,
  - repeat customers,
  - active in last 30 days,
  - blacklisted customers,
  - at-risk customers.
- Detail payload is fetched only when `customerId` is present in search params, which keeps the default list payload small.

## URL State

Search params are validated in:

- `src/app/[lang]/(dashboard-layout)/dashboards/seller/customers/_lib/validations.ts`

Current URL-backed state:

- `page`
- `perPage`
- `search`
- `segment`
- `activity`
- `sort`
- `customerId`

`customerId` drives the detail drawer. The drawer is not preloaded for every row.

## UI Structure

Major sections:

1. CRM-style hero header with create-order CTA.
2. KPI strip.
3. Search + segment chips + activity/sort/page-size controls.
4. Responsive customer card grid.
5. Detail sheet with:
   - phone / WhatsApp / create-order actions,
   - first/last order metrics,
   - revenue metrics,
   - recent orders,
   - most ordered products,
   - blacklist reason when present.

## Navigation + Dictionary

- Seller sidebar item added in `src/data/navigations.ts`
- Dictionary strings added under `sellerDashboard.customers` in:
  - `src/data/dictionaries/en/dashboards/seller.json`
  - `src/data/dictionaries/fr/dashboards/seller.json`
  - `src/data/dictionaries/ar/dashboards/seller.json`

## Why It Is Not Reusing Shared CustomersTable

Shared module:

- `src/components/dashboards/customers/*`

That module is optimized for admin / warehouse account management and loyalty workflows. It does not match seller CRM needs or the required data shape, so seller customers is implemented as a dedicated feature surface.
