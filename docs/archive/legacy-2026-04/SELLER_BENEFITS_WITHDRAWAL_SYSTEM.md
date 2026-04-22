# Seller Benefits & Withdrawal System

## Overview

This document explains how sellers earn their benefits (profits) from orders and proposes an efficient, scalable withdrawal system designed to handle millions of orders.

---

## Part 1: How Sellers Earn Benefits (Current System)

### 1.1 Order Creation Flow

When a seller creates an order, the following happens:

#### **1.1.1 Component Structure**

```
src/app/[lang]/(dashboard-layout)/dashboards/seller/orders/new/
├── page.tsx                           # Page wrapper
└── _components/
    └── seller-order-creation.tsx      # Main order creation component
```

#### **1.1.2 Order Creation Steps**

1. **Warehouse Selection**: Seller selects a warehouse from available warehouses
2. **Customer Information**: Seller enters customer details (name, phone, address, city)
3. **Delivery Fee Calculation**: System calculates delivery fee based on warehouse location vs. destination city
4. **Product Selection**: Seller browses products from the selected warehouse and adds to cart
5. **Price Customization**: Seller can set custom prices for products (above the `sellingPrice`)
6. **Order Submission**: Order is created with `NOT_CONFIRMED` or `CONFIRMED` status

### 1.2 Pricing Structure (Product Model)

```prisma
model Product {
  buyPrice          Float   // Price admin pays to provider
  sellingPrice      Float   // Base price for sellers (cost price for seller)
  posPrice          Float   // Point of Sale price for walk-in customers
  wareHousePrice    Float   // Special warehouse price
}
```

**Key Price Relationships:**

- `buyPrice` < `sellingPrice` < `posPrice` (typically)
- Seller's **cost price** = `sellingPrice` (what platform charges seller)
- Seller's **selling price** = `customPrice` (what seller charges customer)

### 1.3 Seller Profit Calculation Formula

```typescript
// From seller-order-creation.tsx (lines 144-151)

// Cost price = Sum of (product.sellingPrice × quantity) for all items
const totalCostPrice = cartItems.reduce(
  (sum, item) => sum + item.sellingPrice * item.quantity,
  0
)

// Selling price = Sum of (customPrice × quantity) for all items
const totalSellingPrice = cartItems.reduce(
  (sum, item) => sum + item.customPrice * item.quantity,
  0
)

// Seller Profit = Selling Price - Cost Price - Delivery Fee
const sellerProfit = totalSellingPrice - totalCostPrice - deliveryFee
```

**Important**: The seller **pays** the delivery fee from their margin, NOT the customer. The customer pays `totalSellingPrice + deliveryFee` on COD, but seller keeps `totalSellingPrice - totalCostPrice - deliveryFee`.

### 1.4 Order Data Storage

When an order is created, the following data is stored:

```prisma
model Order {
  id                     Int
  orderNumber            String        @unique
  sellerId               String        // The seller who created this order
  totalPrice             Float         // Total price of products only (seller's selling price)
  deliveryFeeAmount      Float         // Actual delivery fee (for stats/benefits calculation)
  deliveryFeeId          Int           // Reference to delivery fee record
  status                 OrderStatus   // NOT_CONFIRMED → CONFIRMED → PROCESSING → IN_DELIVERY → COMPLETED
  fulfillmentWarehouseId Int           // Which warehouse fulfilled this order
  // ...
}

model OrderItem {
  orderId                    Int
  productVariantAssignmentId Int
  quantity                   Int
  price                      Float    // Price per unit (seller's custom price)
  totalPrice                 Float    // quantity × price
}
```

### 1.5 Benefit Eligibility Rules

A seller can only withdraw benefits from orders that are:

1. **COMPLETED** (status = `COMPLETED`) - Successfully delivered to customer
2. **Not already withdrawn** - Needs tracking to prevent double withdrawal

**Orders NOT eligible for withdrawal:**

- `NOT_CONFIRMED`, `CONFIRMED`, `PROCESSING`, `IN_DELIVERY` - Still in progress
- `RETURNED`, `CANCELLED` - Failed/cancelled orders

