# Delivery App Audit

## Scope

Audit of the internal delivery surface under `src/app/[lang]/(delivery-layout)/delivery` after platform changes introduced drift between delivery auth, delivery personnel provisioning, and warehouse routing.

## Findings Fixed

### 1. Delivery role existed without usable runtime access

- The delivery app layout requires `dashboard:delivery:access` at `src/app/[lang]/(delivery-layout)/delivery/layout.tsx`.
- The configured database had a `DELIVERY_PERSONNEL` role with no linked permissions before repair.
- `scripts/add-delivery-personnel-permissions.js` was also targeting `ADMIN`, while the active seeded admin role is `admin`.

### 2. Delivery user provisioning was incomplete on edit

- Admin user creation supported delivery-specific fields, but admin user editing could switch a user to delivery personnel without creating/updating the `DeliveryPersonnel` row.
- This caused delivery profile fetches to fail with “profile not found”.

### 3. Delivery app runtime still assumed one warehouse per courier

- Delivery personnel originally had one `warehouseId`.
- Delivery order discovery and request eligibility in `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts` filtered only by that single warehouse.
- This blocked legitimate delivery staff from seeing orders in additional assigned warehouses.

### 4. Delivery detail API used the wrong permission gate

- `src/app/api/delivery/[id]/route.ts` checked `delivery:view`, which is an admin/warehouse surface permission.
- Delivery app users need `dashboard:delivery:access` plus ownership of the assigned delivery.

### 5. Edge auth session was missing dashboard claims for middleware redirects

- Middleware redirects authenticated users away from guest routes based on dashboard claims.
- The edge auth config in `src/auth.config.ts` was not preserving `dashboards` from the JWT into the session object used by middleware.
- Result: authenticated delivery users could fall back to the global home dashboard instead of `/delivery`.

### 6. Delivery profile/home data contract drifted from UI usage

- `getDeliveryPersonnel()` returned a `user.name` string, but UI code also expected `user.firstName`.
- The home/profile views also only exposed a single warehouse label even after multi-warehouse support became necessary.

## Changes Made

### Schema and DB

- Added `DeliveryPersonnelWarehouse` as the canonical many-to-many assignment table.
- Kept `DeliveryPersonnel.warehouseId` as the primary/default warehouse for backwards compatibility.
- Added migration:
  - `prisma/migrations/20260506150000_add_delivery_personnel_warehouse_assignments/migration.sql`
- Applied the migration to the configured database and backfilled assignment rows from existing primary warehouse values.

### Admin user management

- User create now accepts multiple warehouses for delivery personnel and creates assignment rows.
- User edit now:
  - validates multiple assigned warehouses,
  - updates the primary warehouse,
  - synchronizes `DeliveryPersonnelWarehouse`,
  - creates the `DeliveryPersonnel` row when missing,
  - deactivates the delivery profile and removes assignment rows when the user no longer has delivery access.

Canonical paths:

