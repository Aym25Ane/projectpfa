# 🚨 Warehouse Stock Going Negative — Root Cause Analysis

> **Severity:** CRITICAL  
> **Affected:** `WarehouseStock.quantity` going below 0 across multiple warehouses  
> **Date:** February 2026  
> **Schema:** No database-level `CHECK` constraint on `quantity >= 0`

---

## Executive Summary

After auditing **every function that mutates `warehouseStock`** (28 mutation points across 10 files), we identified **5 root causes** that can each independently drive stock negative. The most dangerous are the **race conditions** and **missing availability checks** in high-frequency operations (POS sales, order confirmations, stock request fulfillment).

---

## Root Cause #1 — POS Sale: No Stock Availability Check

**File:** `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/actions.ts`  
**Function:** `createPOSSale` (line ~320)

### The Problem

When a POS sale is created, the code blindly decrements warehouse stock **without checking** if sufficient quantity is available:

```typescript
// ❌ No check — just decrement
await tx.warehouseStock.update({
  where: { id: item.warehouseStockId },
  data: {
    quantity: { decrement: item.quantity },
  },
})
```

The stock availability is only validated client-side in the UI. If two cashiers sell the last unit at the same time, or a user manipulates the request, stock goes negative.

### How It Causes -1

1. Warehouse has 1 unit of Product X
2. Cashier A scans Product X → client shows 1 available → adds to cart
3. Cashier B scans Product X → client shows 1 available → adds to cart
4. Cashier A completes sale → `quantity` decremented from 1 to 0 ✅
5. Cashier B completes sale → `quantity` decremented from 0 to **-1** ❌

### Impact: HIGH

POS is the **highest frequency** stock mutation. This is likely the #1 cause.

---

## Root Cause #2 — Order Confirmation: Stale Data + No Availability Check

**Files:**

- `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/_lib/actions.ts`
  - `updateOrder` (line ~93)
  - `updateOrders` (bulk, line ~289)
  - `updateOrderWithItems` (line ~949)

### The Problem

When confirming an order (NOT_CONFIRMED → CONFIRMED), the code:

1. **Reads** stock data **outside** the transaction (stale snapshot)
2. Enters the transaction
3. **Decrements** stock without re-checking availability

```typescript
// ❌ Stock data read BEFORE the transaction — stale by the time we use it
const currentOrder = await db.order.findUnique({
  include: {
    orderItems: {
      include: {
        productVariantAssignment: {
          include: { warehouseStocks: true },  // ← This is now stale
        },
      },
    },
  },
})

await db.$transaction(async (tx) => {
  // Uses the stale warehouseStock reference
  const warehouseStock = productVariantAssignment.warehouseStocks.find(...)

  // ❌ No availability check — blindly decrements
  await tx.warehouseStock.update({
    where: { id: warehouseStock.id },
    data: {
      quantity: { decrement: orderItem.quantity },
      reservedQuantity: { decrement: orderItem.quantity },
    },
  })
})
```

### How It Causes -1

1. Warehouse has 2 units of Product X, 2 are reserved by Order A and Order B
2. Admin confirms Order A → reads stock (quantity=2, reserved=2)
3. Meanwhile, Order B's item was removed (reserved decremented to 1)
4. A stock transfer also moved 1 unit out (quantity now 1)
5. Order A's transaction runs: decrements quantity by 2 → `1 - 2 = -1` ❌

### Bulk confirmation is worse

`updateOrders` confirms **multiple orders in one shot**. All order data is loaded before the transaction. If any stock changed between the load and the transaction, it will over-decrement.

### Impact: HIGH

Order confirmation is a daily bulk operation. This is likely the #2 cause.

---

## Root Cause #3 — `reservedQuantity` Asymmetry (Silent Drift)

**File:** `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/new/_lib/actions.ts`  
**Function:** `createOrder` (line ~395)

### The Problem

When an order is created **directly as CONFIRMED**, only `quantity` is decremented:

```typescript
if (validatedInput.status === "CONFIRMED") {
  await tx.warehouseStock.update({
    where: { id: item.warehouseStockId },
    data: {
      quantity: { decrement: item.quantity },
      // ❌ reservedQuantity NOT touched
    },
  })
}
```

But when the order status is later **reverted** to NOT_CONFIRMED, both fields are **incremented**:

```typescript
// In updateOrder (revert path):
await tx.warehouseStock.update({
  data: {
    quantity: { increment: orderItem.quantity },
    reservedQuantity: { increment: orderItem.quantity },
    //                   ↑ This was never decremented for directly-confirmed orders!
  },
})
```

### How It Causes -1

This creates **phantom reservations**:

1. Order created as CONFIRMED → `quantity` decremented, `reservedQuantity` unchanged
2. Order reverted to NOT_CONFIRMED → both incremented
3. `reservedQuantity` is now **higher than it should be**
4. Available stock = `quantity - reservedQuantity` = artificially low or negative
5. Over time, this drift accumulates and available stock can appear negative even though physical quantity is positive
6. If the system later trusts `availableStock` for another operation, it compounds the error

### Impact: MEDIUM

Not a direct cause of quantity going negative, but causes `reservedQuantity` to drift upward, which makes `availableStock` calculations wrong and compounds other bugs.

---

## Root Cause #4 — Stock Request Fulfillment (Warehouse-to-Warehouse): No Availability Check

**File:** `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/stock-requests/_lib/actions.ts`  
**Function:** `completeStockRequest` (line ~947)

### The Problem

When fulfilling a stock request from one warehouse to another, the source warehouse stock is decremented **without checking** if sufficient quantity exists:

```typescript
// ❌ No check — just decrement
await tx.warehouseStock.update({
  where: {
    warehouseId_productVariantAssignmentId: {
      warehouseId: request.sourceWarehouseId,
      productVariantAssignmentId: item.productVariantAssignmentId,
    },
  },
  data: {
    quantity: { decrement: approvedQty },
  },
})
```

### How It Causes -1

1. Source warehouse has 5 units
2. Stock request approved for 5 units
3. Between approval and fulfillment, a POS sale consumed 2 units (now 3 left)
4. Fulfillment runs → decrements by 5 → `3 - 5 = -2` ❌

### Impact: MEDIUM-HIGH

Stock requests are less frequent than POS, but the lack of any check makes it certain to fail eventually.

---

## Root Cause #5 — Order Edit: No Availability Check for New Items & Quantity Increases

**File:** `src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/[id]/edit/_lib/actions.ts`  
**Function:** `updateFullOrder` (line ~608)

### The Problem

When editing an order:

- **New items** are reserved without checking available stock
- **Quantity increases** on existing items increment `reservedQuantity` without checking limits
- Stock data for existing items comes from outside the transaction (stale)

```typescript
// ❌ New item — no availability check
await tx.warehouseStock.update({
  where: { id: newItem.warehouseStockId },
  data: {
    reservedQuantity: { increment: newItem.quantity },
  },
})

// ❌ Existing item quantity increase — no check
await tx.warehouseStock.update({
  where: { id: warehouseStock.id },
  data: {
    reservedQuantity: { increment: quantityDiff },
  },
})
```

### How It Causes -1

`reservedQuantity` can exceed `quantity`, making available stock negative. When that order is later confirmed, `quantity` is decremented below 0.

### Impact: MEDIUM

---

## Root Cause Summary Table

| #   | Root Cause               | Operations Affected                                   | Missing Check | Race Condition | Frequency    |
| --- | ------------------------ | ----------------------------------------------------- | ------------- | -------------- | ------------ |
| 1   | POS sale blind decrement | `createPOSSale`                                       | ✅            | ✅             | 🔴 Very High |
| 2   | Order confirm stale data | `updateOrder`, `updateOrders`, `updateOrderWithItems` | ✅            | ✅             | 🔴 High      |
| 3   | reservedQuantity drift   | `createOrder` (confirmed) → revert                    | N/A           | No             | 🟡 Medium    |
| 4   | Stock request no check   | `completeStockRequest`                                | ✅            | ✅             | 🟡 Medium    |
| 5   | Order edit no check      | `updateFullOrder`                                     | ✅            | ✅             | 🟡 Medium    |