### 1.6 Order Status Lifecycle

```
NOT_CONFIRMED → CONFIRMED → PROCESSING → IN_DELIVERY → COMPLETED
                                    ↓                      ↓
                                CANCELLED              RETURNED
```

For external delivery (delivery companies):

- `IN_DELIVERY` → Linked to `DeliveryOrder` with `InternalDeliveryStatus`
- `COMPLETED` ← When `DeliveryOrder.currentInternalStatus = DELIVERED`

---

## Part 2: Delivery Fee Impact on Seller Benefits

### 2.1 Delivery Fee Calculation

```typescript
// From delivery-utils.ts

// Local delivery: warehouse.city === destination.city → use localFee
// Inter-city delivery: warehouse.city !== destination.city → use fee
```

### 2.2 Fee Types

| Delivery Type | Fee Used                     | Scenario                |
| ------------- | ---------------------------- | ----------------------- |
| LOCAL         | `localFee` (if set) or `fee` | Same city delivery      |
| INTER_CITY    | `fee`                        | Different city delivery |

### 2.3 How Delivery Fee Affects Seller Profit

```
Customer Pays (COD): totalSellingPrice + deliveryFee
Platform Receives:   totalCostPrice + deliveryFee (goes to delivery company)
Seller Keeps:        totalSellingPrice - totalCostPrice - deliveryFee
```

**Example:**

- Product cost (sellingPrice): 100 DH
- Seller price (customPrice): 150 DH
- Delivery fee: 30 DH
- Customer pays: 180 DH (150 + 30)
- Seller profit: 150 - 100 - 30 = **20 DH**

---

## Part 3: Proposed Withdrawal System

### 3.1 System Requirements

1. **Scalability**: Support millions of orders efficiently
2. **No expensive joins**: Avoid calculating profits on-the-fly for large datasets
3. **Transparency**: Admin can see which orders are included in a withdrawal
4. **Partial withdrawals**: Admin can select specific orders to include
5. **Audit trail**: Track all withdrawals with linked orders

### 3.2 Proposed Schema Design