- `src/actions/user/user.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/queries.ts`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_components/create-user-form.tsx`
- `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_components/update-user-sheet.tsx`
- `src/schemas/user-schema.ts`

### Delivery app

- Added a shared delivery-context loader for personnel profile + assigned warehouses.
- Updated available-order and request-delivery logic to use all assigned warehouses instead of only the primary one.
- Fixed delivery detail API permission gate to use `dashboard:delivery:access`.
- Updated delivery home/profile UI to render the repaired personnel contract and multiple warehouse labels.

Canonical paths:

- `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts`
- `src/app/[lang]/(delivery-layout)/delivery/_components/delivery-home.tsx`
- `src/app/[lang]/(delivery-layout)/delivery/profile/_components/profile-client.tsx`
- `src/app/api/delivery/[id]/route.ts`

### Auth redirect handling

- Updated `src/auth.config.ts` to propagate JWT dashboard claims into the edge session used by middleware redirects.

### Internal pickup lifecycle + performance hardening

- Removed the active courier request/approval loop from the `/delivery` runtime flow.
- Internal-delivery creation now generates BL before parcels become pickup-visible at `WAITING_PICKUP`.
- Delivery pickup boards now query only unassigned internal parcels instead of mixing raw orders with parcel records.
- Barcode scan now performs the pickup assignment transition atomically and hides the parcel from other couriers after the first successful scan.
- Initial payloads for home, available, orders, and assigned delivery screens are now server-preloaded to reduce client waterfalls.

### Delivery routing + localization hardening

- Fixed credential sign-in callback validation in `src/components/auth/sign-in-form.tsx` so bare dashboard callback URLs like `/${lang}/dashboards` are no longer treated as safe generic redirects for delivery-only users.
- Fixed admin impersonation redirect selection in `src/app/api/admin/impersonate/route.ts` and `src/app/[lang]/(plain-layout)/impersonate/page.tsx` to recognize `dashboard:delivery:access` and route delivery personnel to `/${lang}/delivery`.
- Added a delivery-specific dictionary slice at `src/data/dictionaries/{en,fr,ar}/delivery.json`.
- Added screen-level delivery dictionary overlays at `src/data/dictionaries/{en,fr,ar}/delivery-extra.json` to cover the remaining `/delivery` route copy.
- Added a shared delivery dictionary provider and localized formatting helpers under:
  - `src/app/[lang]/(delivery-layout)/delivery/_components/delivery-i18n-provider.tsx`
  - `src/app/[lang]/(delivery-layout)/delivery/_lib/delivery-i18n.ts`
- Wired the delivery layout shell and the main nested delivery client surfaces to use shared delivery copy and locale-aware date formatting:
  - home
  - available orders
  - assigned deliveries
  - orders tabs
  - history
  - profile
  - scan
  - delivery detail
- Added the shared impersonation indicator to the delivery shell so an admin impersonating a delivery personnel account can return to admin without signing out.
- Replaced the delivery detail manual status dropdown with a searchable combobox and completed dictionary coverage for the remaining internal delivery status labels so delivery detail/status controls do not fall back to raw codes or English-only labels.

### Dashboard delivery localization + manual status guardrails

- Removed pre-pickup statuses (`NEW_PARCEL`, `WAITING_PICKUP`, `PRE_PICKED_UP`) from the delivery-app manual status editor source list in `src/app/[lang]/(delivery-layout)/delivery/deliver/[id]/_components/delivery-detail-client.tsx`, so the combobox no longer relies on a downstream filter to hide invalid rollback targets.
- Added dashboard delivery i18n slices for admin and warehouse surfaces:
  - `src/data/dictionaries/{en,fr,ar}/dashboards/admin-delivery.json`
  - `src/data/dictionaries/{en,fr,ar}/dashboards/warehouse-delivery.json`
- Added a shared dashboard delivery dictionary provider at `src/components/delivery/dashboard-delivery-i18n-provider.tsx` and wrapped:
  - `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/layout.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/delivery/layout.tsx`
  - `src/app/[lang]/(dashboard-layout)/dashboards/seller/delivery/page.tsx`
- Localized the main delivery dashboard surfaces across admin, warehouse, and seller:
  - unified delivery list headers and badges
  - status badges and status filter labels
  - assign-personnel, bulk-status, sync-results, and sync-all controls
  - admin and warehouse delivery detail pages
  - admin and warehouse delivery requests pages
  - admin new-parcels page search, columns, action bar, sync dialog, and status dialog copy
- Removed `NEW_PARCEL` from the legacy admin delivery status-update dialog source list in `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_components/update-status-dialog.tsx`, so manual edits from the dashboard no longer offer a rollback to parcel creation.

## Remaining Watch Items

- Several admin/warehouse delivery management screens still model a delivery person with a primary warehouse for presentation, even though assignment eligibility now supports multiple warehouses.
- Legacy request infrastructure (`DeliveryRequest`, dashboard request pages, and duplicate request-management helpers) still exists in the codebase even though it is no longer part of the active courier flow.
- Delivery localization now has dedicated infrastructure and the main `/delivery` route surfaces have been moved onto it, but any newly added delivery UI should continue to be reviewed so hardcoded copy does not creep back in.
- The delivery app should continue to be reviewed whenever order-routing rules or internal-delivery lifecycle states change.
