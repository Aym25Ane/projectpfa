# POS System Enhancement Implementation Guide

## Table of Contents

1. [Requirements Summary](#requirements-summary)
2. [Current System Analysis](#current-system-analysis)
3. [Simplified Solution](#simplified-solution)
4. [Database Schema Changes](#database-schema-changes)
5. [Implementation Plan](#implementation-plan)
6. [API & Actions Design](#api--actions-design)
7. [UI Components](#ui-components)

---

## Requirements Summary

| Feature            | Decision                                                                                    |
| ------------------ | ------------------------------------------------------------------------------------------- |
| **Returns**        | Full sale return only → mark as `RETURNED` status, restore stock, create new sale if needed |
| **Payments**       | Simple enum on POSSale - one payment method per sale, no split payments                     |
| **Loan**           | Just a payment method (`LOAN`) - customer pays later                                        |
| **Loyalty Points** | Never expire, can be activated/deactivated per customer                                     |
| **Return Window**  | No time limit - can return anytime                                                          |
| **Offline Mode**   | Ignore for now - not implementing                                                           |
| **Reports**        | Separate session later                                                                      |

---

## Current System Analysis

### Existing POS Location

```text
src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/
├── page.tsx
├── types.ts
├── _components/
│   ├── pos-interface.tsx
│   ├── shopping-cart.tsx
│   ├── customer-form.tsx
│   ├── payment-method-selection.tsx
│   ├── qr-scanner.tsx
│   ├── product-browser.tsx
│   └── order-ticket.tsx
├── _hooks/
│   ├── use-cart.ts
│   └── use-pos-order.ts
└── _lib/
    ├── actions.ts
    └── queries.ts
```

### Current Problems

1. **Shared Table:** POS uses the same `Order` table as online orders
2. **Hardcoded Payment:** Always sets `paymentMethod: "CASH_ON_DELIVERY"` regardless of selection
3. **No Returns:** Cannot return/void sales
4. **No Loan Tracking:** No way to track who owes money
5. **No Loyalty:** No customer rewards system

---

## Simplified Solution

### Architecture Overview

```text
┌─────────────────────────────────────────────────────────────────┐
│                       POS SYSTEM (Simplified)                    │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐         ┌──────────────┐                      │
│  │   POSSale    │────────▶│ POSSaleItem  │                      │
│  │              │         │              │                      │
│  │ status:      │         └──────────────┘                      │
│  │ - COMPLETED  │                                               │
│  │ - RETURNED   │                                               │
│  │              │                                               │
│  │ paymentMethod│                                               │
│  │ - CASH       │                                               │
│  │ - CARD       │                                               │
│  │ - LOAN  ◀────┼─── Customer pays later                        │
│  └──────────────┘                                               │
│                                                                  │
│  ┌──────────────┐         ┌──────────────┐                      │
│  │ LoyaltyCard  │────────▶│LoyaltyTrans. │                      │
│  │ (per customer│         │ (no expiry)  │                      │
│  │  isActive)   │         └──────────────┘                      │
│  └──────────────┘                                               │
│                                                                  │
└─────────────────────────────────────────────────────────────────┘
```

### Return Flow (Simple)

```text
1. Find sale by sale number
2. Mark entire sale as RETURNED
3. Restore ALL items to warehouse stock
4. Deduct loyalty points (if any were earned)
5. If customer wants some items → Create a NEW sale
```

### Loan Flow

```text
1. Customer selects items
2. Cashier selects LOAN as payment method
3. Sale created with paymentMethod = LOAN
4. Customer appears in "Unpaid Sales" list
5. When customer pays → Update sale to paymentMethod = CASH/CARD + paidAt timestamp
```

---

## Database Schema Changes

### New Prisma Schema

```prisma
// ================================
// POS SALE SYSTEM (Simplified)
// ================================

model POSSale {
  id            String          @id @default(cuid())
  saleNumber    String          @unique // Format: POS-{warehouseId}-{timestamp}

  // Location & Staff
  warehouseId   Int
  cashierId     String          // User who processed the sale

  // Customer (optional for walk-ins)
  customerId    Int?
  customerName  String?         // For walk-ins without registration
  customerPhone String?         // For walk-ins without registration

  // Financial
  subtotal      Float           // Sum of all items before discount
  discountAmount Float          @default(0)
  discountReason String?
  totalAmount   Float           // Final amount (subtotal - discount)

  // Payment - Simple enum, no separate table
  paymentMethod POSPaymentMethod
  paidAt        DateTime?       // When payment was received (null for LOAN until paid)

  // Loyalty
  loyaltyPointsEarned  Int      @default(0)
  loyaltyPointsUsed    Int      @default(0)
  loyaltyDiscount      Float    @default(0)

  // Status
  status        POSSaleStatus   @default(COMPLETED)
  returnedAt    DateTime?       // When sale was returned (if status = RETURNED)
  returnReason  String?         // Why it was returned
  returnedById  String?         // Who processed the return

  notes         String?
  createdAt     DateTime        @default(now())
  updatedAt     DateTime        @updatedAt

  // Relations
  warehouse     Warehouse       @relation("WarehousePOSSales", fields: [warehouseId], references: [id])
  cashier       User            @relation("CashierPOSSales", fields: [cashierId], references: [id])
  customer      Customer?       @relation(fields: [customerId], references: [id])
  returnedBy    User?           @relation("ReturnProcessorPOSSales", fields: [returnedById], references: [id])

  items         POSSaleItem[]
  stockMovements StockMovement[] @relation("POSSaleStockMovements")
  loyaltyTransaction LoyaltyTransaction?

  @@index([warehouseId, createdAt])
  @@index([customerId])
  @@index([status])
  @@index([paymentMethod, paidAt]) // For finding unpaid loans
}

model POSSaleItem {
  id                         Int      @id @default(autoincrement())
  saleId                     String

  // Product info
  productId                  Int
  productVariantAssignmentId Int
  warehouseStockId           Int

  // Snapshot of product info at time of sale
  productName                String
  variantName                String
  sku                        String

  // Pricing
  quantity                   Int
  unitPrice                  Float
  totalPrice                 Float    // quantity * unitPrice

  createdAt                  DateTime @default(now())

  // Relations
  sale                     POSSale                  @relation(fields: [saleId], references: [id], onDelete: Cascade)
  product                  Product                  @relation(fields: [productId], references: [id])
  productVariantAssignment ProductVariantAssignment @relation("POSSaleItemVariant", fields: [productVariantAssignmentId], references: [id])
  warehouseStock           WarehouseStock           @relation("POSSaleItemStock", fields: [warehouseStockId], references: [id])

  @@index([saleId])
}

// ================================
// LOYALTY SYSTEM (Simplified)
// ================================

model LoyaltyCard {
  id              String    @id @default(cuid())
  customerId      Int       @unique  // One card per customer
  cardNumber      String    @unique  // Physical card number or auto-generated

  // Points (never expire)
  currentBalance  Int       @default(0)
  totalEarned     Int       @default(0)
  totalRedeemed   Int       @default(0)

  // Status - can activate/deactivate
  isActive        Boolean   @default(true)

  createdAt       DateTime  @default(now())
  updatedAt       DateTime  @updatedAt

  // Relations
  customer        Customer  @relation(fields: [customerId], references: [id])
  transactions    LoyaltyTransaction[]

  @@index([cardNumber])
}

model LoyaltyTransaction {
  id          String                  @id @default(cuid())
  cardId      String
  type        LoyaltyTransactionType
  points      Int                     // Positive for earn, negative for redeem/deduct

  // Reference to what caused this transaction
  saleId      String?                 @unique // Sale that earned/redeemed points

  description String?
  createdAt   DateTime                @default(now())

  // Relations
  card        LoyaltyCard             @relation(fields: [cardId], references: [id])
  sale        POSSale?                @relation(fields: [saleId], references: [id])

  @@index([cardId, createdAt])
}

// ================================
// ENUMS
// ================================

enum POSSaleStatus {
  COMPLETED   // Normal completed sale
  RETURNED    // Entire sale was returned
}

enum POSPaymentMethod {
  CASH            // Cash payment
  CARD            // Credit/Debit card
  BANK_TRANSFER   // Bank transfer
  MOBILE_PAYMENT  // Mobile payment (e.g., Orange Money)
  LOAN            // Customer will pay later
}

enum LoyaltyTransactionType {
  EARN            // Points earned from purchase
  REDEEM          // Points redeemed for discount
  RETURN_DEDUCT   // Points deducted due to return
  MANUAL_ADJUST   // Manual adjustment by admin
}
```

### Updates to Existing Models

```prisma
// Add to Customer model:
model Customer {
  // ... existing fields ...

  loyaltyCard   LoyaltyCard?
  posSales      POSSale[]
}

// Add to User model:
model User {
  // ... existing fields ...

  posSalesCashier    POSSale[] @relation("CashierPOSSales")
  posSalesReturned   POSSale[] @relation("ReturnProcessorPOSSales")
}

// Add to Warehouse model:
model Warehouse {
  // ... existing fields ...

  posSales      POSSale[] @relation("WarehousePOSSales")
}

// Add to Product model:
model Product {
  // ... existing fields ...

  posSaleItems  POSSaleItem[]
}

// Add to ProductVariantAssignment model:
model ProductVariantAssignment {
  // ... existing fields ...

  posSaleItems  POSSaleItem[] @relation("POSSaleItemVariant")
}

// Add to WarehouseStock model:
model WarehouseStock {
  // ... existing fields ...

  posSaleItems  POSSaleItem[] @relation("POSSaleItemStock")
}

// Add to StockMovement model:
model StockMovement {
  // ... existing fields ...

  posSaleId     String?
  posSale       POSSale? @relation("POSSaleStockMovements", fields: [posSaleId], references: [id])
}

// Update StockMovementType enum:
enum StockMovementType {
  PURCHASE      // From provider to main stock
  TRANSFER      // From main stock to warehouse
  SALE          // Online order sale
  POS_SALE      // In-store POS sale
  RETURN        // Online order return
  POS_RETURN    // POS sale return (stock restored)
  ADJUSTMENT    // Manual adjustment
}
```

---

## Implementation Plan

### Phase 1: Database & Core (Week 1)

#### Step 1.1: Create Migration

```bash
npx prisma migrate dev --name add_pos_sales_system
```

#### Step 1.2: Update POS Actions

Replace `createPOSOrder` to create `POSSale` instead of `Order`.

**File:** `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/actions.ts`

```typescript
export async function createPOSSale(data: CreatePOSSaleData) {
  // 1. Validate user is warehouse manager
  // 2. Generate sale number
  // 3. Create POSSale with items in transaction
  // 4. Update warehouse stock (decrement)
  // 5. Create stock movements (type: POS_SALE)
  // 6. Handle loyalty points if customer has active card
  // 7. Return sale with receipt data
}
```

#### Step 1.3: Update Types

**File:** `src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/types.ts`

```typescript
export interface CreatePOSSaleData {
  customer?: {
    id?: number
    name?: string
    phone?: string
  }
  items: Array<{
    productId: number
    productVariantAssignmentId: number
    warehouseStockId: number
    quantity: number
    unitPrice: number
    productName: string
    variantName: string
    sku: string
  }>
  paymentMethod: POSPaymentMethod
  discountAmount?: number
  discountReason?: string
  loyaltyPointsToUse?: number
  notes?: string
}

export type POSPaymentMethod =
  | "CASH"
  | "CARD"
  | "BANK_TRANSFER"
  | "MOBILE_PAYMENT"
  | "LOAN"

export type POSSaleStatus = "COMPLETED" | "RETURNED"
```

### Phase 2: Payment Methods & Loans (Week 1-2)

#### Step 2.1: Update Payment Selection UI

Simplify to use new `POSPaymentMethod` enum.

#### Step 2.2: Add "Unpaid Sales" (Loans) View

```typescript
// Get all unpaid loans for a warehouse
export async function getUnpaidLoans(warehouseId: number) {
  return db.pOSSale.findMany({
    where: {
      warehouseId,
      paymentMethod: "LOAN",
      paidAt: null,
      status: "COMPLETED",
    },
    include: {
      customer: true,
      items: true,
    },
    orderBy: { createdAt: "desc" },
  })
}

// Mark loan as paid
export async function markLoanAsPaid(
  saleId: string,
  actualPaymentMethod: POSPaymentMethod
) {
  return db.pOSSale.update({
    where: { id: saleId },
    data: {
      paymentMethod: actualPaymentMethod, // How they actually paid
      paidAt: new Date(),
    },
  })
}
```

### Phase 3: Returns (Week 2)

#### Step 3.1: Return Sale Action

```typescript
export async function returnSale(saleId: string, reason: string) {
  return db.$transaction(async (tx) => {
    // 1. Get sale with items
    const sale = await tx.pOSSale.findUnique({
      where: { id: saleId },
      include: { items: true },
    })

    if (!sale || sale.status === "RETURNED") {
      throw new Error("Sale not found or already returned")
    }

    // 2. Restore ALL items to warehouse stock
    for (const item of sale.items) {
      await tx.warehouseStock.update({
        where: { id: item.warehouseStockId },
        data: { quantity: { increment: item.quantity } },
      })

      // 3. Create stock movement for return
      await tx.stockMovement.create({
        data: {
          type: "POS_RETURN",
          productVariantAssignmentId: item.productVariantAssignmentId,
          quantity: item.quantity,
          toLocation: "WAREHOUSE",
          toWarehouseId: sale.warehouseId,
          posSaleId: sale.id,
          userId: currentUserId,
          notes: `Return: ${reason}`,
        },
      })
    }

    // 4. Deduct loyalty points if any were earned
    if (sale.loyaltyPointsEarned > 0) {
      // Create negative loyalty transaction
      // Update card balance
    }

    // 5. Update sale status
    return tx.pOSSale.update({
      where: { id: saleId },
      data: {
        status: "RETURNED",
        returnedAt: new Date(),
        returnReason: reason,
        returnedById: currentUserId,
      },
    })
  })
}
```

#### Step 3.2: Return UI

Simple dialog flow:

1. Enter sale number or scan receipt barcode
2. Display sale details (customer, items, total)
3. Enter return reason (required)
4. Confirm button
5. Show success + option to create new sale

### Phase 4: Loyalty System (Week 2-3)

#### Step 4.1: Loyalty Actions

```typescript
// Create loyalty card for customer
export async function createLoyaltyCard(customerId: number) {
  const cardNumber = `LC-${Date.now().toString(36).toUpperCase()}`

  return db.loyaltyCard.create({
    data: {
      customerId,
      cardNumber,
      isActive: true,
    },
  })
}

// Toggle card status
export async function toggleLoyaltyCard(cardId: string, isActive: boolean) {
  return db.loyaltyCard.update({
    where: { id: cardId },
    data: { isActive },
  })
}

// Get customer loyalty info
export async function getCustomerLoyalty(customerId: number) {
  return db.loyaltyCard.findUnique({
    where: { customerId },
    include: {
      transactions: {
        orderBy: { createdAt: "desc" },
        take: 10,
      },
    },
  })
}

// Redeem points during checkout
export async function redeemPoints(cardId: string, pointsToUse: number) {
  const card = await db.loyaltyCard.findUnique({ where: { id: cardId } })

  if (!card || !card.isActive || card.currentBalance < pointsToUse) {
    throw new Error("Invalid redemption")
  }

  // Calculate discount value
  const discount =
    Math.floor(pointsToUse / LOYALTY_CONFIG.pointsToDiscount) *
    LOYALTY_CONFIG.discountValue

  return { pointsToUse, discount }
}
```

#### Step 4.2: Points Configuration

```typescript
// src/constants/loyalty-config.ts
export const LOYALTY_CONFIG = {
  // Earning: 1 point per 10 MAD spent
  pointsPerAmount: 10,

  // Redemption: 100 points = 10 MAD discount
  pointsToDiscount: 100,
  discountValue: 10,

  // Minimum points to redeem
  minRedeemPoints: 100,
}

// Calculate points earned from amount
export function calculatePointsEarned(amount: number): number {
  return Math.floor(amount / LOYALTY_CONFIG.pointsPerAmount)
}

// Calculate discount from points
export function calculatePointsDiscount(points: number): number {
  const redeemableSets = Math.floor(points / LOYALTY_CONFIG.pointsToDiscount)
  return redeemableSets * LOYALTY_CONFIG.discountValue
}
```

---

## API & Actions Design

### File Structure

```text
src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_lib/
├── actions.ts              # Update for POSSale
├── queries.ts              # Existing
├── return-actions.ts       # NEW
├── loan-actions.ts         # NEW
└── loyalty-actions.ts      # NEW
```

### Core Actions Summary

```typescript
// === actions.ts ===
export async function createPOSSale(
  data: CreatePOSSaleData
): Promise<POSSaleResult>
export async function getPOSSaleByNumber(
  saleNumber: string
): Promise<POSSale | null>
export async function getWarehousePOSSales(
  params: QueryParams
): Promise<POSSaleListResult>

// === return-actions.ts ===
export async function lookupSaleForReturn(
  saleNumber: string
): Promise<SaleLookupResult>
export async function processReturn(
  saleId: string,
  reason: string
): Promise<ReturnResult>

// === loan-actions.ts ===
export async function getUnpaidLoans(warehouseId: number): Promise<POSSale[]>
export async function markLoanAsPaid(
  saleId: string,
  method: POSPaymentMethod
): Promise<POSSale>
export async function getCustomerLoanHistory(
  customerId: number
): Promise<POSSale[]>

// === loyalty-actions.ts ===
export async function createLoyaltyCard(
  customerId: number
): Promise<LoyaltyCard>
export async function getLoyaltyBalance(
  customerId: number
): Promise<LoyaltyInfo>
export async function toggleLoyaltyCardStatus(
  cardId: string,
  isActive: boolean
): Promise<LoyaltyCard>
export async function calculateLoyaltyForCheckout(
  customerId: number,
  cartTotal: number
): Promise<LoyaltyCheckoutInfo>
```

---

## UI Components

### New Components

```text
src/app/[lang]/(dashboard-layout)/dashboards/warehouse/pos/_components/
├── ... existing ...
│
├── return-sale-dialog.tsx      # Return processing
├── loan-payment-dialog.tsx     # Mark loan as paid
├── unpaid-loans-list.tsx       # List unpaid LOAN sales
│
└── loyalty/
    ├── loyalty-card-display.tsx    # Show points balance
    ├── loyalty-redeem-input.tsx    # Points redemption
    └── loyalty-card-setup.tsx      # Create card for customer
```

### Component Updates

**payment-method-selection.tsx**

- Use `POSPaymentMethod` enum
- Clear LOAN option with warning
- Remove CHEQUE, CASH_ON_DELIVERY

**customer-form.tsx**

- Show loyalty balance if card exists
- "Create Loyalty Card" button
- Warning if customer has unpaid loans

**shopping-cart.tsx**

- Add discount input
- Show loyalty points available
- "Use Points" checkbox/input

**order-ticket.tsx** → **sale-receipt.tsx**

- Show actual payment method
- Show loyalty points earned
- LOAN warning message

### New Pages

```text
src/app/[lang]/(dashboard-layout)/dashboards/warehouse/
├── pos/                    # Existing
├── pos-sales/              # NEW - Sales history
│   └── page.tsx
├── pos-returns/            # NEW - Return processing
│   └── page.tsx
└── pos-loans/              # NEW - Unpaid loans
    └── page.tsx
```

---

## Migration Checklist

### Database

- [ ] Add new models to `schema.prisma`
- [ ] Add new enums
- [ ] Update existing models with new relations
- [ ] Run `prisma migrate dev`
- [ ] Verify migration success

### Backend Actions

- [ ] Create `createPOSSale` action
- [ ] Create `returnSale` action
- [ ] Create loan management actions
- [ ] Create loyalty actions
- [ ] Update stock movement handling

### Frontend

- [ ] Update `usePOSOrder` hook → `usePOSSale`
- [ ] Update payment method selection
- [ ] Add return dialog
- [ ] Add loan payment dialog
- [ ] Add loyalty components
- [ ] Create new pages (sales, returns, loans)

### Testing

- [ ] Create sale with CASH payment
- [ ] Create sale with LOAN payment
- [ ] Return a completed sale
- [ ] Mark loan as paid
- [ ] Create loyalty card
- [ ] Earn points on purchase
- [ ] Redeem points for discount
- [ ] Deactivate/activate loyalty card

---

## Configuration

```typescript
// src/constants/pos-config.ts
export const POS_CONFIG = {
  saleNumberPrefix: "POS",

  loyalty: {
    enabled: true,
    pointsPerAmount: 10, // 1 point per 10 MAD
    pointsToDiscount: 100, // 100 points = 10 MAD
    discountValue: 10,
    minRedeemPoints: 100,
  },

  returns: {
    requireReason: true,
  },

  paymentMethods: [
    { value: "CASH", label: "Cash", icon: "Banknote" },
    { value: "CARD", label: "Card", icon: "CreditCard" },
    { value: "BANK_TRANSFER", label: "Bank Transfer", icon: "Building2" },
    { value: "MOBILE_PAYMENT", label: "Mobile Payment", icon: "Smartphone" },
    { value: "LOAN", label: "Pay Later (Loan)", icon: "Clock", warning: true },
  ],
}
```

---

_Document created: December 7, 2025_
_Simplified based on requirements clarification_