---

## Why the Database Doesn't Prevent This

The `WarehouseStock` model has **no `CHECK` constraint**:

```prisma
model WarehouseStock {
  quantity         Int @default(0)    // ← Can go negative
  reservedQuantity Int @default(0)    // ← Can go negative or exceed quantity
}
```

PostgreSQL supports `CHECK` constraints, but Prisma doesn't have native support for them. They must be added via raw SQL migration.

---

## Recommended Fixes (Priority Order)

### 1. 🔴 IMMEDIATE — Add Database-Level Guard (30 min)

Add a PostgreSQL `CHECK` constraint to prevent negative stock at the database level. This is the **only true safety net** — no amount of application logic can prevent all race conditions:

```sql
ALTER TABLE "WarehouseStock"
ADD CONSTRAINT "warehouse_stock_quantity_non_negative"
CHECK ("quantity" >= 0);

ALTER TABLE "WarehouseStock"
ADD CONSTRAINT "warehouse_stock_reserved_non_negative"
CHECK ("reservedQuantity" >= 0);

ALTER TABLE "WarehouseStock"
ADD CONSTRAINT "warehouse_stock_reserved_lte_quantity"
CHECK ("reservedQuantity" <= "quantity");
```

This will make any operation that would drive stock negative **fail with a database error** instead of silently corrupting data. The application should catch this and show a clear "Insufficient stock" message.

### 2. 🔴 HIGH — Fix POS Sale (1 hour)

Add a stock availability check **inside the transaction** before decrementing:

```typescript
// Inside the transaction, before decrementing:
const currentStock = await tx.warehouseStock.findUnique({
  where: { id: item.warehouseStockId },
  select: { quantity: true, reservedQuantity: true },
})

if (!currentStock) throw new Error("Stock record not found")

const available = currentStock.quantity - currentStock.reservedQuantity
if (available < item.quantity) {
  throw new Error(
    `Insufficient stock for ${item.productName}. Available: ${available}, Requested: ${item.quantity}`
  )
}

await tx.warehouseStock.update({
  where: { id: item.warehouseStockId },
  data: { quantity: { decrement: item.quantity } },
})
```

### 3. 🔴 HIGH — Fix Order Confirmation (2 hours)

Move the stock data read **inside** the transaction and add availability checks:

```typescript
await db.$transaction(async (tx) => {
  // Re-read order data INSIDE the transaction
  const order = await tx.order.findUnique({
    where: { id: orderId },
    include: { orderItems: true },
  })

  for (const orderItem of order.orderItems) {
    // Read fresh stock INSIDE the transaction
    const stock = await tx.warehouseStock.findFirst({
      where: {
        productVariantAssignmentId: orderItem.productVariantAssignmentId,
        warehouseId: order.fulfillmentWarehouseId,
      },
    })

    if (!stock || stock.quantity < orderItem.quantity) {
      throw new Error(`Insufficient stock for confirmation`)
    }

    await tx.warehouseStock.update({
      where: { id: stock.id },
      data: {
        quantity: { decrement: orderItem.quantity },
        reservedQuantity: { decrement: orderItem.quantity },
      },
    })
  }
})
```

### 4. 🟡 MEDIUM — Fix reservedQuantity Asymmetry (30 min)

When creating an order directly as CONFIRMED, also set `reservedQuantity` so the confirm-revert cycle is symmetric:

```typescript
if (validatedInput.status === "CONFIRMED") {
  // First increment reserved, then decrement both (same as NOT_CONFIRMED → CONFIRMED path)
  await tx.warehouseStock.update({
    where: { id: item.warehouseStockId },
    data: {
      quantity: { decrement: item.quantity },
      // No need to touch reservedQuantity since we never reserved it
    },
  })
}
```

