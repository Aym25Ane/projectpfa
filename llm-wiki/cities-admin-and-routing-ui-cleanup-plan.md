# Cities Admin + Routing UI Cleanup Plan

## Scope

This plan covers the current requested cleanup wave:

1. Add an admin Cities management page (CRUD).
2. Replace delivery-company detail fee-centric UX with a city-mapping-centric table.
3. Remove manual warehouse selection from admin create-order UI (keep route preview and server-side routing authority).
4. Rename user-facing "Main Stock" labels to "Main Warehouse".

## Goals

- Make `City` the explicit operational admin entity (not hidden behind delivery fee records).
- Keep routing warehouse-agnostic at creation time, with warehouse selection inferred from city + stock route preview.
- Keep delivery-company maintenance focused on city mapping and sync health, while preserving pricing editing where needed.
- Align terminology with system-main-warehouse architecture.

## Current State (Code Anchors)

- City canonical model exists in Prisma:
  - `prisma/schema.prisma` (`City`, `DeliveryCompanyCity`, `CityWarehousePolicy`, `CityPricingPolicy`, `CityWarehousePricingOverride`).
- Delivery-company detail currently renders fee table:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/page.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/_components/company-delivery-fees-table.tsx`
- Admin create-order still presents manual warehouse picker:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/single-page-order-creation.tsx`
  - shared city selector currently requires `warehouseId` in `searchDeliveryCities` path.
- Nav includes "Main Stock" labels:
  - `src/data/navigations.ts`

## Planned Changes

### 1) New Admin Cities CRUD surface

Add route:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/cities/page.tsx`

Add feature modules:

- `.../admin/cities/types.ts`
- `.../admin/cities/_lib/validations.ts`
- `.../admin/cities/_lib/queries.ts`
- `.../admin/cities/_lib/actions.ts`
- `.../admin/cities/_components/*`

Behavior:

- List/search/filter canonical cities (`name`, `normalizedName`, `isActive`, `createdAt`).
- Create city with normalization and uniqueness enforcement.
- Update city name/active status.
- Delete city only when not referenced by critical relations (`DeliveryFee`, `DeliveryCompanyCity`, `Order`, policy tables), or return actionable errors.
- Use existing permission set initially (`delivery-fees:view|manage`) to avoid RBAC/migration coupling in this wave.

### 2) Delivery-company detail UX: city mapping first

Refactor detail page to load a city mapping table as primary content:

- replace `CompanyDeliveryFeesTable` usage in
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/[id]/page.tsx`

with a new mapping table stack:

- `.../[id]/_components/company-city-mappings-table.tsx`
- `.../[id]/_components/company-city-mappings-table-columns.tsx`
- `.../[id]/_components/company-city-mappings-table-action-bar.tsx`

Query/action additions:

- In `.../[id]/_lib/queries.ts`, add paginated mapping query returning:
  - city name / normalized name
  - mapping active flag
  - external city id/name
  - last synced timestamp
  - city policy/override presence summary (read-only indicators)
- In `.../[id]/_lib/actions.ts`, add mapping-level actions:
  - toggle mapping active
  - update external mapping metadata (optional light edit)

Notes:

- Keep sync action (`syncCitiesFromApi`) as the main source-of-truth ingress.
- Keep existing pricing edit affordances available via delivery-fee pages/components until a full pricing UX migration is requested.

### 3) Admin create-order: remove manual warehouse selection

UI flow update in:

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/single-page-order-creation.tsx`

Changes:

- Remove `WarehouseSelector` step and local `selectedWarehouseId` dependency.
- Keep routed warehouse display as informational badge/summary (`customerInfo.routedWarehouseName`).
- Allow product browsing/scanning only after city route preview resolves `routedWarehouseId`.
- Update text: "Complete customer information" (remove warehouse mention).

Server helpers update:

- Make city lookup independent from manual warehouse selection:
  - `searchDeliveryCities` should support `warehouseId` optional path that returns active canonical cities (optionally constrained by seller-visible eligible warehouses), instead of empty list.
- Keep `previewOrderRoute` and `createOrder` server-authoritative route selection unchanged in principle.

### 4) Rename "Main Stock" labels

Immediate navigation rename:

- `src/data/navigations.ts`

Follow-up user-facing label updates in high-visibility pages/components:

- admin main stock page/layout titles
- warehouse stock overview titles
- stock request source labels that currently render "Main Stock"

No model/table renames are planned in this wave; this is UI terminology alignment.

## Acceptance Criteria

- Cities page exists under admin dashboard and supports CRUD with validation and safe error handling.
- Delivery-company detail primary table shows canonical city mappings (not fee-first grid).
- Admin create-order has no manual warehouse selector; order creation still succeeds with server-resolved warehouse.
- Navigation and key dashboard labels show "Main Warehouse" instead of "Main Stock".
- Quality gates pass: `pnpm typecheck`, `pnpm test`, `pnpm lint`.

## Risks / Guardrails

- Deleting cities can break historical links; guard with relation checks and clear errors.
- City selector broadening (without warehouse input) can expose unsupported cities if not constrained by active routing policy; ensure eligibility filters are preserved.
- Delivery-company mapping table must not regress sync workflows or permission checks.

## Implementation Order

1. Build Cities CRUD module and wire navigation entry.
2. Refactor delivery-company detail to city-mapping table.
3. Remove admin create-order warehouse selector and adjust city search behavior.
4. Rename "Main Stock" labels to "Main Warehouse" across targeted UI paths.
5. Run gates and update wiki log.
