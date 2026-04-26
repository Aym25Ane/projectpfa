# Unified Order Creation & Edit Plan

## Implementation Status

**Fully implemented on 2026-04-25** for admin, warehouse, and seller. Old duplicated components deleted.

- `SellerOrderCreation` accepts `context: "seller" | "admin"` prop (defaults `"seller"`).
- Admin creation page uses `context="admin"` with QR Scanner + OrderProductGrid, admin dictionaries, admin redirect URL.
- Admin edit page uses `context="admin"` with `splitOrderEdit` prop via `ensureSingleOrderSplitGroup` + `getSplitOrderGroupForEdit` + `editOrderGroup`.
- Warehouse creation page uses `context="admin"` with admin dictionaries, warehouse redirect URL.
- Warehouse edit page uses `context="admin"` with `splitOrderEdit`, same pattern as admin edit (plus warehouse authorization check).
- Full i18n (en/fr/ar) in admin dictionaries (`orders.create` and `orders.edit` sections). Warehouse reuses admin dictionary.
- `ensureSingleOrderSplitGroup` supports admin and warehouse managers (skips seller ownership check).
- Deleted: `SinglePageOrderCreation`, `SinglePageOrderEdit`, `EditOrderCartTable`, `EditOrderProductGrid`, `EditOrderQRScanner`, `EditOrderProgress`, `edit/_lib/actions.ts` (~1600 lines removed).

## Related Notes

- [Seller Order Creation Flow](./seller-order-creation-flow.md)
- [Split Order Group Edit Plan](./split-order-group-edit-plan.md)
- [Split Order Suggestion Plan](./split-order-suggestion-plan.md)

## Goal

Unify the admin and seller order creation and edit flows into a single component (`SellerOrderCreation`) that adapts its behavior based on a `context` prop. This eliminates ~2600 lines of duplicated code, adds full i18n to admin pages, and gives admin the same modern UX (confirmation dialogs, split order support, risk assessment) that the seller already has.

## Current State

### Seller (complete, production)

| Area | Component | Lines | i18n |
|---|---|---|---|
| Create | `SellerOrderCreation` | ~2497 | Full (en/fr/ar) |
| Edit (single) | `SellerOrderCreation` + `splitOrderEdit` prop via `ensureSingleOrderSplitGroup` | shared | Full |
| Edit (split group) | `SellerOrderCreation` + `splitOrderEdit` prop via `SellerSplitOrderEdit` | shared | Full |

### Admin (outdated, needs replacement)

| Area | Component | Lines | i18n |
|---|---|---|---|
| Create | `SinglePageOrderCreation` | 577 | None — hardcoded English |
| Edit | `SinglePageOrderEdit` | 904 | None — hardcoded English |

### Key Differences

| Behavior | Seller | Admin |
|---|---|---|
| Product selection | Inline search + category filter (seller-visible products) | QR Scanner tab + warehouse-scoped product grid |
| Warehouse resolution | Auto-routed from city at creation time | Route preview inside `CustomerInfoForm` |
| Split orders | Full split suggestion UI with preview dialog | No split support |
| Confirmation dialog | AlertDialog with full summary before create/save | None — direct button click |
| Pricing summary | Cost Price / Delivery Fee / Your Profit / Total | Cost Price / Selling Price / Delivery Cost / Profit / Total |
| Force confirm / risk | Full risk UI with alert and liability checkbox | No risk assessment UI |
| Create action | `createOrder` | Same `createOrder` |
| Edit action | `editOrderGroup` (cancel-and-replace) | `editOrder` (in-place mutation) |
| Redirect after create | `/dashboards/seller/orders/new-orders` | `/dashboards/admin/orders/new-orders` |

## Strategy

Reuse `SellerOrderCreation` as the **unified orchestrator** by adding a `context` prop (`"seller"` | `"admin"`). Conditional branching inside the component handles the differences. This mirrors the pattern already used for seller split-group edit via the `splitOrderEdit` prop.

