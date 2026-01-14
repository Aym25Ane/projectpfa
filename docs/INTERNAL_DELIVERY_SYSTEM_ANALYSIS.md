# Internal Delivery Personnel System - Schema Analysis & Implementation Plan

## Executive Summary

This document analyzes the current database schema and architecture to implement an **Internal Delivery Personnel System**. Delivery personnel will handle same-city deliveries from warehouses, offering reduced delivery fees compared to external providers (Ozone Express, etc.).

---

## 1. Current Schema Analysis

### 1.1 Relevant Existing Models

#### Order Flow Models

```
Order → DeliveryOrder → DeliveryCompany (External)
      ↘ Customer
      ↘ DeliveryFee (has localFee for same-city discounts)
      ↘ Warehouse (fulfillmentWarehouseId)
```

#### Key Observations:

| Model             | Purpose                                  | Relevance                                    |
| ----------------- | ---------------------------------------- | -------------------------------------------- |
| `Order`           | Main order entity                        | ✅ Source of deliveries                      |
| `DeliveryOrder`   | Links order to external delivery company | ⚠️ Designed for external companies only      |
| `DeliveryCompany` | External providers (Ozone, etc.)         | ❌ Not suitable for internal personnel       |
| `DeliveryFee`     | City-based pricing with `localFee`       | ✅ Already supports local/inter-city pricing |
| `Warehouse`       | Has `city` field                         | ✅ Can determine same-city eligibility       |
| `Customer`        | Customer info                            | ✅ Delivery destination                      |
| `User`            | Auth and roles                           | ✅ Base for delivery personnel accounts      |

### 1.2 Delivery Fee Structure (Already Exists)

```prisma
model DeliveryFee {
  city      String
  fee       Float   // Inter-city delivery fee
  localFee  Float?  // Local delivery fee (same city as warehouse)
  // ...
}
```

**✅ Good News:** The `localFee` field already supports reduced pricing for same-city deliveries!

### 1.3 Current Delivery Tracking

The existing `DeliveryOrder` model is tightly coupled to external delivery companies:

```prisma
model DeliveryOrder {
  companyId   Int              // Required external company
  externalOrderId String?      // External tracking
  trackingNumber  String?      // External tracking number
  // ...
}
```

**⚠️ Problem:** This model assumes external delivery company integration and doesn't support internal personnel.

---

## 2. Problems Identified

### Problem 1: No Internal Delivery Personnel Entity

**Current State:** No model exists for internal delivery personnel.

**Impact:** Cannot assign deliveries to employees, track their performance, or manage their routes.

### Problem 2: DeliveryOrder Assumes External Provider

**Current State:** `DeliveryOrder.companyId` is required and references `DeliveryCompany`.

**Impact:** Cannot create a delivery record without an external company - doesn't work for internal deliveries.

### Problem 3: No Delivery Request/Assignment Workflow

**Current State:** Orders go directly to external delivery via API.

**Impact:** Need a workflow where:

1. Personnel sees available orders in their city
2. Personnel requests to deliver specific orders
3. Admin/system approves and assigns

### Problem 4: No Fallback to External Delivery for Same-City

**Current State:** Same-city orders can only go to external delivery OR internal - no flexibility.

**Impact:** If internal delivery is unavailable, need option to send to external company while still applying the `localFee`.

### Problem 5: No Proof of Delivery Mechanism

**Current State:** External companies handle proof of delivery.

**Impact:** Need signature capture, photo proof, and delivery confirmation for internal deliveries.

---

## 3. Proposed Solution

### 3.1 New Schema Models

