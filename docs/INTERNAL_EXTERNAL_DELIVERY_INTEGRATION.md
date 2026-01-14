# Internal & External Delivery Integration

## Executive Summary

This document analyzes the current delivery system architecture and proposes the integration strategy between **Internal Delivery** (our own delivery personnel) and **External Delivery** (third-party companies like Ozone Express).

---

## Current System Analysis

### Order Workflow Overview

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                              CURRENT ORDER LIFECYCLE                                 │
├─────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                      │
│   ┌──────────┐    ┌───────────┐    ┌────────────┐    ┌─────────────────────────┐   │
│   │ PENDING  │───▶│ CONFIRMED │───▶│ PROCESSING │───▶│ Send to Delivery (btn)  │   │
│   │          │    │           │    │            │    │                         │   │
│   │ Seller   │    │ Ready     │    │ Warehouse  │    │ Currently: Ozone Only   │   │
│   │ Reviews  │    │ for Ops   │    │ Operations │    │ No routing logic!       │   │
│   └──────────┘    └───────────┘    └────────────┘    └────────────┬────────────┘   │
│                                                                    │                │
│                                                                    ▼                │
│                                                       ┌────────────────────────┐   │
│                                                       │     IN_DELIVERY        │   │
│                                                       │                        │   │
│                                                       │  DeliveryOrder created │   │
│                                                       │  Ozone API called      │   │
│                                                       │  Tracking synced       │   │
│                                                       └────────────────────────┘   │
│                                                                                      │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

### Current Processing Flow (Admin Only)

**Location:** `/dashboards/admin/orders/processing/`

**Components:**

- [processing-orders-action-bar.tsx](<../src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/processing-orders-action-bar.tsx>) - Main action bar
- [delivery-actions.ts](<../src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery-companies/_lib/delivery-actions.ts>) - `sendOrdersToDelivery()` function

**Current Actions Available:**

1. **Send to Delivery** - Calls Ozone API, creates DeliveryOrder, changes status to IN_DELIVERY
2. **Return to Confirmed** - Moves order back to CONFIRMED status
3. **Export** - Export selected orders to CSV
4. **Force Status** (Emergency) - Manually set to IN_DELIVERY without API call

### Current External Delivery System

**Schema Models:**

```prisma
model DeliveryOrder {
  id                    String @id
  orderId               Int    @unique
  companyId             Int    // Ozone Express
  warehouseId           Int
  trackingNumber        String
  currentInternalStatus InternalDeliveryStatus
  // ... COD, recipient info, etc.
}

model DeliveryCompany {
  id              Int     @id
  name            String  // "Ozone Express"
  code            String  // "OZN"
  apiKeyEncrypted String? // API credentials
}
```

**Key Function:** `sendOrdersToDelivery()` in delivery-actions.ts

- Validates order is in PROCESSING status
- Checks warehouse has delivery company assigned
- Creates parcel in Ozone Express via API
- Creates DeliveryOrder record
- Updates Order status to IN_DELIVERY

### Current Internal Delivery System (Just Implemented)

**Location:** `/delivery/` (Delivery Personnel PWA)

**Schema Models:**

```prisma
model DeliveryPersonnel {
  id          String    @id
  userId      String    @unique
  warehouseId Int       // Works from this warehouse
  isOnDuty    Boolean
  isAvailable Boolean
  // ...
}

model InternalDelivery {
  id                  String @id
  deliveryNumber      String @unique // INT-{warehouseId}-{date}-{seq}
  orderId             Int    @unique
  deliveryPersonnelId String?
  warehouseId         Int
  status              InternalDeliveryStatus
  // ... timestamps, proof of delivery, etc.
}

model DeliveryRequest {
  id                  String @id
  deliveryPersonnelId String
  internalDeliveryId  String
  status              DeliveryRequestStatus // PENDING, APPROVED, REJECTED
}
```

**Current Flow (Personnel Side):**

1. Personnel sees available orders (CONFIRMED/PROCESSING + same warehouse + local delivery)
2. Personnel requests to deliver an order
3. InternalDelivery record created with NEW_PARCEL status
4. Request waits for admin approval
5. ❌ **No admin approval UI yet!**