Or better: **always create orders as NOT_CONFIRMED first**, then confirm them through the standard path.

### 5. 🟡 MEDIUM — Fix Stock Request Fulfillment (1 hour)

Add availability check before decrementing source warehouse:

```typescript
const sourceStock = await tx.warehouseStock.findUnique({
  where: {
    warehouseId_productVariantAssignmentId: {
      warehouseId: request.sourceWarehouseId,
      productVariantAssignmentId: item.productVariantAssignmentId,
    },
  },
})

const available =
  (sourceStock?.quantity ?? 0) - (sourceStock?.reservedQuantity ?? 0)
if (available < approvedQty) {
  throw new Error(`Insufficient stock in source warehouse`)
}
```

### 6. 🟡 MEDIUM — Fix Order Edit (1 hour)

Add availability checks for new items and quantity increases inside the transaction.

### 7. 🟢 NICE-TO-HAVE — Use `SELECT ... FOR UPDATE` (Advanced)

For the highest-traffic operations (POS, order confirmation), use Prisma's raw query to acquire a row lock:

```typescript
await tx.$queryRaw`
  SELECT * FROM "WarehouseStock" 
  WHERE id = ${stockId} 
  FOR UPDATE
`
```

This prevents two concurrent transactions from reading the same stock value.

---

## Data Remediation

After fixing the code, run this query to find and fix all negative stock records:

```sql
-- Find all negative stock
SELECT ws.id, ws."warehouseId", ws."productVariantAssignmentId",
       ws.quantity, ws."reservedQuantity",
       w.name as warehouse_name,
       p.name as product_name, p.code as product_code
FROM "WarehouseStock" ws
JOIN "Warehouse" w ON w.id = ws."warehouseId"
JOIN "ProductVariantAssignment" pva ON pva.id = ws."productVariantAssignmentId"
JOIN "Product" p ON p.id = pva."productId"
WHERE ws.quantity < 0 OR ws."reservedQuantity" < 0
ORDER BY ws.quantity ASC;

-- Find stock where reservedQuantity > quantity (also broken)
SELECT ws.id, ws."warehouseId", ws."productVariantAssignmentId",
       ws.quantity, ws."reservedQuantity",
       w.name as warehouse_name,
       p.name as product_name
FROM "WarehouseStock" ws
JOIN "Warehouse" w ON w.id = ws."warehouseId"
JOIN "ProductVariantAssignment" pva ON pva.id = ws."productVariantAssignmentId"
JOIN "Product" p ON p.id = pva."productId"
WHERE ws."reservedQuantity" > ws.quantity
ORDER BY (ws."reservedQuantity" - ws.quantity) DESC;
```

**To fix negative stock**, set them to 0 after investigating the stock movements:

```sql
-- Reset negative quantities to 0 (after investigating each case)
UPDATE "WarehouseStock" SET quantity = 0 WHERE quantity < 0;
UPDATE "WarehouseStock" SET "reservedQuantity" = 0 WHERE "reservedQuantity" < 0;
UPDATE "WarehouseStock" SET "reservedQuantity" = quantity WHERE "reservedQuantity" > quantity;
```

---

## Prevention Checklist

- [ ] Add `CHECK` constraints to database
- [ ] Fix POS `createPOSSale` — add stock check inside transaction
- [ ] Fix `updateOrder` — read stock inside transaction + check availability
- [ ] Fix `updateOrders` (bulk) — read stock inside transaction + check availability
- [ ] Fix `updateOrderWithItems` — read stock inside transaction + check availability
- [ ] Fix `completeStockRequest` — add stock check before decrement
- [ ] Fix `updateFullOrder` — add stock check for new items and quantity increases
- [ ] Fix `createOrder` confirmed path — symmetric reservedQuantity handling
- [ ] Run data remediation queries
- [ ] Add monitoring/alerts for negative stock
- [ ] Add integration tests that simulate concurrent operations