```prisma
// ==================== SELLER WITHDRAWAL SYSTEM ====================

// Denormalized order benefit record - computed when order reaches COMPLETED
// This avoids expensive joins during withdrawal queries
model OrderBenefit {
  id        String   @id @default(cuid())
  orderId   Int      @unique    // One benefit record per order
  sellerId  String              // Denormalized for fast seller queries

  // Pre-computed amounts (calculated when order completes)
  totalRevenue      Float       // order.totalPrice (seller's selling price)
  totalCostPrice    Float       // Sum of (orderItem.price × quantity) based on product.sellingPrice
  deliveryFee       Float       // order.deliveryFeeAmount
  benefitAmount     Float       // totalRevenue - totalCostPrice - deliveryFee (seller's profit)

  // Withdrawal tracking
  withdrawalStatus  BenefitWithdrawalStatus @default(PENDING)
  withdrawalId      String?     // Link to withdrawal request when included
  withdrawnAt       DateTime?   // When this benefit was withdrawn

  // Audit fields
  completedAt       DateTime    // When order reached COMPLETED status
  createdAt         DateTime    @default(now())
  updatedAt         DateTime    @updatedAt

  // Relations
  order      Order            @relation(fields: [orderId], references: [id])
  seller     User             @relation("SellerBenefits", fields: [sellerId], references: [id])
  withdrawal SellerWithdrawal? @relation(fields: [withdrawalId], references: [id])

  @@index([sellerId, withdrawalStatus])          // Fast query for pending benefits
  @@index([sellerId, completedAt])               // Range queries by date
  @@index([withdrawalId])                        // Group by withdrawal
  @@index([withdrawalStatus, completedAt])       // Admin dashboard queries
}

enum BenefitWithdrawalStatus {
  PENDING      // Benefit available for withdrawal
  REQUESTED    // Included in a withdrawal request, awaiting admin approval
  APPROVED     // Admin approved, awaiting payout
  WITHDRAWN    // Money paid to seller
  CANCELLED    // Withdrawal cancelled, benefit returned to pending
}

// Seller's withdrawal request
model SellerWithdrawal {
  id              String   @id @default(cuid())
  withdrawalNumber String  @unique    // Auto-generated: WD-{sellerId prefix}-{timestamp}
  sellerId        String              // Seller requesting withdrawal

  // Request details
  requestedAmount Float               // Total amount requested
  actualAmount    Float?              // Amount actually approved (may differ)
  orderCount      Int                 // Number of orders in this withdrawal

  // Status tracking
  status          WithdrawalStatus    @default(PENDING)

  // Timestamps
  requestedAt     DateTime @default(now())
  reviewedAt      DateTime?
  approvedAt      DateTime?
  paidAt          DateTime?
  cancelledAt     DateTime?

  // Admin tracking
  reviewedById    String?            // Admin who reviewed
  approvedById    String?            // Admin who approved
  paidById        String?            // Admin who marked as paid

  // Notes
  sellerNotes     String?            // Notes from seller
  adminNotes      String?            // Notes from admin
  rejectionReason String?            // Reason if rejected

  // Payment details (when paid)
  paymentMethod   String?            // Bank transfer, cash, etc.
  paymentRef      String?            // Transaction reference

  createdAt       DateTime @default(now())
  updatedAt       DateTime @updatedAt

  // Relations
  seller          User              @relation("SellerWithdrawals", fields: [sellerId], references: [id])
  reviewer        User?             @relation("WithdrawalReviewer", fields: [reviewedById], references: [id])
  approver        User?             @relation("WithdrawalApprover", fields: [approvedById], references: [id])
  payer           User?             @relation("WithdrawalPayer", fields: [paidById], references: [id])
  benefits        OrderBenefit[]    // Orders included in this withdrawal

  @@index([sellerId, status])
  @@index([status, requestedAt])
  @@index([requestedAt])
}

enum WithdrawalStatus {
  PENDING      // Seller submitted, awaiting admin review
  REVIEWING    // Admin is reviewing the orders
  APPROVED     // Admin approved the withdrawal
  PAID         // Money has been paid to seller
  REJECTED     // Admin rejected the withdrawal
  CANCELLED    // Seller cancelled the request
}
```

### 3.3 Pre-Computation Strategy (Critical for Scalability)

**When an order reaches COMPLETED status, immediately compute and store the benefit:**

```typescript
// In delivery-webhook/service.ts or order status update action

async function onOrderCompleted(orderId: number) {
  const order = await db.order.findUnique({
    where: { id: orderId },
    include: {
      orderItems: {
        include: {
          productVariantAssignment: {
            include: { product: true },
          },
        },
      },
    },
  })

  // Calculate benefit
  const totalRevenue = order.totalPrice

  // Cost price based on current product.sellingPrice at time of order creation
  // IMPORTANT: Use orderItem.price stored at creation time, not current product price
  const totalCostPrice = order.orderItems.reduce((sum, item) => {
    // item.price is the seller's customPrice stored at order creation
    // We need to recalculate from product.sellingPrice stored relationship
    // But actually, we should store cost price in OrderItem for accuracy
    return (
      sum + item.productVariantAssignment.product.sellingPrice * item.quantity
    )
  }, 0)

  const deliveryFee = order.deliveryFeeAmount
  const benefitAmount = totalRevenue - totalCostPrice - deliveryFee

  // Create benefit record
  await db.orderBenefit.create({
    data: {
      orderId: order.id,
      sellerId: order.sellerId,
      totalRevenue,
      totalCostPrice,
      deliveryFee,
      benefitAmount,
      completedAt: new Date(),
    },
  })
}
```

### 3.4 Query Patterns (Optimized)

#### Get Pending Benefits for Seller (Dashboard)

```typescript
// No joins needed - denormalized data
const pendingBenefits = await db.orderBenefit.aggregate({
  where: {
    sellerId: sellerId,
    withdrawalStatus: "PENDING",
  },
  _sum: { benefitAmount: true },
  _count: true,
})
```

#### Get Orders for Withdrawal Review (Admin)