---

## Gap Analysis

### Missing Pieces

| Component                             | Status     | Notes                                   |
| ------------------------------------- | ---------- | --------------------------------------- |
| Processing List routing               | ❌ Missing | No decision: internal vs external       |
| Internal delivery approval UI (Admin) | ❌ Missing | Requests exist but no approval screen   |
| Warehouse user access                 | ❌ Missing | Only admin has processing list          |
| Delivery type detection               | ⚠️ Partial | DeliveryFee has `warehouseId` for local |
| Internal delivery tracking (Admin)    | ❌ Missing | No visibility into internal deliveries  |
| Unified delivery list                 | ❌ Missing | Separate systems, no unified view       |

### Key Questions Resolved

**Q: How do we know if an order is local (internal) vs inter-city (external)?**

A: Through the `DeliveryFee` relationship:

```prisma
model DeliveryFee {
  warehouseId  Int?         // If set → LOCAL delivery from this warehouse
  deliveryType DeliveryType // INTER_CITY or LOCAL_SAME_CITY
}
```

If `deliveryFee.warehouseId` matches the `fulfillmentWarehouse.id`, the order is eligible for **internal delivery**.

---

## Proposed Integration Architecture

### New Order Flow with Routing Decision

```
┌─────────────────────────────────────────────────────────────────────────────────────┐
│                           INTEGRATED ORDER LIFECYCLE                                 │
├─────────────────────────────────────────────────────────────────────────────────────┤
│                                                                                      │
│   ┌──────────┐    ┌───────────┐    ┌────────────┐                                   │
│   │ PENDING  │───▶│ CONFIRMED │───▶│ PROCESSING │                                   │
│   │          │    │           │    │            │                                   │
│   └──────────┘    └───────────┘    └─────┬──────┘                                   │
│                                          │                                          │
│                                          ▼                                          │
│                                ┌─────────────────────┐                              │
│                                │  DELIVERY ROUTING   │                              │
│                                │     DECISION        │                              │
│                                └──────────┬──────────┘                              │
│                                           │                                          │
│                    ┌──────────────────────┼──────────────────────┐                  │
│                    │                      │                      │                  │
│                    ▼                      ▼                      ▼                  │
│          ┌────────────────┐    ┌────────────────┐    ┌────────────────┐            │
│          │ LOCAL DELIVERY │    │ EXTERNAL       │    │ MANUAL CHOICE  │            │
│          │ (Auto-detect)  │    │ (Inter-city)   │    │ (Override)     │            │
│          │                │    │                │    │                │            │
│          │ Criteria:      │    │ Criteria:      │    │ Admin can:     │            │
│          │ • Same city    │    │ • Different    │    │ • Force local  │            │
│          │ • warehouseId  │    │   city         │    │ • Force ext.   │            │
│          │   matches      │    │ • warehouseId  │    │                │            │
│          │ • Personnel    │    │   is null      │    │                │            │
│          │   available    │    │                │    │                │            │
│          └───────┬────────┘    └───────┬────────┘    └───────┬────────┘            │
│                  │                     │                     │                      │
│                  ▼                     ▼                     ▼                      │
│        ┌─────────────────┐   ┌─────────────────┐   ┌─────────────────┐             │
│        │ InternalDelivery│   │ DeliveryOrder   │   │ Based on choice │             │
│        │ Record Created  │   │ + Ozone API     │   │                 │             │
│        │                 │   │                 │   │                 │             │
│        │ Order.status =  │   │ Order.status =  │   │                 │             │
│        │ "IN_DELIVERY"   │   │ "IN_DELIVERY"   │   │                 │             │
│        └───────┬─────────┘   └───────┬─────────┘   └─────────────────┘             │
│                │                     │                                              │
│                │     ┌───────────────┴───────────────┐                             │
│                │     │                               │                             │
│                ▼     ▼                               ▼                             │
│        ┌─────────────────────────────────────────────────────┐                     │
│        │              UNIFIED DELIVERY LIST                   │                     │
│        │                                                      │                     │
│        │  • Shows BOTH internal and external deliveries      │                     │
│        │  • Same InternalDeliveryStatus enum                 │                     │
│        │  • Unified filtering/searching                      │                     │
│        │  • Column to indicate delivery type                 │                     │
│        └──────────────────────────────────────────────────────┘                     │
│                                                                                      │
└─────────────────────────────────────────────────────────────────────────────────────┘
```

