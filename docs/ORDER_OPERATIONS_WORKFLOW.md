# Order Operations Workflow

## Overview

This document outlines the redesigned order management workflow that separates order stages into distinct pages for improved focus, operational efficiency, and reduced errors during order processing.

## Problem Statement

The current order management system presents several challenges:

1. **Mixed Order States**: Pending and confirmed orders coexist on the same page, creating visual clutter and cognitive overhead for warehouse staff.

2. **Operational Distractions**: When processing confirmed orders (making modifications, verifying details, preparing for shipping), new incoming orders continuously appear, breaking concentration and increasing error rates.

3. **Lack of Focus Mode**: There's no dedicated workspace for batch-processing orders without interruption from the normal order flow.

4. **Permission Confusion**: Sellers can potentially interact with orders that should only be modified by warehouse staff during the fulfillment phase.

## Solution Architecture

### Page Structure

We will split the order workflow into distinct pages:

```
┌─────────────────────────────────────────────────────────────────┐
│                        ORDER WORKFLOW                            │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│  ┌──────────────┐    ┌──────────────┐    ┌──────────────┐       │
│  │   PENDING    │───▶│  CONFIRMED   │───▶│  PROCESSING  │       │
│  │   ORDERS     │    │   ORDERS     │    │   (Ops Stage)│       │
│  └──────────────┘    └──────────────┘    └──────────────┘       │
│        │                    │                    │               │
│        │                    │                    │               │
│        ▼                    ▼                    ▼               │
│   • New orders         • Ready for       • Focused editing      │
│   • Review/confirm       processing       • Batch operations    │
│   • Reject if needed   • Multi-select    • No distractions     │
│                        • Send to ops     • Return to confirmed  │
│                                            when done            │
└─────────────────────────────────────────────────────────────────┘
```

### Order Status Enum

We will rename `SHIPPED` to `PROCESSING` to better reflect the operational workflow:

```prisma
enum OrderStatus {
  PENDING     // New orders awaiting review
  CONFIRMED   // Verified orders ready for processing
  PROCESSING  // Orders in the operations stage (being actively worked on)
}
```

### Page Routes

| Dashboard | Route                                     | Purpose                                   |
| --------- | ----------------------------------------- | ----------------------------------------- |
| Admin     | `/dashboards/admin/orders/pending`        | View and confirm new orders               |
| Admin     | `/dashboards/admin/orders/confirmed`      | View confirmed orders, send to processing |
| Admin     | `/dashboards/admin/orders/processing`     | Focused operations workspace              |
| Warehouse | `/dashboards/warehouse/orders/pending`    | View and confirm new orders               |
| Warehouse | `/dashboards/warehouse/orders/confirmed`  | View confirmed orders, send to processing |
| Warehouse | `/dashboards/warehouse/orders/processing` | Focused operations workspace              |
| Seller    | `/dashboards/seller/orders/pending`       | View their pending orders (read-only)     |
| Seller    | `/dashboards/seller/orders/confirmed`     | View their confirmed orders (read-only)   |
| Seller    | `/dashboards/seller/orders/processing`    | View orders in processing (read-only)     |

### User Permissions Matrix

| Action                     | Admin | Warehouse | Seller   |
| -------------------------- | ----- | --------- | -------- |
| View pending orders        | ✅    | ✅        | ✅ (own) |
| Confirm pending orders     | ✅    | ✅        | ❌       |
| View confirmed orders      | ✅    | ✅        | ✅ (own) |
| Send to processing         | ✅    | ✅        | ❌       |
| View processing orders     | ✅    | ✅        | ✅ (own) |
| Edit orders in processing  | ✅    | ✅        | ❌       |
| Return orders to confirmed | ✅    | ✅        | ❌       |
| Delete pending orders      | ✅    | ✅        | ❌       |

## Technical Implementation

### 1. Schema Changes

Update the `OrderStatus` enum in `prisma/schema.prisma`:

```prisma
enum OrderStatus {
  PENDING
  CONFIRMED
  PROCESSING  // Renamed from SHIPPED
}
```

### 2. Server Actions

#### `sendToProcessing(ids: number[])`

- Validates that all orders are in `CONFIRMED` status
- Updates status to `PROCESSING`
- Only accessible by admin/warehouse roles
- Revalidates relevant cache tags

#### `returnToConfirmed(ids: number[])`

- Validates that all orders are in `PROCESSING` status
- Updates status to `CONFIRMED`
- Only accessible by admin/warehouse roles
- Revalidates relevant cache tags

### 3. Query Functions

Each page will have its own optimized query:

```typescript
// Pending orders - excludes CONFIRMED and PROCESSING
getPendingOrders(input, filterWarehouseId?, filterSellerId?)

// Confirmed orders - only CONFIRMED status
getConfirmedOrders(input, filterWarehouseId?, filterSellerId?)

// Processing orders - only PROCESSING status
getProcessingOrders(input, filterWarehouseId?, filterSellerId?)
```

### 4. UI Components

#### Pending Orders Page

- Full action bar with confirm/delete capabilities
- Bulk confirmation feature
- Status badge shows "Pending"

#### Confirmed Orders Page

- "Send to Processing" action (multi-select)
- No delete capability (orders are confirmed)
- Clear visual indicator for orders ready to process