```prisma
// ============================================================================
// INTERNAL DELIVERY PERSONNEL SYSTEM
// ============================================================================

// Delivery Personnel Profile
model DeliveryPersonnel {
  id                String   @id @default(cuid())
  userId            String   @unique
  user              User     @relation(fields: [userId], references: [id])

  // Assignment
  warehouseId       Int                    // Home warehouse
  warehouse         Warehouse              @relation(fields: [warehouseId], references: [id])

  // Profile
  vehicleType       VehicleType            @default(MOTORCYCLE)
  vehiclePlate      String?                // License plate
  phoneNumber       String                 // Contact number (may differ from user phone)

  // Status
  isOnDuty          Boolean                @default(false)

  // Performance Metrics
  totalDeliveries   Int                    @default(0)
  successRate       Float                  @default(100)
  averageRating     Float                  @default(5)

  // Status
  isActive          Boolean                @default(true)
  isAvailable       Boolean                @default(true)  // Currently accepting deliveries

  createdAt         DateTime               @default(now())
  updatedAt         DateTime               @updatedAt

  // Relations
  deliveries        InternalDelivery[]
  deliveryRequests  DeliveryRequest[]
  shifts            DeliveryShift[]
}

enum VehicleType {
  MOTORCYCLE
  CAR
  BICYCLE
  ON_FOOT
}

// Internal Delivery Record (separate from DeliveryOrder which is for external)
model InternalDelivery {
  id                      String   @id @default(cuid())
  deliveryNumber          String   @unique  // Format: INT-{warehouseId}-{date}-{seq}

  // Order Reference
  orderId                 Int      @unique
  order                   Order    @relation(fields: [orderId], references: [id])

  // Assignment
  deliveryPersonnelId     String?
  deliveryPersonnel       DeliveryPersonnel? @relation(fields: [deliveryPersonnelId], references: [id])
  warehouseId             Int
  warehouse               Warehouse          @relation(fields: [warehouseId], references: [id])

  // Status Tracking
  status                  InternalDeliveryStatus @default(PENDING_ASSIGNMENT)

  // Timestamps
  assignedAt              DateTime?
  pickedUpAt              DateTime?          // When personnel took the package
  startedDeliveryAt       DateTime?          // When left warehouse
  arrivedAt               DateTime?          // When arrived at customer location
  completedAt             DateTime?          // Delivered or returned

  // Delivery Attempts
  attemptCount            Int                @default(0)
  maxAttempts             Int                @default(3)
  lastAttemptAt           DateTime?
  nextAttemptDate         DateTime?          // Scheduled retry

  // Proof of Delivery
  deliveryPhoto           String?            // Photo URL
  signatureData           String?            // Base64 signature or URL
  recipientName           String?            // Who received it

  // Failure Handling
  failureReason           String?
  failureNotes            String?

  // Financial
  codAmount               Float?             // Cash on delivery amount
  codCollected            Boolean            @default(false)
  deliveryFeeAmount       Float              // Internal delivery fee (snapshot)

  // Customer Communication
  customerNotified        Boolean            @default(false)
  customerNotifiedAt      DateTime?

  // Route Info
  distance                Float?             // Calculated distance in km
  estimatedDuration       Int?               // Minutes
  actualDuration          Int?               // Actual time taken

  // Notes
  personnelNotes          String?            // Notes from delivery person
  adminNotes              String?            // Notes from admin

  createdAt               DateTime           @default(now())
  updatedAt               DateTime           @updatedAt

  // Relations
  statusHistory           InternalDeliveryStatusHistory[]
  requests                DeliveryRequest[]  // Request history

  @@index([warehouseId, status])
  @@index([deliveryPersonnelId, status])
  @@index([status, createdAt])
}

enum InternalPersonnelDeliveryStatus {
  // Pre-assignment
  PENDING_ASSIGNMENT      // Waiting to be assigned
  REQUESTED               // Personnel requested this delivery

  // Assigned
  ASSIGNED                // Assigned to personnel, not yet picked up

  // In Progress
  PICKED_UP               // Personnel has the package
  IN_TRANSIT              // On the way to customer
  ARRIVED                 // At customer location

  // Communication Issues
  NO_ANSWER               // Customer not responding
  WRONG_ADDRESS           // Address issue
  POSTPONED               // Customer requested delay

  // Terminal - Success
  DELIVERED               // Successfully delivered

  // Terminal - Failure
  FAILED                  // Delivery failed
  RETURNED                // Returned to warehouse
  CANCELLED               // Cancelled
}

// Delivery Request (Personnel requests to deliver an order)
model DeliveryRequest {
  id                      String   @id @default(cuid())

  // Who is requesting
  deliveryPersonnelId     String
  deliveryPersonnel       DeliveryPersonnel @relation(fields: [deliveryPersonnelId], references: [id])

  // What they're requesting
  internalDeliveryId      String
  internalDelivery        InternalDelivery  @relation(fields: [internalDeliveryId], references: [id])

  // Request Status
  status                  DeliveryRequestStatus @default(PENDING)

  // Timestamps
  requestedAt             DateTime              @default(now())
  respondedAt             DateTime?
  respondedById           String?               // Admin who approved/rejected

  // Notes
  personnelNote           String?               // Why they want this delivery
  responseNote            String?               // Admin response

  createdAt               DateTime              @default(now())

  @@unique([deliveryPersonnelId, internalDeliveryId])
  @@index([internalDeliveryId, status])
  @@index([deliveryPersonnelId, status])
}

enum DeliveryRequestStatus {
  PENDING
  APPROVED
  REJECTED
  EXPIRED
  CANCELLED
}

// Track all status changes for audit
model InternalDeliveryStatusHistory {
  id                      String   @id @default(cuid())
  internalDeliveryId      String
  internalDelivery        InternalDelivery @relation(fields: [internalDeliveryId], references: [id], onDelete: Cascade)

  previousStatus          InternalPersonnelDeliveryStatus?
  newStatus               InternalPersonnelDeliveryStatus

  // Who made the change
  changedById             String?
  changedByType           String                @default("PERSONNEL") // PERSONNEL, ADMIN, SYSTEM

  notes                   String?
  createdAt               DateTime              @default(now())

  @@index([internalDeliveryId, createdAt])
}

// Delivery Shift (track working hours)
model DeliveryShift {
  id                      String   @id @default(cuid())
  deliveryPersonnelId     String
  deliveryPersonnel       DeliveryPersonnel @relation(fields: [deliveryPersonnelId], references: [id])

  startedAt               DateTime              @default(now())
  endedAt                 DateTime?

  // Stats for this shift
  deliveriesCompleted     Int                   @default(0)
  totalDistance           Float                 @default(0)  // km
  totalEarnings           Float                 @default(0)  // if commission-based

  @@index([deliveryPersonnelId, startedAt])
}
```

