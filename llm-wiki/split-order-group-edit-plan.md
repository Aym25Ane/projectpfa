# Split Order Group Edit Plan

## Related Notes

- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Split Order Suggestion Plan](./split-order-suggestion-plan.md)
- [City Domain and Routing Principles](./city-domain-and-routing-principles.md)
- [Testing Strategy](./testing-strategy.md)

## Goal

When a seller edits any child of a split order group, the edit page loads **all siblings' items** into a single combined cart. The seller can freely modify items, quantities, customer info, and destination city. On save, the system re-runs auto-routing from scratch — the result may be 1 order (split collapsed) or N orders (re-split differently).

This replaces per-child editing for split orders. Non-split (single-warehouse) orders continue using the existing `editOrder` path unchanged.

## Implementation Status

Implemented on 2026-04-23 with one intentional safety adjustment:

- old split children are **not hard-deleted**,
- they are stock-reversed and then marked `CANCELLED` with replacement notes,
- fresh replacement order(s) are created transactionally from the re-planned route result.

This keeps audit/history links intact while preserving the seller-facing "full re-plan" behavior.

## Core Principle

**Split group edit = full re-planning, not partial patch.**

The old children are atomically superseded by new order(s) in a single transaction. Stock from all old children is restored before new stock is reserved/deducted.

## Architecture

### Entry Point

Seller clicks "Edit" on any order that has `splitGroupId !== null`.

- If `splitGroupId` is null: use existing `SinglePageOrderEdit` (admin edit stack).
- If `splitGroupId` is set: use new `SellerSplitOrderEdit` component.

Dispatch logic lives in `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/[id]/edit/page.tsx`.

### Frontend: `SellerSplitOrderEdit`

New component at `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-split-order-edit.tsx`.

Reuses the **exact same UX flow** as `SellerOrderCreation`:

1. **Customer info** — pre-populated from the group's shared customer, no city selector, no warehouse.
2. **Products** — warehouse-agnostic product grid (`getSellerRoutableProductsForOrder`), pre-loaded cart with all items from all sibling orders. Items carry per-variant selling prices from original orders.
3. **City + routing finalization** — pre-selected city from the group's `destinationCityId`. Route preview runs on the combined cart.
4. **Confirmation dialog** — shows routing outcome (may be single or split). Seller explicitly confirms.

Differences from creation:

- Cart is pre-populated with all sibling items (deduped by `variantAssignmentId`, quantities summed).
- Selling prices per variant come from original order items (user can adjust).
- City is pre-selected.
- On save: calls `editOrderGroup` instead of `createOrder`/`createSplitOrders`.
- Shows a notice: "Editing all {N} orders in this split group."

### Backend: `editOrderGroup` Action

New server action at `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts` (shared admin actions).

#### Input Schema

```typescript
const editOrderGroupSchema = z.object({
  splitGroupId: z.string(),
  customerId: z.number().int().positive().optional(),
  customerInfo: customerInfoSchema,
  destinationCityId: z.number().int().positive(),
  items: z.array(z.object({
    productId: z.number().int().positive(),
    variantAssignmentId: z.number().int().positive(),
    quantity: z.number().int().min(1),
    sellingPrice: z.number().positive(),
  })).min(1),
  paymentMethod: z.enum(["CASH_ON_DELIVERY", "CREDIT_CARD", "BANK_TRANSFER"]),
  status: z.enum(["NOT_CONFIRMED", "FORCE_CONFIRMED", "CONFIRMED"]),
  notes: z.string().optional(),
  maxSplitOrders: z.number().int().min(1).max(5).optional().default(3),
})
```

#### Transaction Logic

All inside a single `db.$transaction`:

1. **Load split group** with all child orders and their items.
2. **Authorize**: verify seller owns all children, all children are in editable statuses (`NOT_CONFIRMED`, `CONFIRMED`, `FORCE_CONFIRMED`). Fail if any child is `PROCESSING` or beyond.
3. **Reverse stock** from all old children:
    - For each old order item, determine stock operation based on its order's status:
      - `NOT_CONFIRMED`/`FORCE_CONFIRMED`: decrement `reservedQuantity`.
      - `CONFIRMED`: increment `quantity`.
    - Write `RETURN` stock movements for each reversal.
4. **Resolve customer**: find or create by phone (same logic as `createSplitOrders`).
5. **Resolve destination city**: validate `destinationCityId` is active.
6. **Try single-warehouse route first** via `resolveOrderRoute(tx, { destinationCityId, items, sellerScoped: true })`.
   - If route succeeds: create 1 order. Skip split.
   - If route fails: continue to split planning.