## Implementation Phases

### Phase 1: Context-Aware Props

Add to `SellerOrderCreation` (or rename to `UnifiedOrderCreation`):

```typescript
interface UnifiedOrderCreationProps {
  context: "seller" | "admin"     // default "seller"
  locale: LocaleType
  dictionary?: ...                // seller or admin create dictionary
  editDictionary?: ...            // seller or admin edit dictionary
  redirectUrl?: string            // override post-create/edit redirect
  splitOrderEdit?: ...            // same as current
}
```

Conditional behavior based on `context`:

| Condition | `context="seller"` | `context="admin"` |
|---|---|---|
| Product selection | Inline search grid (existing seller code) | QR Scanner tab + `OrderProductGrid` (warehouse-scoped) |
| Warehouse | Auto-resolved from city | From `CustomerInfoForm` route preview (`routedWarehouseId`) |
| Split suggestion | Enabled (if feature flag) | Disabled (admin creates single-warehouse orders) |
| Confirmation dialog | Full AlertDialog | Same AlertDialog (new for admin) |
| Pricing grid | Cost / Delivery / Profit / Total | Cost / Selling Price / Delivery / Profit / Total |
| Force confirm risk | Full risk UI | Same risk UI |
| Cart table labels | Product / Admin Price / Customer Price | Same |
| Create button label | "Create Order" | "Create Order" |
| Save button label (edit) | "Save Split Group Changes" | "Save Order Changes" |

### Phase 2: Admin Creation Page

**File**: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/page.tsx`

Replace:
```tsx
<SinglePageOrderCreation />
```

With:
```tsx
<UnifiedOrderCreation
  context="admin"
  locale={locale}
  dictionary={createDictionary}
  redirectUrl="/dashboards/admin/orders/new-orders"
/>
```

### Phase 3: Admin Edit Page

**File**: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/page.tsx`

Reuse the same pattern as seller edit:

1. Call `ensureSingleOrderSplitGroup(orderId)` to create a virtual split group
2. Call `getSplitOrderGroupForEdit(orderId)` to load combined data
3. Render `UnifiedOrderCreation` with `context="admin"` and `splitOrderEdit={...}` prop

Replace:
```tsx
<SinglePageOrderEdit orderId={orderId} order={order} />
```

With:
```tsx
<UnifiedOrderCreation
  context="admin"
  locale={locale}
  dictionary={createDictionary}
  editDictionary={editDictionary}
  splitOrderEdit={mappedSplitGroupData}
  redirectUrl="/dashboards/admin/orders/new-orders"
/>
```

### Phase 4: Admin Dictionary

Add `orders.create` and `orders.edit` sections to all three admin dictionaries:

- `src/data/dictionaries/en/dashboards/admin.json`
- `src/data/dictionaries/fr/dashboards/admin.json`
- `src/data/dictionaries/ar/dashboards/admin.json`