### 3.2 Required Updates to Existing Models

```prisma
// Add to User model
model User {
  // ... existing fields

  // New: Delivery Personnel Profile
  deliveryPersonnel       DeliveryPersonnel?
}

// Add to Warehouse model
model Warehouse {
  // ... existing fields

  // New: Internal delivery relations
  deliveryPersonnel       DeliveryPersonnel[]
  internalDeliveries      InternalDelivery[]
}

// Add to Order model
model Order {
  // ... existing fields

  // New: Internal delivery option
  internalDelivery        InternalDelivery?
}
```

---

## 4. Architecture Decision: Separate Mobile Layout

### Why Separate Layout?

| Aspect              | Current Dashboard Layout | Mobile Delivery Layout     |
| ------------------- | ------------------------ | -------------------------- |
| Target Device       | Desktop/Tablet           | Mobile (primarily)         |
| Navigation          | Side panel + header      | Bottom nav + gestures      |
| Information Density | High (tables, charts)    | Low (cards, large buttons) |
| Interactions        | Mouse/keyboard           | Touch, swipe, camera       |
| Primary Actions     | CRUD operations          | Status updates, scanning   |

### Proposed File Structure

```
src/app/[lang]/(delivery-layout)/
├── layout.tsx                          # Mobile-optimized layout
├── delivery/
│   ├── page.tsx                        # Home/Dashboard
│   ├── _components/
│   │   ├── bottom-navigation.tsx       # Mobile bottom nav
│   │   ├── delivery-card.tsx           # Order card component
│   │   ├── status-badge.tsx
│   │   ├── swipe-action.tsx            # Swipe to take action
│   │   └── location-tracker.tsx
│   ├── _lib/
│   │   ├── actions.ts                  # Server actions
│   │   ├── queries.ts
│   │   └── validations.ts
│   ├── available/
│   │   └── page.tsx                    # Available orders in city (request)
│   ├── assigned/
│   │   └── page.tsx                    # My assigned deliveries
│   ├── deliver/
│   │   └── [id]/
│   │       ├── page.tsx                # Active delivery view
│   │       ├── scan/page.tsx           # Barcode scan
│   │       └── complete/page.tsx       # Proof of delivery
│   ├── history/
│   │   └── page.tsx                    # Completed deliveries
│   ├── scan/
│   │   └── page.tsx                    # Quick barcode scanner
│   └── profile/
│       └── page.tsx                    # Profile & shift management
```

---

## 5. Feature Breakdown

### Feature 1: Available Orders List (Request Delivery)

**Purpose:** Show orders in the same city that are eligible for internal delivery.

**Query Logic:**