7. **Try split route** via `planSplitOrderRoutes(tx, { destinationCityId, items, sellerScoped: true, maxSplitOrders })`.
   - If split fails: throw error (no eligible routing).
8. **Evaluate risk** for the seller + customer.
9. **Create new order(s)**:
    - If single route: create 1 order with `splitGroupId: null`.
    - If split: create new `OrderSplitGroup`, create N child orders linked to it.
    - Each order gets stock reserved/deducted based on effective status.
    - Each order gets `SALE` or `ADJUSTMENT` stock movements.
10. **Cancel old orders**:
    - old child orders are marked `CANCELLED`,
    - old notes are preserved and appended with replacement order numbers,
    - old rows remain as audit history.
11. **Return** `{ success: true, orderIds, orderNumbers, splitCount }`.

#### Stock Movement Traceability

Each reversal and new reservation gets stock movement records with:
- `orderId`: old order ID for reversals, new order ID for new operations.
- `notes`: descriptive text like "Split group edit — reversing old order ORD-123" and "Split group edit — new order ORD-456".

#### Atomicity Guarantee

If any step fails (stock insufficient, routing fails, etc.), the entire transaction rolls back. Old orders remain untouched.

### Non-Split Order Edit (Now Unified)

As of 2026-04-25, orders without `splitGroupId` also use the unified `SellerOrderCreation` component. The `ensureSingleOrderSplitGroup` action creates a virtual split group on-the-fly, and the same `editOrderGroup` cancel-and-replace flow handles both cases uniformly. The old `SinglePageOrderEdit` is no longer used for seller edits.

As of 2026-04-25, admin edits also use the same unified flow. `ensureSingleOrderSplitGroup` now supports admin users. See [Unified Order Creation & Edit Plan](./unified-order-creation-edit-plan.md) for the full implementation details.

## Edge Cases

### EC-1: Split collapses to single order

Seller edits a 2-order split, removes an item or changes quantities so a single warehouse can now fulfill everything. Result: 1 new replacement order, old children are cancelled.

### EC-2: Single order re-split differently

Seller edits a 2-order split (warehouse A + warehouse B), changes items. New routing assigns all to warehouse C + warehouse D. Result: 2 new replacement orders with different warehouses.

### EC-3: Split expands (2 → 3)

Seller adds a third item that's only in a third warehouse. Result: 3 new orders if within `maxSplitOrders`.

### EC-4: Split exceeds max (e.g., 2 → 4)

New routing requires 4 warehouses but `maxSplitOrders` is 3. Fail with explicit error. Seller must reduce items or the cap must be raised.

### EC-5: Stock drift during edit

Between page load and save, another order consumed stock. Route planning inside the transaction will detect insufficient stock and fail. Old orders remain untouched (transaction rolled back).

### EC-6: One child was confirmed, others not

Mixed statuses across siblings. Stock reversal must use the correct operation per child's status (`reservedQuantity` vs `quantity`). All new orders get the same effective status from the risk evaluation.

### EC-7: Seller is not the owner

Authorization check ensures the seller owns all children. If not, return error.

### EC-8: Child moved to PROCESSING between page load and save

Re-check statuses inside transaction. If any child is no longer editable (e.g., admin sent it to PROCESSING), fail with clear message.

### EC-9: Customer changed

Seller enters a different phone number. New customer is looked up or created. Old customer record stays (not deleted).

### EC-10: City changed

Different city may route to different warehouses with different fees. Route planning handles this automatically.

### EC-11: Empty cart

Seller removes all items. Validation: `items.min(1)` rejects. No action taken.

### EC-12: Concurrent edits

Two sellers edit the same split group simultaneously. First transaction wins, second fails on stock or status mismatch. Standard optimistic concurrency via Prisma transactions.

### EC-13: Split group with only 1 remaining child

If a previous edit reduced a split to 1 order but `splitGroupId` is still set, the edit flow still activates. The new routing outcome may keep it as single or re-split.

### EC-14: Seller removes item that exists in both warehouses

Item is removed from cart. Route planning runs on remaining items. Outcome depends on remaining cart composition.

### EC-15: Order notes

New `notes` from the edit apply to the new order(s). Old child orders keep their prior notes, with a replacement summary appended when they are cancelled.

## Implementation Touchpoints

### New Files

| File | Purpose |
|------|---------|
| `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-split-order-edit.tsx` | Split group edit UI component |
| `tests/unit/edit-order-group-schema.test.ts` | Schema validation tests |
| `tests/unit/edit-order-group-stock-reversal.test.ts` | Stock reversal logic tests |
| `tests/integration/edit-order-group-transaction.test.ts` | Full transaction integration tests |

