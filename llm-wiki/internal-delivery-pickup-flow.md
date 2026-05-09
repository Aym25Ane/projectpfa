# Internal Delivery Pickup Flow

## Scope

This note captures the current internal-delivery lifecycle after removing the courier request/approval loop from the `/delivery` app.

## Current Contract

For internal delivery:

1. Admin sends processing orders to internal delivery.
2. The platform creates `InternalDelivery` rows in `NEW_PARCEL`.
3. A BL is generated immediately for the created internal deliveries.
4. Only after BL generation succeeds do those parcels move to `WAITING_PICKUP`.
5. Delivery personnel see only unassigned internal parcels in `WAITING_PICKUP`.
6. A courier picks up a parcel by scanning one of its barcodes.
7. The scan atomically:
   - assigns the parcel to that courier,
   - changes status to `PICKED_UP`,
   - hides the parcel from other couriers,
   - leaves it visible only in the assigned courier's delivery list.

There is no request or approval step in the active delivery flow anymore.

## What Changed

### Internal-delivery creation now generates BL before pickup visibility

- `sendToInternalDelivery(...)` in `src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/_lib/actions.ts` now:
  - creates internal deliveries in `NEW_PARCEL`,
  - groups created deliveries by warehouse,
  - runs shared BL generation for each warehouse batch,
  - revalidates BL and delivery surfaces.

- Shared BL generation now lives in `src/lib/internal-delivery-bl.ts`.
- The manual BL page action `createInternalDeliveryNoteBL(...)` in `src/app/[lang]/(dashboard-layout)/dashboards/admin/bl/_lib/internal-bl-actions.ts` now reuses the same helper.

Important behavior detail:

- `WAITING_PICKUP` is no longer set before PDF generation/upload.
- If BL generation fails, the parcel does not move forward into pickup-visible state.

### Delivery app now shows parcel records only

`getAvailableOrders()` in `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts` no longer mixes:

- raw `Order` rows in `CONFIRMED` / `PROCESSING`
- internal deliveries
- local-link filtering in application code

It now returns only:

- unassigned `InternalDelivery`
- `status = WAITING_PICKUP`
- `warehouseId` within the courier's assigned warehouses

This prevents non-parcel orders from leaking into the delivery app pickup board.

### Barcode scan now performs pickup

`lookupByBarcode(...)` in `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts` now acts as pickup-by-scan for internal parcels:

- accepts parcel identifiers from internal labels and manual entry:
  - `InternalDelivery.deliveryNumber`
  - `InternalDelivery.id`
  - exact `Order.orderNumber`
  - legacy item-level product barcodes
- resolves the related `InternalDelivery` from the scanned barcode
- verifies the parcel belongs to one of the courier's assigned warehouses
- rejects parcels already claimed by another courier
- atomically updates unclaimed parcels from `WAITING_PICKUP` / legacy `NEW_PARCEL` to `PICKED_UP`
- writes `InternalDeliveryStatusHistory`
- keeps the order in `IN_DELIVERY`

This is the core state transition that prevents two couriers from seeing or picking the same parcel after one successful scan.

## Performance Changes

The delivery app had avoidable client-side waterfalls and wide queries.

The current hardening includes:

- server-preloaded initial payloads for:
  - `/delivery`
  - `/delivery/orders`
  - `/delivery/available`
  - `/delivery/assigned`
- a cached per-request delivery context loader in `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts`
- narrower Prisma `select` payloads for pickup-board and assigned-delivery queries
- removal of the old request-tab/request-list loading path from the delivery UI

These changes reduce both query width and the number of separate client-triggered server round-trips during initial load.

## UI Surface Changes

Delivery UI copy and behavior now align with scan-to-pick:

- home quick action now points users to a pickup board, not a request flow
- available/orders screens show pickup-ready parcels
- available/orders pickup-board cards now open an embedded scanner dialog, so couriers can scan and claim a parcel directly from the board without navigating away
- pickup-board cards now show the scannable parcel code (`InternalDelivery.deliveryNumber`) with a copy action, so couriers can still claim parcels by manual entry if camera scanning is unavailable
- pickup-board scanning is now global to the page instead of per-card, and the embedded scan dialog stays open after each successful pickup so couriers can keep scanning multiple parcels in one session
- request/approval copy was removed from the active `/delivery` flow
- scan success copy distinguishes a newly picked parcel from one already assigned to the same courier
- delivery detail manual status controls no longer offer pre-pickup rollback targets like `NEW_PARCEL` or `WAITING_PICKUP`

Canonical UI paths:

- `src/app/[lang]/(delivery-layout)/delivery/_components/delivery-home.tsx`
- `src/app/[lang]/(delivery-layout)/delivery/available/_components/available-orders-client.tsx`
- `src/app/[lang]/(delivery-layout)/delivery/orders/_components/orders-tabs-client.tsx`
- `src/app/[lang]/(delivery-layout)/delivery/scan/_components/barcode-scanner-client.tsx`
- `src/data/dictionaries/{en,fr,ar}/delivery.json`
- `src/data/dictionaries/{en,fr,ar}/delivery-extra.json`

## Remaining Cleanup

Legacy request infrastructure still exists in the codebase and schema:

- `DeliveryRequest`
- admin/warehouse delivery request pages
- legacy request helper exports in `src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts`

They are no longer part of the active courier flow, but they have not been fully deleted yet. A follow-up cleanup can remove the obsolete pages, permissions, and schema if the team wants the request model retired permanently.