```typescript
// Get orders available for internal delivery request
const availableOrders = await db.order.findMany({
  where: {
    status: "PROCESSING",
    internalDelivery: null, // Not yet assigned to internal
    deliveryOrder: null, // Not sent to external company
    fulfillmentWarehouse: {
      city: personnelWarehouse.city, // Same city as personnel's warehouse
    },
    deliveryFee: {
      localFee: { not: null }, // Has local delivery option
    },
  },
  orderBy: { createdAt: "asc" }, // Oldest first
})
```

**UI Components:**

- Order cards with customer info (masked phone)
- Address preview with distance estimate
- "Request Delivery" button
- Pull-to-refresh

### Feature 2: Assigned Deliveries List

**Purpose:** Show deliveries assigned to this personnel.

**Query Logic:**

```typescript
const myDeliveries = await db.internalDelivery.findMany({
  where: {
    deliveryPersonnelId: personnelId,
    status: {
      in: ["ASSIGNED", "PICKED_UP", "IN_TRANSIT", "ARRIVED", "NO_ANSWER"],
    },
  },
  include: {
    order: {
      include: { customer: true, orderItems: true },
    },
  },
  orderBy: [
    { status: "asc" }, // Active first
    { createdAt: "asc" },
  ],
})
```

**UI Components:**

- Grouped by status (Active, Pending Pickup, Issues)
- Swipe actions (Start, Complete, Report Issue)
- Map view option
- Click to navigate to customer

### Feature 3: Barcode Scanner

**Purpose:** Verify package and update status via barcode scan.

**Scan Flow:**

```
1. Personnel scans package barcode
2. System looks up order by barcode
3. Validates order is assigned to this personnel
4. Prompts for action:
   - "Picked Up" (if at warehouse)
   - "Delivered" (if at customer)
   - "View Details"
```

**Technical Implementation:**

```typescript
// Using @zxing/library for browser-based scanning
import { BrowserMultiFormatReader } from "@zxing/library"

// Lookup by barcode
const order = await db.order.findFirst({
  where: {
    orderItems: {
      some: {
        productVariantAssignment: {
          barcodes: {
            some: { barcodeValue: scannedValue },
          },
        },
      },
    },
  },
})
```

---

## 6. RBAC Permissions

### New Permission Module: `delivery`

```typescript
const deliveryPermissions = [
  // Dashboard Access
  "dashboard:delivery:access", // Can access delivery dashboard

  // Delivery Operations
  "delivery:view-available", // View orders available in city
  "delivery:request", // Request to deliver an order
  "delivery:view-assigned", // View own assigned deliveries
  "delivery:update-status", // Update delivery status
  "delivery:scan-barcode", // Use barcode scanner
  "delivery:collect-cod", // Collect cash on delivery
  "delivery:complete-delivery", // Mark as delivered with proof

  // History & Profile
  "delivery:view-history", // View own delivery history
  "delivery:view-earnings", // View earnings/performance

  // Shift Management
  "delivery:start-shift", // Start a work shift
  "delivery:end-shift", // End a work shift
  "delivery:toggle-availability", // Toggle availability status
]
```

### New Role: `DELIVERY_PERSONNEL`

```typescript
const deliveryPersonnelRole = {
  name: "DELIVERY_PERSONNEL",
  description: "Internal delivery personnel for same-city deliveries",
  permissions: [
    "dashboard:delivery:access",
    "delivery:view-available",
    "delivery:request",
    "delivery:view-assigned",
    "delivery:update-status",
    "delivery:scan-barcode",
    "delivery:collect-cod",
    "delivery:complete-delivery",
    "delivery:view-history",
    "delivery:start-shift",
    "delivery:end-shift",
    "delivery:toggle-availability",
  ],
}
```

---

## 7. Order Routing Decision Tree