```typescript
// Simple indexed query - no product/item joins
const benefits = await db.orderBenefit.findMany({
  where: {
    sellerId: sellerId,
    withdrawalStatus: "PENDING",
  },
  include: {
    order: {
      select: {
        orderNumber: true,
        createdAt: true,
        customer: { select: { name: true, phone: true } },
      },
    },
  },
  orderBy: { completedAt: "desc" },
})
```

### 3.5 Workflow

#### Seller Workflow:

1. **View Dashboard**: See total pending benefits (pre-computed, instant query)
2. **Request Withdrawal**: Submit withdrawal request for all or part of pending benefits
3. **Track Status**: Monitor withdrawal through PENDING → APPROVED → PAID

#### Admin Workflow:

1. **View Requests**: See all pending withdrawal requests
2. **Review Orders**: View list of orders in a withdrawal request
   - Toggle select/deselect individual orders
   - "Select All" / "Deselect All" buttons
3. **Approve/Reject**: Process the withdrawal
4. **Mark as Paid**: After bank transfer, mark as paid with reference

### 3.6 UI Components

```
src/app/[lang]/(dashboard-layout)/dashboards/
├── seller/
│   └── withdrawals/
│       ├── page.tsx                    # Withdrawal dashboard
│       ├── new/
│       │   └── page.tsx                # Create withdrawal request
│       └── [id]/
│           └── page.tsx                # Withdrawal details
│
└── admin/
    └── withdrawals/
        ├── page.tsx                    # All withdrawal requests
        └── [id]/
            ├── page.tsx                # Review withdrawal
            └── _components/
                ├── order-selection-table.tsx   # Select orders for withdrawal
                └── withdrawal-actions.tsx      # Approve/Reject buttons
```

---

## Part 4: Implementation Plan

### Phase 1: Schema & Migration

1. Add `OrderBenefit` and `SellerWithdrawal` models
2. Add relations to `User` and `Order` models
3. Run migration

### Phase 2: Benefit Computation Hook

1. Add hook in order status update logic
2. When `status = COMPLETED`, create `OrderBenefit` record
3. Backfill existing COMPLETED orders (one-time migration script)

### Phase 3: Seller Dashboard

1. Benefits summary widget (total pending, total withdrawn)
2. Withdrawal request form
3. Withdrawal history list

### Phase 4: Admin Dashboard

1. Withdrawal requests list (with filters by status, date, seller)
2. Order selection interface for review
3. Approval/rejection workflow
4. Payment tracking

### Phase 5: Backfill Script

```typescript
// scripts/backfill-order-benefits.ts
// Run once to create OrderBenefit records for existing COMPLETED orders
```

---

## Part 5: Cost Tracking Improvement (Optional Enhancement)

Currently, the cost price is calculated from `product.sellingPrice`, but this can change over time. For accurate historical tracking:

### 5.1 Add Cost Price to OrderItem

```prisma
model OrderItem {
  // ... existing fields
  costPrice     Float    // Product sellingPrice at time of order creation
  // price is already stored (seller's custom price)
}
```

### 5.2 Update Order Creation Action

```typescript
// In createOrder action
await tx.orderItem.create({
  data: {
    // ... existing fields
    costPrice: product.sellingPrice, // Store cost price at creation time
  },
})
```

This ensures accurate benefit calculation even if product prices change after order creation.

---

## Summary

| Component           | Description                         | Performance Impact                 |
| ------------------- | ----------------------------------- | ---------------------------------- |
| `OrderBenefit`      | Pre-computed benefit per order      | O(1) lookup, no joins              |
| `SellerWithdrawal`  | Withdrawal request with order links | Simple foreign key queries         |
| Benefit Computation | Triggered on order completion       | One-time calculation per order     |
| Dashboard Queries   | Aggregate on indexed `sellerId`     | Fast even with millions of records |

**Key Design Decisions:**

1. **Denormalization**: Store computed benefits to avoid runtime calculation
2. **Indexed queries**: All common queries use indexed columns
3. **No expensive joins**: Benefit data is self-contained
4. **Audit trail**: Full history of withdrawals with linked orders
5. **Scalability**: Designed for millions of orders with constant-time queries