### Delivery Type Detection Logic

```typescript
function getDeliveryType(order: Order): "INTERNAL" | "EXTERNAL" {
  const deliveryFee = order.deliveryFee
  const fulfillmentWarehouseId = order.fulfillmentWarehouseId

  // Check if delivery fee is linked to the same warehouse
  // This indicates LOCAL_SAME_CITY delivery
  if (deliveryFee.warehouseId === fulfillmentWarehouseId) {
    return "INTERNAL"
  }

  // Otherwise, it's inter-city delivery handled by external company
  return "EXTERNAL"
}
```

---

## Implementation Plan

### Phase 1: Admin Delivery Request Approval UI (Priority: HIGH)

**Goal:** Allow admin/warehouse to approve or reject delivery personnel requests

**Tasks:**

1. Create pending requests page: `/dashboards/admin/delivery/requests/`
2. Show list of pending DeliveryRequest records
3. Allow approve/reject with notes
4. When approved: assign personnel to InternalDelivery
5. Add notification badge to admin nav

**Files to Create:**

```
src/app/[lang]/(dashboard-layout)/dashboards/admin/delivery/
├── requests/
│   ├── page.tsx                    # Pending requests page
│   └── _components/
│       ├── requests-table.tsx      # DataTable for requests
│       ├── request-actions.tsx     # Approve/Reject buttons
│       └── request-detail-dialog.tsx
```

**Server Actions Needed:** (Already exist in delivery/\_lib/actions.ts)

- `getPendingDeliveryRequests()` ✅
- `approveDeliveryRequest()` ✅
- `rejectDeliveryRequest()` ✅

### Phase 2: Processing List Routing Integration (Priority: HIGH)

**Goal:** Replace single "Send to Delivery" with smart routing

**Tasks:**

1. Detect delivery type for each selected order
2. Split orders into LOCAL vs INTER_CITY groups
3. Show routing decision dialog:
   - X orders → Internal Delivery
   - Y orders → External (Ozone)
   - Allow override per order
4. Process each group appropriately

**New UI Flow:**