#### Processing Page (Operations Stage)

- **Focused UI**: Minimal distractions, no real-time updates from other order statuses
- **Full Edit Capabilities**:
  - Modify order items (quantities, products)
  - Update customer information
  - Change delivery details
  - Add/modify notes
- **Batch Operations**:
  - "Return to Confirmed" action
  - Bulk updates
  - Export functionality
- **Visual Differentiation**: Distinct color scheme to indicate "operations mode"

### 5. Navigation Structure

```typescript
// Admin Navigation
{
  title: "Orders",
  iconName: "ShoppingBasket",
  items: [
    { title: "Pending Orders", href: "/dashboards/admin/orders/pending" },
    { title: "Confirmed Orders", href: "/dashboards/admin/orders/confirmed" },
    { title: "Processing", href: "/dashboards/admin/orders/processing" },
  ],
}

// Warehouse Navigation
{
  title: "Order Management",
  iconName: "ShoppingBasket",
  items: [
    { title: "Pending Orders", href: "/dashboards/warehouse/orders/pending" },
    { title: "Confirmed Orders", href: "/dashboards/warehouse/orders/confirmed" },
    { title: "Processing", href: "/dashboards/warehouse/orders/processing" },
  ],
}

// Seller Navigation
{
  title: "My Orders",
  iconName: "ShoppingBasket",
  items: [
    { title: "Pending", href: "/dashboards/seller/orders/pending" },
    { title: "Confirmed", href: "/dashboards/seller/orders/confirmed" },
    { title: "In Processing", href: "/dashboards/seller/orders/processing" },
  ],
}
```

## UX Considerations

### 1. Action Naming

Instead of "Export to Operation Stage", we recommend:

- **Primary**: "Send to Processing" ✅
- **Alternative**: "Move to Operations"
- **Button Icon**: `ArrowRight` or `PlayCircle`

The term "Send to Processing" is:

- Clear and action-oriented
- Indicates movement/transition
- Professional and commonly understood

### 2. Visual Feedback

- Toast notification on successful status change
- Badge count in navigation showing orders in each status
- Color coding:
  - Pending: Yellow/Amber
  - Confirmed: Blue
  - Processing: Purple/Indigo (indicates active work)

### 3. Confirmation Dialogs

- "Send to Processing" should show count: "Send 5 orders to processing?"
- "Return to Confirmed" should confirm: "Return 3 orders to confirmed status?"

## Migration Strategy

### Phase 1: Schema Update

1. Rename `SHIPPED` to `PROCESSING` in schema
2. Create and run migration
3. Update any existing orders with `SHIPPED` status to `PROCESSING`

### Phase 2: Backend Updates

1. Create new server actions
2. Update validation schemas
3. Modify existing queries

### Phase 3: Frontend Updates

1. Create new page components
2. Update navigation
3. Modify existing components
4. Update permissions configuration

### Phase 4: Testing

1. Test all user roles
2. Verify permission boundaries
3. Test bulk operations
4. Validate data integrity

## File Structure

```
src/app/[lang]/(dashboard-layout)/dashboards/
├── admin/
│   └── orders/
│       ├── pending/
│       │   └── page.tsx
│       ├── confirmed/
│       │   └── page.tsx
│       ├── processing/
│       │   └── page.tsx
│       ├── _lib/
│       │   ├── actions.ts      # Server actions
│       │   ├── queries.ts      # Query functions
│       │   └── validations.ts  # Zod schemas
│       └── _components/
│           ├── pending-orders-table.tsx
│           ├── confirmed-orders-table.tsx
│           ├── processing-orders-table.tsx
│           └── orders-table-columns.tsx
├── warehouse/
│   └── orders/
│       ├── pending/
│       │   └── page.tsx
│       ├── confirmed/
│       │   └── page.tsx
│       └── processing/
│           └── page.tsx
└── seller/
    └── orders/
        ├── pending/
        │   └── page.tsx
        ├── confirmed/
        │   └── page.tsx
        └── processing/
            └── page.tsx
```

## API Changes Summary

### New Server Actions

- `sendToProcessing(input: { ids: number[] })`
- `returnToConfirmed(input: { ids: number[] })`

### Updated Queries

- `getPendingOrders()` - Filter by PENDING status
- `getConfirmedOrders()` - Filter by CONFIRMED status
- `getProcessingOrders()` - Filter by PROCESSING status
- `getOrderStatusCounts()` - Returns counts for all three statuses

### Updated Validations

- Rename `shipOrdersSchema` to `sendToProcessingSchema`
- Add `returnToConfirmedSchema`
- Update status enums throughout

## Success Metrics

After implementation, we expect:

- **Reduced processing errors**: Focused workspace reduces mistakes
- **Faster order processing**: No context switching between order states
- **Improved user satisfaction**: Clear workflow stages
- **Better audit trail**: Clear status transitions for tracking

## Future Enhancements

1. **Real-time notifications**: Alert when orders are sent to/returned from processing
2. **Processing queue priority**: Allow prioritization of orders in processing
3. **Time tracking**: Track time spent in each status for analytics
4. **Automated return**: Auto-return orders from processing after configurable timeout
5. **Batch templates**: Save common batch modifications for quick application

---

_Document Version: 1.0_  
_Created: December 2024_  
_Author: Development Team_