### Modified Files

| File | Change |
|------|--------|
| `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/[id]/edit/page.tsx` | Dispatch to `SellerSplitOrderEdit` when `splitGroupId` is set |
| `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts` | Add `editOrderGroup` server action |
| `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/validations.ts` | Add `editOrderGroupSchema` |
| `src/data/dictionaries/en/dashboards/seller.json` | Add split group edit i18n strings |
| `src/data/dictionaries/fr/dashboards/seller.json` | Add split group edit i18n strings |

### Reused (No Changes)

| File | Why |
|------|-----|
| `src/lib/fulfillment-routing/plan-split-order.ts` | Split planning engine reused as-is |
| `src/lib/fulfillment-routing/route-order.ts` | Single route resolution reused as-is |
| `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/customer-info-form.tsx` | Customer form reused |
| `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_components/city-selector.tsx` | City selector reused |
| `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/queries.ts` | `getSellerRoutableProductsForOrder` reused |

## Test Matrix

### Unit Tests

#### `tests/unit/edit-order-group-schema.test.ts`

- valid input passes validation
- missing splitGroupId fails
- empty items array fails
- invalid status fails
- maxSplitOrders bounds (1, 5)
- customerId optional
- destinationCityId required

#### `tests/unit/edit-order-group-stock-reversal.test.ts`

- NOT_CONFIRMED child: reservedQuantity decremented
- CONFIRMED child: quantity incremented
- Mixed statuses: correct operation per child
- Stock movements written for each reversal
- Double-reversal safety: idempotent within transaction

### Integration Tests

#### `tests/integration/edit-order-group-transaction.test.ts`

**Happy paths:**

- EC-1: 2-order split collapses to 1 order. Old group deleted, new order has `splitGroupId: null`.
- EC-2: 2-order split re-routed to different warehouses. New group created.
- EC-3: 2-order split expands to 3 orders. New group with 3 children.
- EC-6: Mixed statuses (NOT_CONFIRMED + CONFIRMED). Stock correctly reversed per child status. New orders get evaluated status.

**Failure paths:**

- EC-4: Split exceeds maxSplitOrders. Transaction rolls back, old orders untouched.
- EC-5: Stock drift — insufficient stock for new plan. Transaction rolls back.
- EC-7: Seller doesn't own the group. Returns authorization error.
- EC-8: Child moved to PROCESSING. Returns status error, transaction rolls back.
- EC-11: Empty cart. Schema validation rejects before transaction.
- EC-12: Concurrent edit — second transaction fails on stock mismatch.

**Data integrity checks (after each happy path):**

- Old order IDs still exist in `Order` table but are `CANCELLED`.
- Old order items remain attached to cancelled orders for history.
- New orders have correct `fulfillmentWarehouseId`, `deliveryFeeId`, `deliveryFeeAmount`.
- New order items have correct `warehouseStockId`, `price`, `quantity`.
- Stock levels (quantity + reservedQuantity) are consistent across all affected warehouses.
- Stock movements exist for every reversal and every new reservation/deduction.
- Customer record matches input.
- `totalPrice` on new orders matches sum of their items.

### E2E Tests

**Full seller flow:**

1. Create split order (2 children) via seller creation page.
2. Navigate to edit page for child 1.
3. Verify all items from both children are in cart.
4. Remove one item.
5. Change city.
6. Preview route — may show single order or different split.
7. Confirm edit.
8. Verify old orders are gone, new order(s) exist with correct data.
9. Verify stock is consistent.

**Status preservation flow:**

1. Create split order (2 children, NOT_CONFIRMED).
2. Confirm child 1 via table action.
3. Edit child 2 via edit page.
4. Verify stock reversal uses `quantity` for confirmed child, `reservedQuantity` for not-confirmed child.
5. Verify new orders get correct effective status.

## Rollout

1. **Backend first**: implement `editOrderGroup` action with full test coverage.
2. **Frontend second**: implement `SellerSplitOrderEdit` component.
3. **Dispatch last**: update seller edit page to route to correct component.
4. **Feature flag**: consider gating behind `NEXT_PUBLIC_ENABLE_SPLIT_ORDER_EDIT` initially.

## Open Decisions

1. Should the edit flow be available for admin/warehouse contexts too, or seller-only initially?
2. Maximum allowed `maxSplitOrders` for edit — same as creation (3) or different?
3. Should replacement order numbers get an explicit replacement suffix/prefix?
4. Should old and new split groups be linked through an explicit history table for support tooling?