Structure mirrors `seller.json` with admin-appropriate labels:
- "Seller Profit" → "Seller Profit" (admin views the seller's margin)
- "Your Profit" → "Seller Profit"
- No `splitGroup` section under edit (admin doesn't use split-group UI)
- Add `productSelection.qrScanner` labels for the QR scanner tab

### Phase 5: Cleanup (Delete)

After the unified flow is verified for both admin creation and admin edit:

| File to Delete | Lines | Reason |
|---|---|---|
| `admin/orders/new/_components/single-page-order-creation.tsx` | 577 | Replaced by `UnifiedOrderCreation` |
| `admin/orders/[id]/edit/_components/single-page-order-edit.tsx` | 904 | Replaced by `UnifiedOrderCreation` with `splitOrderEdit` |
| `admin/orders/[id]/edit/_components/edit-order-cart-table.tsx` | 245 | No longer needed (edit uses same cart as create) |
| `admin/orders/[id]/edit/_components/edit-order-product-grid.tsx` | 328 | No longer needed |
| `admin/orders/[id]/edit/_components/edit-order-qr-scanner.tsx` | 174 | No longer needed |
| `admin/orders/[id]/edit/_lib/actions.ts` → `editOrder` function | ~300 | Replaced by `editOrderGroup` |

**Total deleted**: ~2528 lines

## Component Reuse Map

### Directly Reused (no changes)

- `CustomerInfoForm` — shared by both contexts
- `CitySelector` — shared by both contexts
- `OrderCartTable` — shared by both contexts
- `OrderNotesForm` — shared by both contexts
- `createOrder` action — shared
- `editOrderGroup` action — shared
- `previewOrderRoute` action — shared
- `ensureSingleOrderSplitGroup` — shared
- `getSplitOrderGroupForEdit` — shared

### Conditionally Rendered (import when `context="admin"`)

- `OrderQRScanner` — admin-only QR scanner tab
- `OrderProductGrid` — admin-only warehouse-scoped product browsing
- `OrderProductDialog` — admin-only product variant selection

### Kept for Seller (import when `context="seller"`)

- `getSellerRoutableProductsForOrder` — seller-scoped product query
- `getCategoriesForOrder` — seller product category filter
- Inline product search/grid — seller's built-in product browsing
- Inline product dialog — seller's variant matrix dialog

## Pricing Model (Reference)

The pricing calculation is identical across contexts. The only difference is the summary labels:

```
totalCostPrice  = SUM(item.sellingPrice * item.quantity)   // seller's product cost
totalSellingPrice = SUM(item.customPrice * item.quantity)   // customer price (items total)
deliveryFee       = routeContext.deliveryFee ?? 0

orderGrandTotal = totalSellingPrice                        // items total only
sellerProfit    = totalSellingPrice - totalCostPrice - deliveryFee
```

This matches the backend: `Order.totalPrice` = products only (no delivery fee).

## Open Decisions

1. **Rename `SellerOrderCreation` to `UnifiedOrderCreation`?** — Recommended. The current name is misleading when used for admin. The file can stay in the seller directory or be moved to a shared location.
2. **Should admin edit use `editOrderGroup` (cancel-and-replace) or keep `editOrder` (in-place)?** — The plan uses cancel-and-replace for consistency. In-place mutation has different stock semantics per status. Cancel-and-replace is simpler and already battle-tested for seller.
3. **Warehouse context edit page** — The warehouse dashboard also has an order edit page at `warehouse/orders/[id]/edit`. Should it also be unified? Not in scope for this plan but the same pattern would apply.

## Risk Assessment

- **Low risk**: Admin creation — new flow, no existing behavior to break
- **Medium risk**: Admin edit — replacing `editOrder` with `editOrderGroup` changes stock semantics. Test with mixed-status orders.
- **No risk**: Seller flow — `context` prop defaults to `"seller"`, no behavioral change

## Implementation Order

1. Add `context` prop to `SellerOrderCreation` with default `"seller"`
2. Add admin conditional branches (QR scanner, product grid, pricing labels)
3. Wire admin creation page
4. Wire admin edit page (reusing `ensureSingleOrderSplitGroup` + `editOrderGroup`)
5. Add admin dictionaries (en/fr/ar)
6. Test admin creation and edit manually
7. Delete old admin components
8. Optionally rename `SellerOrderCreation` → `UnifiedOrderCreation`

## Canonical Code Paths

- Unified component: `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/_components/seller-order-creation.tsx`
- Admin creation page: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/page.tsx`
- Admin edit page: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/page.tsx`
- Seller edit page (reference): `src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/[id]/edit/page.tsx`
- Shared actions: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`
- Shared queries: `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/queries.ts`
- Admin dictionary: `src/data/dictionaries/en/dashboards/admin.json`
- Seller dictionary (template): `src/data/dictionaries/en/dashboards/seller.json`
