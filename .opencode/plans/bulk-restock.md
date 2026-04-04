# Feature: Bulk Restock — Process Multiple Returned Deliveries at Once

**Primary owner:** @achrafbouisk  
**Status:** New Feature

---

## Problem

The current restock flow at `/dashboards/admin/delivery/returns/restock` only processes **one delivery at a time**:

1. Scan tracking number
2. Assess item conditions (Good / Damaged / Split)
3. Process restock
4. Page resets to scanner
5. Scan next tracking number
6. Repeat...

When processing 20+ returned deliveries per day, this is extremely slow. Each scan requires a full page interaction cycle.

---

## Current Flow (Single)

```
Scan -> Display Order -> Assess Items -> Process -> Reset -> Scan next...
```

**Files involved:**

- `dashboards/admin/delivery/returns/restock/_components/tracking-scanner.tsx` (316 lines)
- `dashboards/admin/delivery/returns/restock/_components/scanned-order-display.tsx` (442 lines)
- `dashboards/admin/delivery/returns/restock/_components/return-item-row.tsx` (315 lines)
- `dashboards/admin/delivery/returns/restock/_components/restock-page-client.tsx` (92 lines)
- `dashboards/admin/delivery/returns/restock/_lib/actions.ts` (541 lines)
- `dashboards/admin/delivery/returns/restock/_lib/queries.ts` (274 lines)
- `dashboards/admin/delivery/returns/restock/_lib/schemas.ts` (61 lines)

---

## Desired Flow (Bulk)

### Recommended: Select from returns list + bulk assess

1. From the returns page (`/delivery/returns`), user selects multiple deliveries via checkboxes
2. Clicks "Bulk Restock" action bar button
3. Opens a dialog showing all selected orders
4. Default: all items marked as GOOD (most common case)
5. User can expand individual orders to override specific items as DAMAGED
6. Single "Process All" button processes everything

---

## Implementation Details

### 1. Returns List Page Changes

**File:** `dashboards/admin/delivery/returns/page.tsx` + `delivery/_components/unified-delivery-content.tsx`

- [ ] Add row selection to the returns table (checkboxes)
- [ ] Filter: only show non-restocked returns (`stockRestored=false`)
- [ ] Add "Bulk Restock" button to action bar (visible when rows selected)
- [ ] Permission: reuse `delivery:returns:restock`

### 2. Bulk Restock Dialog

**New file:** `dashboards/admin/delivery/_components/bulk-restock-dialog.tsx`

- [ ] Full-screen dialog (like delivery-routing-dialog pattern)
- [ ] **Summary step:** Show all selected deliveries in a list
  - Order number, warehouse, item count, delivery type
  - Expandable to show individual items
- [ ] **Assessment step:** Per-item condition selection
  - Default: ALL items set to GOOD (covers 90% of cases)
  - "Set all to Good" quick action button
  - Expand individual orders to override items as DAMAGED or SPLIT
  - Reuse `ReturnItemRow` component pattern
- [ ] **Confirmation step:** Summary of restock/damage counts
  - Per-order breakdown
  - Total items to restock, total damaged
  - Warning if any items lack damage reason
- [ ] **Processing step:** Progress indicator
- [ ] **Results step:** Success/failure per delivery

### 3. Server Action

**New action in:** `dashboards/admin/delivery/returns/restock/_lib/actions.ts`

- [ ] `bulkProcessRestock(input: { deliveries: BulkRestockDelivery[] })`
- [ ] Each delivery contains: `{ deliveryId, deliveryType, orderId, items[] }`
- [ ] Process sequentially with per-delivery try/catch (like `bulkUpdateDeliveryStatus` pattern)
- [ ] Per delivery: reuse existing `processRestock` transaction logic
- [ ] Return `{ processed: number, errors: { deliveryId, message }[] }`
- [ ] Do NOT wrap all in one transaction (avoid all-or-nothing on partial failure)

### 4. Validation Schema

**Extend:** `restock/_lib/schemas.ts`

- [ ] `bulkRestockSchema` validates array of delivery restock inputs
- [ ] Reuse per-item validation (condition, damage reason when damaged)
- [ ] Validate each delivery is in RETURN status and not already restocked

### 5. Quick Restock (Optional Enhancement)

- [ ] "Quick Restock All" button skip dialog, process all selected as GOOD
- [ ] One-click: select rows -> Quick Restock -> confirm -> done
- [ ] Covers the most common workflow

### 6. Warehouse Support

- [ ] Bulk restock also works in warehouse context
- [ ] Add bulk restock action to warehouse returns action bar
- [ ] Same `scopeWarehouseId` pattern

---

## Technical Notes

- **Reference pattern:** `bulk-status-update-dialog.tsx` + `bulkUpdateDeliveryStatus()` in `delivery-actions.ts`
- **Transaction strategy:** Per-delivery transaction. If delivery 3 of 10 fails, 1-2 and 4-10 still succeed.
- **Component reuse:** Extract item assessment from `return-item-row.tsx` for both single and bulk modes
- **Single-scan flow must remain working** — bulk is additive, not replacement
- **Stock restoration logic unchanged:** Increment `WarehouseStock`, create `StockMovement`, create `OrderItemReturn`, set `stockRestored=true`
- **Warehouse scoping:** Same `resolveEffectiveScopeWarehouseId()` pattern

---

## Acceptance Criteria

- [ ] Admin can select multiple returned deliveries from the returns list
- [ ] "Bulk Restock" button opens dialog with all selected deliveries
- [ ] All items default to GOOD condition (one-click bulk process)
- [ ] Admin can expand individual orders to override items as DAMAGED or SPLIT
- [ ] Damage reason required when any item is DAMAGED
- [ ] "Process All" processes each delivery independently (partial success supported)
- [ ] Results show per-delivery success/failure
- [ ] Successfully restocked deliveries disappear from returns list
- [ ] Single-scan restock flow still works unchanged
- [ ] Works for both admin and warehouse contexts
- [ ] Responsive on mobile

## Out of Scope

- Auto-assessing item condition (AI/scanner integration)
- Barcode-driven bulk scan queue
- Restocking from multiple warehouses in one batch