```
                        ┌──────────────────────┐
                        │ Order PROCESSING     │
                        │ Ready for Delivery   │
                        └──────────┬───────────┘
                                   │
                    ┌──────────────┴──────────────┐
                    │ Is customer city == warehouse city? │
                    └──────────────┬──────────────┘
                                   │
              ┌────────────────────┴────────────────────┐
              │ YES (Same City)                        │ NO (Different City)
              ▼                                         ▼
    ┌─────────────────────────────┐          ┌─────────────────┐
    │ LOCAL DELIVERY OPTIONS      │          │ Use External    │
    │ (localFee applied to BOTH)  │          │ Delivery        │
    │                             │          │ (Ozone, etc.)   │
    │ Admin chooses:              │          │ Standard fee    │
    │ ┌─────────┐ ┌─────────────┐ │          └────────┬────────┘
    │ │Internal │ │ External    │ │                   │
    │ │Delivery │ │ (Ozone)     │ │                   ▼
    │ │Personnel│ │ with        │ │          ┌─────────────────┐
    │ │         │ │ localFee    │ │          │ Create          │
    │ └─────────┘ └─────────────┘ │          │ DeliveryOrder   │
    │                             │          │ (External)      │
    │ Use when:   Use when:       │          │ fee = fee       │
    │ Personnel   Personnel not   │          └─────────────────┘
    │ available   available OR    │
    │             admin prefers   │
    │             external        │
    └─────────────────────────────┘
                   │
                   ▼
         ┌─────────────────┐
         │ Both options    │
         │ use localFee!   │
         │ (reduced rate)  │
         └─────────────────┘
```

### Key Point: Same-City = Local Fee Always

When `warehouse.city == customer.city`:

- **Internal Delivery** → Uses `localFee` ✅
- **External Delivery (Ozone)** → Also uses `localFee` ✅

The delivery method choice (internal vs external) is independent of the fee calculation.

---

## 8. Implementation Plan

### Phase 1: Database Schema (2 days)

- [ ] Create migration for new models
- [ ] Add relations to existing models (User, Warehouse, Order)
- [ ] Add RBAC permissions and role
- [ ] Seed initial data for testing

### Phase 2: Mobile Layout & Core Components (3 days)

- [ ] Create `(delivery-layout)` route group
- [ ] Build mobile-optimized layout with bottom navigation
- [ ] Create shared components:
  - Bottom navigation
  - Delivery card
  - Status badge
  - Pull-to-refresh wrapper
  - Swipe actions

### Phase 3: Available Orders & Request System (2 days)

- [ ] Query for available orders in personnel's city
- [ ] Build available orders list UI
- [ ] Implement request submission
- [ ] Admin approval interface (in admin dashboard)

### Phase 4: Assigned Deliveries & Status Updates (3 days)

- [ ] Query for assigned deliveries
- [ ] Build assigned deliveries list with grouping
- [ ] Implement status update actions
- [ ] Build delivery detail view
- [ ] Location tracking (opt-in)

### Phase 5: Barcode Scanner (2 days)

- [ ] Integrate `@zxing/library`
- [ ] Build scanner UI with overlay
- [ ] Implement barcode lookup
- [ ] Connect scan to status updates

### Phase 6: Proof of Delivery (2 days)

- [ ] Photo capture integration
- [ ] Signature pad component
- [ ] COD collection confirmation
- [ ] Delivery completion flow

### Phase 6.5: External Delivery Fallback for Same-City (1 day)

- [ ] Add delivery method selector in admin processing page
- [ ] Option: "Internal Delivery" or "External (Ozone) with Local Fee"
- [ ] Modify `sendOrdersToDelivery` to accept `useLocalFee` flag
- [ ] Create `DeliveryOrder` with `localFee` when external + same-city

### Phase 7: PWA Enhancements (1 day)

- [ ] Update `manifest.json` for delivery app
- [ ] Add app shortcuts (Scan, My Deliveries)
- [ ] Service worker for offline support
- [ ] Push notification setup

### Phase 8: Testing & Refinement (2 days)

- [ ] End-to-end testing on mobile devices
- [ ] Performance optimization
- [ ] Edge case handling
- [ ] Documentation

**Total Estimated Time: 17 days**

---

## 9. API Endpoints (Server Actions)

```typescript
// src/app/[lang]/(delivery-layout)/delivery/_lib/actions.ts

// Get available orders in personnel's city
export async function getAvailableOrders()

// Request to deliver an order
export async function requestDelivery(deliveryId: string)

// Get my assigned deliveries
export async function getMyDeliveries()

// Update delivery status
export async function updateDeliveryStatus(input: UpdateDeliveryStatusInput)

// Look up order by barcode
export async function lookupByBarcode(barcodeValue: string)

// Complete delivery with proof
export async function completeDelivery(input: CompleteDeliveryInput)

// Report delivery issue
export async function reportDeliveryIssue(input: ReportIssueInput)

// Start/end shift
export async function toggleShift()

// Toggle availability
export async function toggleAvailability()
```

