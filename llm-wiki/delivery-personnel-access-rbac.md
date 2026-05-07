# Delivery Personnel Access RBAC

## Summary

The delivery app at `src/app/[lang]/(delivery-layout)/delivery` authorizes access through the `dashboard:delivery:access` permission.

Delivery personnel also require a `DeliveryPersonnel` profile row in addition to a user role.

As of 2026-05-06, delivery personnel can be assigned to multiple warehouses through `DeliveryPersonnelWarehouse`, while `DeliveryPersonnel.warehouseId` remains the primary/default warehouse for backward compatibility.

## Root Cause Fixed On 2026-05-06

- The `DELIVERY_PERSONNEL` role existed in the database but had no linked permissions.
- The bootstrap script at `scripts/add-delivery-personnel-permissions.js` only looked for an `ADMIN` role, while the seeded system role is `admin`.
- Admin user updates could change a user into delivery personnel without creating/updating the matching `DeliveryPersonnel` profile.

## Canonical Code Paths

- Delivery app RBAC gate: `src/app/[lang]/(delivery-layout)/delivery/layout.tsx`
- Session dashboard claims used for post-login redirect: `src/auth.ts`
- Delivery role bootstrap script: `scripts/add-delivery-personnel-permissions.js`
- Admin user update flow: `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/actions.ts`
- Admin users query for edit sheet data: `src/app/[lang]/(dashboard-layout)/dashboards/admin/users/_lib/queries.ts`
- User update schema: `src/schemas/user-schema.ts`
- Multi-warehouse delivery assignment migration: `prisma/migrations/20260506150000_add_delivery_personnel_warehouse_assignments/migration.sql`

## Operational Notes

- If delivery users are not redirected after sign-in, verify their role resolves `dashboard:delivery:access`.
- If a user has the delivery role but cannot operate in the app, verify a `DeliveryPersonnel` row exists for that `userId`.
- If a user should operate across multiple warehouses, verify rows exist in `DeliveryPersonnelWarehouse` for each assigned warehouse.
- Running `node scripts/add-delivery-personnel-permissions.js` is the canonical repair for missing delivery role-permission links.