```
┌────────────────────────────────────────────────────────────────┐
│            Send to Delivery - Routing Decision                  │
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│  5 orders selected                                              │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ 🏠 LOCAL DELIVERY (3 orders)                            │   │
│  │                                                          │   │
│  │  • #12345 - Fes → Fes (Warehouse: Fes Central)          │   │
│  │  • #12346 - Fes → Fes (Warehouse: Fes Central)          │   │
│  │  • #12348 - Marrakech → Marrakech (Warehouse: MRK)      │   │
│  │                                                          │   │
│  │  Will be available for internal delivery personnel       │   │
│  │  ☑️ Create InternalDelivery records                      │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  ┌─────────────────────────────────────────────────────────┐   │
│  │ 🚚 EXTERNAL DELIVERY - Ozone Express (2 orders)         │   │
│  │                                                          │   │
│  │  • #12347 - Fes → Casablanca                            │   │
│  │  • #12349 - Marrakech → Rabat                           │   │
│  │                                                          │   │
│  │  Will be sent to Ozone Express API                       │   │
│  │  ☑️ Create parcels in delivery company system            │   │
│  └─────────────────────────────────────────────────────────┘   │
│                                                                 │
│  [Cancel]                              [Confirm & Process All]  │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

**Files to Modify:**

```
src/app/[lang]/(dashboard-layout)/dashboards/admin/orders/processing/_components/
├── processing-orders-action-bar.tsx    # Add routing logic
├── delivery-routing-dialog.tsx         # NEW: Routing decision UI
```

**New Server Actions:**

```typescript
// Create internal delivery records for local orders
export async function sendToInternalDelivery(input: {
  orderIds: number[]
  userId?: string
}): Promise<ActionResponse<{ created: number; errors: string[] }>>
```

### Phase 3: Unified Delivery List (Priority: MEDIUM)

**Goal:** Single view showing both internal and external deliveries

**Current:** Only shows `DeliveryOrder` (external)

**New Structure:**

```
┌────────────────────────────────────────────────────────────────┐
│                     DELIVERY LIST                               │
├────────────────────────────────────────────────────────────────┤
│                                                                 │
│  [All] [New Parcels] [In Progress] [Delivered] [Returns]       │
│                                                                 │
│  ┌─────────┬──────────┬──────────┬────────────┬───────────┐   │
│  │ Order # │ Customer │ City     │ Type       │ Status    │   │
│  ├─────────┼──────────┼──────────┼────────────┼───────────┤   │
│  │ 12345   │ Ahmed    │ Fes      │ 🏠 Internal│ NEW_PARCEL│   │
│  │ 12346   │ Sara     │ Casa     │ 🚚 Ozone   │ PICKED_UP │   │
│  │ 12347   │ Youssef  │ Fes      │ 🏠 Internal│ IN_PROGRESS│  │
│  │ 12348   │ Fatima   │ Rabat    │ 🚚 Ozone   │ DELIVERED │   │
│  └─────────┴──────────┴──────────┴────────────┴───────────┘   │
│                                                                 │
└────────────────────────────────────────────────────────────────┘
```

**Implementation Options:**

**Option A: Unified Query (Recommended)**

```typescript
// Combine both sources in a single query
async function getUnifiedDeliveryList() {
  const [external, internal] = await Promise.all([
    db.deliveryOrder.findMany({ ... }),
    db.internalDelivery.findMany({ ... })
  ])

  // Normalize to common format
  const unified = [
    ...external.map(d => ({ type: 'EXTERNAL', ...normalizeExternal(d) })),
    ...internal.map(d => ({ type: 'INTERNAL', ...normalizeInternal(d) }))
  ]

  return unified.sort((a, b) => b.createdAt - a.createdAt)
}
```

**Option B: Tabbed View**

- Tab 1: External Deliveries (current)
- Tab 2: Internal Deliveries (new)

### Phase 4: Warehouse User Access (Priority: MEDIUM)

**Goal:** Allow warehouse users to access processing and delivery lists

**Tasks:**

1. Add RBAC permissions for warehouse role:
   - `delivery:view-processing`
   - `delivery:send-to-delivery`
   - `delivery:approve-requests`
2. Create warehouse-specific routes or reuse admin routes with auth checks
3. Scope data to warehouse user's assigned warehouse

**Permissions Structure:**

```typescript
const WAREHOUSE_DELIVERY_PERMISSIONS = [
  "orders:view-processing", // See processing orders
  "orders:send-to-delivery", // Trigger delivery routing
  "delivery:view-list", // See delivery list
  "delivery:approve-requests", // Approve internal delivery requests
  "delivery:update-status", // Update delivery status manually
]
```

### Phase 5: Real-time Notifications (Priority: LOW)

**Goal:** Notify relevant parties of status changes

**Notification Events:**

- Admin/Warehouse: New delivery request received
- Personnel: Request approved/rejected
- Admin: Delivery completed or failed
- Seller: Order delivered

---

## Database Changes Required

### No Schema Changes Needed! ✅

The current schema already supports the integration:

1. **`DeliveryFee.warehouseId`** - Identifies local deliveries
2. **`DeliveryFee.deliveryType`** - Explicit LOCAL_SAME_CITY vs INTER_CITY
3. **`InternalDelivery`** - Full internal delivery tracking
4. **`DeliveryRequest`** - Request/approval workflow
5. **`DeliveryOrder`** - External delivery tracking
6. **Same `InternalDeliveryStatus` enum** - Unified statuses across both systems

---

## UI Component Inventory

### Existing Components to Reuse

| Component             | Location                    | Purpose                      |
| --------------------- | --------------------------- | ---------------------------- |
| `DeliveryStatusBadge` | admin/delivery/\_components | Show status with color       |
| `DataTable` + filters | components/data-table       | Paginated table with filters |
| `AlertDialog`         | components/ui               | Confirmation dialogs         |

### New Components Needed

| Component                | Purpose                           |
| ------------------------ | --------------------------------- |
| `DeliveryRoutingDialog`  | Routing decision modal            |
| `DeliveryRequestsTable`  | Admin table for pending requests  |
| `RequestApprovalActions` | Approve/Reject buttons with notes |
| `DeliveryTypeBadge`      | Show INTERNAL vs EXTERNAL         |
| `UnifiedDeliveryTable`   | Combined internal + external view |

---

## API Integration Points

### Internal Delivery Flow

```
1. Admin clicks "Send to Delivery" for LOCAL orders
2. System creates InternalDelivery records (status: NEW_PARCEL)
3. Order status changes to IN_DELIVERY
4. Personnel sees order in "Available Orders"
5. Personnel requests delivery
6. Admin approves request
7. Personnel is assigned to InternalDelivery
8. Personnel updates status through PWA
9. On completion, Order status → COMPLETED or RETURNED
```

### External Delivery Flow (Existing)

```
1. Admin clicks "Send to Delivery" for INTER_CITY orders
2. System calls Ozone API to create parcel
3. DeliveryOrder record created with tracking number
4. Order status changes to IN_DELIVERY
5. Webhook/polling updates status from Ozone
6. On completion, Order status → COMPLETED or RETURNED
```

---

## Success Metrics

1. **Routing Accuracy**: 100% of orders correctly routed based on delivery fee
2. **Request Approval Time**: < 15 minutes from request to approval
3. **Internal Delivery Rate**: Track % of orders handled internally
4. **Cost Savings**: Compare internal vs external delivery costs
5. **Delivery Success Rate**: Track by delivery type

---

## Risk Assessment

| Risk                    | Likelihood | Impact | Mitigation                                           |
| ----------------------- | ---------- | ------ | ---------------------------------------------------- |
| Personnel not available | Medium     | Medium | Show availability status, allow fallback to external |
| Routing logic errors    | Low        | High   | Add manual override option                           |
| Admin approval delays   | Medium     | Low    | Add notifications, auto-expire requests              |
| Status sync issues      | Low        | Medium | Unified status enum already in place                 |

---

## Implementation Timeline

| Phase                        | Estimated Time | Priority |
| ---------------------------- | -------------- | -------- |
| Phase 1: Admin Approval UI   | 2-3 days       | HIGH     |
| Phase 2: Routing Integration | 3-4 days       | HIGH     |
| Phase 3: Unified List        | 2-3 days       | MEDIUM   |
| Phase 4: Warehouse Access    | 2 days         | MEDIUM   |
| Phase 5: Notifications       | 1-2 days       | LOW      |

**Total Estimated Time: 10-14 days**

---

## Next Steps

1. ✅ Review this document with stakeholders
2. 🔲 Start Phase 1: Admin Approval UI
3. 🔲 Create delivery requests page
4. 🔲 Test approval/rejection flow
5. 🔲 Move to Phase 2: Routing Integration

---

## Appendix: File Structure After Implementation

```
src/app/[lang]/(dashboard-layout)/dashboards/admin/
├── orders/
│   └── processing/
│       └── _components/
│           ├── processing-orders-action-bar.tsx  # MODIFIED
│           └── delivery-routing-dialog.tsx       # NEW
├── delivery/
│   ├── page.tsx                    # MODIFIED: Unified view
│   ├── requests/                   # NEW
│   │   ├── page.tsx
│   │   └── _components/
│   │       ├── requests-table.tsx
│   │       └── request-actions.tsx
│   └── _lib/
│       ├── queries.ts              # MODIFIED: Add unified query
│       └── actions.ts              # NEW: Internal delivery actions

src/app/[lang]/(delivery-layout)/delivery/
├── _lib/
│   └── actions.ts                  # EXISTS: Personnel actions
└── orders/
    └── _components/
        └── orders-tabs-client.tsx  # EXISTS: Available orders + My Requests
```

---

## Document History

| Version | Date       | Author | Changes                               |
| ------- | ---------- | ------ | ------------------------------------- |
| 1.0     | 2026-01-14 | System | Initial analysis and integration plan |