---

## 10. UI Mockups (Mobile-First)

### Home Screen

```
┌─────────────────────────────┐
│ 🛵 NourHijab Delivery       │
│                             │
│ ┌─────────────────────────┐ │
│ │ Today's Stats           │ │
│ │ 📦 5 Deliveries         │ │
│ │ ✅ 3 Completed          │ │
│ │ 🚚 2 In Progress        │ │
│ └─────────────────────────┘ │
│                             │
│ ┌─────────────────────────┐ │
│ │ ⚡ Quick Actions         │ │
│ │ [📷 Scan] [🗺️ Navigate] │ │
│ └─────────────────────────┘ │
│                             │
│ Active Deliveries           │
│ ┌─────────────────────────┐ │
│ │ #ORD-2025-0042          │ │
│ │ Ahmed M. • Casablanca   │ │
│ │ 🟡 IN_TRANSIT           │ │
│ └─────────────────────────┘ │
│                             │
├─────────────────────────────┤
│ 🏠    📦    📷    📜    👤 │
│ Home  List  Scan  Hist Prof│
└─────────────────────────────┘
```

### Delivery Detail Screen

```
┌─────────────────────────────┐
│ ← #ORD-2025-0042           │
│                             │
│ ┌─────────────────────────┐ │
│ │ 👤 Ahmed Mohamed        │ │
│ │ 📞 06XX XXX X42         │ │
│ │ 📍 123 Rue Example      │ │
│ │    Casablanca, 20000    │ │
│ │                         │ │
│ │ [📞 Call] [🗺️ Navigate] │ │
│ └─────────────────────────┘ │
│                             │
│ Order Items                 │
│ ┌─────────────────────────┐ │
│ │ • Hijab Noir (L) x2     │ │
│ │ • Abaya Bleu (M) x1     │ │
│ └─────────────────────────┘ │
│                             │
│ 💰 COD: 450.00 MAD          │
│                             │
│ ┌─────────────────────────┐ │
│ │  [✅ Mark Delivered]    │ │
│ │                         │ │
│ │  [❌ Report Issue]      │ │
│ └─────────────────────────┘ │
│                             │
├─────────────────────────────┤
│ 🏠    📦    📷    📜    👤 │
└─────────────────────────────┘
```

---

## 11. Security Considerations

1. **Data Privacy**

   - Delivery personnel only see orders in their assigned city
   - Customer phone numbers partially masked
   - No access to financial data beyond COD amount

2. **Authentication**

   - Same Auth.js system as main app
   - Session timeout after inactivity
   - Role-based access strictly enforced

3. **COD Handling**
   - Must confirm collection via app
   - Tracked in delivery record
   - Admin can see collection status

---

## 12. Success Metrics

| Metric                     | Target  | Measurement                    |
| -------------------------- | ------- | ------------------------------ |
| Delivery success rate      | >95%    | Completed / Total assigned     |
| Average delivery time      | <45 min | From pickup to delivery        |
| Customer satisfaction      | >4.5/5  | Post-delivery rating           |
| Request-to-assignment time | <15 min | Request to approval            |
| App crash rate             | <0.1%   | Error monitoring               |
| Personnel adoption         | >90%    | Active users / Total personnel |

---

## Conclusion

This implementation plan provides a comprehensive approach to building an internal delivery personnel system. By creating a dedicated mobile layout and separate schema models, we can:

1. ✅ Support reduced `localFee` for same-city deliveries (both internal AND external)
2. ✅ Allow personnel to request and manage deliveries
3. ✅ Track delivery status with barcode scanning
4. ✅ Maintain proof of delivery (photos, signatures)
5. ✅ Fallback to external delivery (Ozone) with `localFee` when personnel unavailable
6. ✅ Provide a mobile-optimized experience

### Same-City Delivery Options Summary

| Scenario                           | Delivery Method  | Fee Applied      |
| ---------------------------------- | ---------------- | ---------------- |
| Same city, personnel available     | Internal         | `localFee` ✅    |
| Same city, personnel NOT available | External (Ozone) | `localFee` ✅    |
| Different city                     | External (Ozone) | `fee` (standard) |

The PWA approach ensures fast development while still providing native-like features (camera, push notifications) that delivery personnel need.
