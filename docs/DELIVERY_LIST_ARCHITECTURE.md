# Delivery List Architecture - Complete Design Document

## Executive Summary

This document outlines the comprehensive architecture for implementing the **Delivery List** feature, which is the next stage after `PROCESSING` in the order workflow. The Delivery List represents orders that have been handed over to delivery companies and are being tracked through their delivery lifecycle.

### Key Challenge

**Status Mapping Complexity**: Each delivery company (Ozone, Amana, DHL, etc.) has its own unique delivery statuses. We need to:

1. Import and store each company's native statuses
2. Define our own **unified internal statuses** for the platform
3. Create a **many-to-one mapping** where multiple delivery company statuses can map to a single internal status
4. Automatically update orders based on delivery company webhook/API updates

---

## Current System Context

### Existing Order Workflow

```
┌──────────────┐    ┌──────────────┐    ┌──────────────┐    ┌──────────────┐
│   PENDING    │───▶│  CONFIRMED   │───▶│  PROCESSING  │───▶│   DELIVERY   │
│              │    │              │    │              │    │    (NEW)     │
└──────────────┘    └──────────────┘    └──────────────┘    └──────────────┘
      │                    │                    │                    │
      │                    │                    │                    │
      ▼                    ▼                    ▼                    ▼
 • New orders         • Ready for        • Focused ops        • In transit
 • Seller review        processing       • Batch prep         • Tracking
 • Can reject         • Multi-select     • Pack & label       • Status sync
                      • Send to ops      • Hand to courier    • Returns
```

### Current Schema Relevant Models

```prisma
// Current Order Status
enum OrderStatus {
  PENDING
  CONFIRMED
  PROCESSING  // Orders stop here - no delivery tracking!
}

// Current Warehouse-DeliveryCompany relationship
model Warehouse {
  deliveryCompanyId Int?
  deliveryCompany   DeliveryCompany?
}

model DeliveryCompany {
  id          Int     @id
  name        String  @unique
  code        String  @unique
  // API fields for future integration
  apiBaseUrl  String?
  apiKeyEncrypted String?
  webhookSecret   String?
}
```

---

## Problem Analysis

### 1. Delivery Company Status Diversity

Each delivery company has **different statuses** with **different meanings**:

| Company   | Their Statuses                                                                             | Meaning    |
| --------- | ------------------------------------------------------------------------------------------ | ---------- |
| **Ozone** | `PICKED_UP`, `IN_HUB`, `OUT_FOR_DELIVERY`, `DELIVERED`, `RETURNED_TO_SENDER`               | 5 statuses |
| **Amana** | `COLLECTED`, `IN_TRANSIT`, `AT_DEPOT`, `DELIVERING`, `COMPLETED`, `FAILED`, `RETURNED`     | 7 statuses |
| **DHL**   | `SHIPMENT_RECEIVED`, `IN_TRANSIT`, `CUSTOMS`, `OUT_FOR_DELIVERY`, `DELIVERED`, `EXCEPTION` | 6 statuses |

### 2. Business Requirements

1. **Unified View**: Admin/Warehouse need to see orders in **OUR** statuses, not each company's
2. **Flexible Mapping**: Admin should configure: "Ozone's `IN_HUB` + Amana's `AT_DEPOT` = Our `AT_SORTING_CENTER`"
3. **Many-to-One**: Multiple external statuses → One internal status
4. **Real-time Sync**: When delivery company updates status, our system reflects it automatically
5. **Audit Trail**: Track all status changes with timestamps

### 3. Scalability Concerns

- **10+ delivery companies** potential
- **50+ unique external statuses** across companies
- **Thousands of orders** in delivery simultaneously
- **High webhook volume** from delivery APIs

---

## Proposed Architecture

### Design Philosophy

```
┌─────────────────────────────────────────────────────────────────────────┐
│                        DELIVERY STATUS MANAGEMENT                        │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─────────────────────┐     ┌─────────────────────┐                    │
│  │  INTERNAL STATUSES  │     │  EXTERNAL STATUSES  │                    │
│  │  (Our Platform)     │◀────│  (Per Company)      │                    │
│  │                     │ M:1 │                     │                    │
│  │  • HANDED_OVER      │     │  Ozone:             │                    │
│  │  • IN_TRANSIT       │     │    • PICKED_UP      │                    │
│  │  • AT_HUB           │     │    • IN_HUB         │                    │
│  │  • OUT_FOR_DELIVERY │     │  Amana:             │                    │
│  │  • DELIVERED        │     │    • COLLECTED      │                    │
│  │  • DELIVERY_FAILED  │     │    • IN_TRANSIT     │                    │
│  │  • RETURNED         │     │  DHL:               │                    │
│  │                     │     │    • SHIPMENT_RECV  │                    │
│  └─────────────────────┘     └─────────────────────┘                    │
│                                                                          │
│  ┌─────────────────────────────────────────────────────────────────┐    │
│  │                    STATUS MAPPING TABLE                          │    │
│  │  Maps: ExternalStatus → InternalStatus (per company)            │    │
│  └─────────────────────────────────────────────────────────────────┘    │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Database Schema Design

### New Enums

```prisma
// ============ INTERNAL DELIVERY STATUSES (OUR PLATFORM) ============
// These are the statuses displayed in our Delivery List UI
// Admin/Warehouse/Seller will ONLY see these statuses

enum InternalDeliveryStatus {
  // Initial handover
  HANDED_OVER          // Order handed to delivery company, awaiting pickup
  PICKED_UP            // Courier picked up the package

  // In transit
  IN_TRANSIT           // Package is moving between locations
  AT_SORTING_CENTER    // Package at hub/depot/sorting facility

  // Final mile
  OUT_FOR_DELIVERY     // With courier for final delivery
  DELIVERY_ATTEMPT     // Attempted but customer unavailable

  // Terminal states (Success)
  DELIVERED            // Successfully delivered to customer

  // Terminal states (Failure)
  DELIVERY_FAILED      // Permanent delivery failure
  CUSTOMER_REFUSED     // Customer refused to accept
  RETURNED_TO_SENDER   // Package returned to warehouse
  RETURNED_RECEIVED    // Warehouse received the returned package

  // Exception handling
  ON_HOLD              // Package on hold (customs, address issue, etc.)
  LOST                 // Package lost in transit
}

// Updated Order Status to include delivery phase
enum OrderStatus {
  PENDING
  CONFIRMED
  PROCESSING
  IN_DELIVERY          // NEW: Order is with delivery company
  COMPLETED            // NEW: Successfully delivered
  RETURNED             // NEW: Returned after delivery attempt
  CANCELLED            // NEW: Order cancelled at any stage
}
```

### New Models

```prisma
// ============ DELIVERY COMPANY EXTERNAL STATUSES ============
// Each delivery company has their own status codes
// These are imported/synced from each company's API

model DeliveryCompanyStatus {
  id          Int      @id @default(autoincrement())
  companyId   Int      // Which delivery company

  // External status info (from delivery company)
  code        String   // Their status code: "PICKED_UP", "IN_HUB", etc.
  name        String   // Human readable: "Package Picked Up"
  description String?  // Detailed description

  // Classification for logic
  isTerminal  Boolean  @default(false)  // Is this a final status?
  isSuccess   Boolean  @default(false)  // Is this a successful delivery?
  isFailure   Boolean  @default(false)  // Is this a failed delivery?

  // Sorting for UI
  sortOrder   Int      @default(0)

  // Status
  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // Relations
  company       DeliveryCompany @relation(fields: [companyId], references: [id], onDelete: Cascade)
  statusMapping DeliveryStatusMapping?  // What internal status this maps to

  @@unique([companyId, code])  // Each code unique per company
  @@index([companyId, isActive])
}


// ============ STATUS MAPPING (EXTERNAL → INTERNAL) ============
// Admin configures: "When Ozone says X, we show Y"
// Many external statuses can map to one internal status

model DeliveryStatusMapping {
  id                      Int      @id @default(autoincrement())

  // External status (source)
  externalStatusId        Int      @unique  // One-to-one with DeliveryCompanyStatus

  // Internal status (target)
  internalStatus          InternalDeliveryStatus

  // Audit
  createdAt               DateTime @default(now())
  updatedAt               DateTime @updatedAt
  configuredById          String?  // Admin who configured this mapping

  // Relations
  externalStatus          DeliveryCompanyStatus @relation(fields: [externalStatusId], references: [id], onDelete: Cascade)
  configuredBy            User?    @relation("StatusMappingConfigurer", fields: [configuredById], references: [id])

  @@index([internalStatus])  // Find all external statuses mapping to an internal one
}


// ============ DELIVERY ORDER (ORDER IN DELIVERY PHASE) ============
// Created when order moves from PROCESSING → IN_DELIVERY
// Links Order to DeliveryCompany with tracking

model DeliveryOrder {
  id                  String   @id @default(cuid())
  orderId             Int      @unique  // One DeliveryOrder per Order
  companyId           Int      // Which delivery company
  warehouseId         Int      // Which warehouse shipped it

  // External tracking (from delivery company)
  externalOrderId     String?  // Delivery company's order/shipment ID
  trackingNumber      String?  // Public tracking number
  trackingUrl         String?  // URL to track on company's website

  // Current status
  currentExternalStatusId  Int?      // Latest status from delivery company
  currentInternalStatus    InternalDeliveryStatus @default(HANDED_OVER)

  // Estimated dates
  estimatedDeliveryDate    DateTime?
  actualDeliveryDate       DateTime?

  // Recipient info snapshot (in case order data changes)
  recipientName        String
  recipientPhone       String
  recipientAddress     String
  recipientCity        String

  // Financial snapshot
  codAmount           Float?   // Cash on Delivery amount to collect
  deliveryFeeAmount   Float    // Delivery fee (snapshot)

  // Timestamps
  handedOverAt        DateTime @default(now())  // When given to courier
  pickedUpAt          DateTime?  // When courier actually picked up
  deliveredAt         DateTime?  // When delivered (if successful)
  returnedAt          DateTime?  // When returned (if applicable)

  // Return handling
  returnReason        String?
  returnReceivedAt    DateTime?  // When warehouse received return

  createdAt           DateTime @default(now())
  updatedAt           DateTime @updatedAt

  // Relations
  order                   Order        @relation(fields: [orderId], references: [id])
  company                 DeliveryCompany @relation(fields: [companyId], references: [id])
  warehouse               Warehouse    @relation(fields: [warehouseId], references: [id])
  currentExternalStatus   DeliveryCompanyStatus? @relation("CurrentExternalStatus", fields: [currentExternalStatusId], references: [id])

  statusHistory           DeliveryStatusHistory[]  // All status changes

  @@index([companyId, currentInternalStatus])
  @@index([warehouseId, currentInternalStatus])
  @@index([trackingNumber])
  @@index([currentInternalStatus, createdAt])
}


// ============ DELIVERY STATUS HISTORY (AUDIT LOG) ============
// Every status change is recorded for audit/debugging

model DeliveryStatusHistory {
  id                  String   @id @default(cuid())
  deliveryOrderId     String

  // Status change
  previousInternalStatus   InternalDeliveryStatus?
  newInternalStatus        InternalDeliveryStatus
  externalStatusId         Int?  // External status that triggered this

  // Source of update
  source              DeliveryStatusSource  // How we learned about this

  // Raw data from webhook/API (for debugging)
  rawPayload          Json?    // Original webhook/API response

  // Location info (if provided by delivery company)
  location            String?
  latitude            Float?
  longitude           Float?

  // Additional info
  notes               String?
  changedById         String?  // User if manual change

  createdAt           DateTime @default(now())

  // Relations
  deliveryOrder       DeliveryOrder @relation(fields: [deliveryOrderId], references: [id], onDelete: Cascade)
  externalStatus      DeliveryCompanyStatus? @relation(fields: [externalStatusId], references: [id])
  changedBy           User?    @relation("DeliveryStatusChanger", fields: [changedById], references: [id])

  @@index([deliveryOrderId, createdAt])
  @@index([newInternalStatus])
}


// ============ WEBHOOK LOGS (FOR DEBUGGING) ============
// Track all incoming webhooks from delivery companies

model DeliveryWebhookLog {
  id          String   @id @default(cuid())
  companyId   Int

  // Request info
  endpoint    String   // Which webhook endpoint was hit
  method      String   // HTTP method
  headers     Json?    // Request headers
  payload     Json     // Request body

  // Processing result
  processed   Boolean  @default(false)
  processedAt DateTime?
  orderId     Int?     // Which order was affected (if identified)
  errorMessage String?

  createdAt   DateTime @default(now())

  // Relations
  company     DeliveryCompany @relation(fields: [companyId], references: [id])

  @@index([companyId, createdAt])
  @@index([processed, createdAt])
}


enum DeliveryStatusSource {
  WEBHOOK           // Received from delivery company webhook
  API_POLL          // Retrieved via API polling
  MANUAL            // Manually updated by admin/warehouse
  SYSTEM            // System-generated (timeout, auto-return, etc.)
}
```

### Modified Existing Models

```prisma
// ============ UPDATE: DeliveryCompany ============
model DeliveryCompany {
  id          Int     @id @default(autoincrement())
  name        String  @unique
  code        String  @unique
  description String?
  logo        String?
  website     String?

  // API Integration
  apiBaseUrl         String?
  apiKeyEncrypted    String?
  apiSecretEncrypted String?
  apiVersion         String?
  webhookSecret      String?

  // NEW: Webhook configuration
  webhookEndpoint    String?  // Our endpoint for this company
  supportsPolling    Boolean  @default(false)  // Does company support API polling?
  pollingIntervalMin Int?     // Polling interval in minutes (if applicable)
  lastPolledAt       DateTime?

  // NEW: Default status for new orders
  defaultInitialStatusId Int?  // Which external status to use on handover

  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // Relations
  warehouses       Warehouse[]
  deliveryFees     DeliveryFee[]

  // NEW Relations
  statuses         DeliveryCompanyStatus[]  // All statuses from this company
  deliveryOrders   DeliveryOrder[]          // Orders being delivered by this company
  webhookLogs      DeliveryWebhookLog[]     // Webhook audit logs
}


// ============ UPDATE: Order ============
model Order {
  id                Int           @id @default(autoincrement())
  orderNumber       String        @unique
  // ... existing fields ...

  // UPDATED: Extended status enum
  status            OrderStatus   @default(PENDING)

  // ... existing relations ...

  // NEW: Delivery tracking relation
  deliveryOrder     DeliveryOrder?  // Present when order is IN_DELIVERY or beyond
}


// ============ UPDATE: Warehouse ============
model Warehouse {
  id        Int      @id @default(autoincrement())
  // ... existing fields ...

  deliveryCompanyId Int?
  deliveryCompany   DeliveryCompany?

  // ... existing relations ...

  // NEW: Delivery orders shipped from this warehouse
  deliveryOrders    DeliveryOrder[]
}


// ============ UPDATE: User (for relations) ============
model User {
  // ... existing fields ...

  // NEW: Status mapping configuration
  statusMappingsConfigured  DeliveryStatusMapping[] @relation("StatusMappingConfigurer")
  deliveryStatusChanges     DeliveryStatusHistory[] @relation("DeliveryStatusChanger")
}
```

---

## Data Flow Architecture

### 1. Order Transition: Processing → In Delivery

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    ORDER HANDOVER TO DELIVERY                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. Warehouse clicks "Send to Delivery" on PROCESSING order             │
│                                                                          │
│  2. System validates:                                                    │
│     ├─ Warehouse has DeliveryCompany assigned? ✓                        │
│     ├─ DeliveryCompany has statuses imported? ✓                         │
│     └─ Status mappings configured? ✓                                    │
│                                                                          │
│  3. System creates DeliveryOrder:                                       │
│     ├─ orderId = order.id                                               │
│     ├─ companyId = warehouse.deliveryCompanyId                          │
│     ├─ currentInternalStatus = HANDED_OVER                              │
│     ├─ recipientName/Phone/Address = snapshot from order                │
│     └─ codAmount = order.totalPrice + order.deliveryFeeAmount           │
│                                                                          │
│  4. Order.status updated: PROCESSING → IN_DELIVERY                      │
│                                                                          │
│  5. (Optional) API call to delivery company to create shipment          │
│     └─ Response updates: externalOrderId, trackingNumber                │
│                                                                          │
│  6. Create DeliveryStatusHistory entry (source: SYSTEM)                 │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 2. Status Update from Webhook

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    WEBHOOK STATUS UPDATE FLOW                            │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. Delivery company sends webhook to:                                   │
│     POST /api/webhooks/delivery/[companyCode]                           │
│     Body: { trackingNumber: "TRK123", status: "IN_HUB", ... }          │
│                                                                          │
│  2. Log webhook to DeliveryWebhookLog (raw data)                        │
│                                                                          │
│  3. Find DeliveryOrder by trackingNumber or externalOrderId             │
│                                                                          │
│  4. Find DeliveryCompanyStatus where:                                   │
│     └─ companyId = deliveryOrder.companyId AND code = "IN_HUB"         │
│                                                                          │
│  5. Find DeliveryStatusMapping where:                                   │
│     └─ externalStatusId = status.id                                     │
│     Result: internalStatus = AT_SORTING_CENTER                          │
│                                                                          │
│  6. Update DeliveryOrder:                                               │
│     ├─ currentExternalStatusId = status.id                              │
│     └─ currentInternalStatus = AT_SORTING_CENTER                        │
│                                                                          │
│  7. Create DeliveryStatusHistory:                                       │
│     ├─ previousInternalStatus = IN_TRANSIT                              │
│     ├─ newInternalStatus = AT_SORTING_CENTER                            │
│     ├─ externalStatusId = status.id                                     │
│     ├─ source = WEBHOOK                                                 │
│     └─ rawPayload = original webhook body                               │
│                                                                          │
│  8. If terminal status (DELIVERED/RETURNED):                            │
│     └─ Update Order.status accordingly                                  │
│                                                                          │
│  9. Mark DeliveryWebhookLog as processed                                │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### 3. Admin Status Mapping Configuration

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    STATUS MAPPING UI FLOW                                │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Admin Dashboard → Delivery Companies → [Company] → Status Mapping      │
│                                                                          │
│  ┌───────────────────────────────────────────────────────────────────┐  │
│  │ Status Mapping for: Ozone Express                                  │  │
│  │                                                                     │  │
│  │ Company Status          →     Our Status                           │  │
│  │ ─────────────────────────────────────────────────────────────────  │  │
│  │ ⚪ PICKED_UP            →     [PICKED_UP          ▼]              │  │
│  │ ⚪ IN_HUB               →     [AT_SORTING_CENTER  ▼]              │  │
│  │ ⚪ OUT_FOR_DELIVERY     →     [OUT_FOR_DELIVERY   ▼]              │  │
│  │ ⚪ DELIVERED            →     [DELIVERED          ▼] [Terminal ✓] │  │
│  │ ⚪ RETURNED_TO_SENDER   →     [RETURNED_TO_SENDER ▼] [Terminal ✓] │  │
│  │                                                                     │  │
│  │ [Save Mappings]                                                    │  │
│  └───────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  The dropdown shows all InternalDeliveryStatus options                  │
│  Multiple company statuses can map to the same internal status          │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Query Patterns & Performance

### 1. Delivery List Page Query

```typescript
// Get delivery orders with efficient joins
async function getDeliveryOrders(input: {
  warehouseId?: number
  internalStatus?: InternalDeliveryStatus[]
  companyId?: number
  search?: string
  page: number
  pageSize: number
}) {
  return prisma.deliveryOrder.findMany({
    where: {
      warehouseId: input.warehouseId,
      currentInternalStatus: input.internalStatus
        ? { in: input.internalStatus }
        : undefined,
      companyId: input.companyId,
      OR: input.search
        ? [
            { trackingNumber: { contains: input.search, mode: "insensitive" } },
            { recipientName: { contains: input.search, mode: "insensitive" } },
            { recipientPhone: { contains: input.search } },
            { order: { orderNumber: { contains: input.search } } },
          ]
        : undefined,
    },
    include: {
      order: {
        include: {
          seller: {
            select: { firstName: true, lastName: true, storeName: true },
          },
          orderItems: {
            include: {
              productVariantAssignment: {
                include: { product: true, productVariant: true },
              },
            },
          },
        },
      },
      company: { select: { name: true, code: true, logo: true } },
      currentExternalStatus: true,
      _count: { select: { statusHistory: true } },
    },
    orderBy: { updatedAt: "desc" },
    skip: (input.page - 1) * input.pageSize,
    take: input.pageSize,
  })
}
```

### 2. Required Indexes (Already in schema above)

```prisma
// DeliveryOrder indexes
@@index([companyId, currentInternalStatus])      // Filter by company + status
@@index([warehouseId, currentInternalStatus])    // Filter by warehouse + status
@@index([trackingNumber])                        // Webhook lookup
@@index([currentInternalStatus, createdAt])      // Status list with date sort

// DeliveryStatusHistory indexes
@@index([deliveryOrderId, createdAt])            // History timeline
@@index([newInternalStatus])                     // Analytics by status

// DeliveryCompanyStatus indexes
@@index([companyId, isActive])                   // Get active statuses per company

// DeliveryStatusMapping indexes
@@index([internalStatus])                        // Find all mappings to internal status
```

### 3. Dashboard Statistics Query

```typescript
// Delivery statistics for dashboard widgets
async function getDeliveryStats(warehouseId?: number) {
  const counts = await prisma.deliveryOrder.groupBy({
    by: ["currentInternalStatus"],
    where: { warehouseId },
    _count: true,
  })

  // Convert to object for easy access
  return Object.fromEntries(
    counts.map((c) => [c.currentInternalStatus, c._count])
  )
}
```

---

## Implementation Phases

### Phase 1: Schema & Database (Week 1)

1. **Create Migrations**

   - Add new enums (`InternalDeliveryStatus`, `DeliveryStatusSource`)
   - Add new models (`DeliveryCompanyStatus`, `DeliveryStatusMapping`, `DeliveryOrder`, `DeliveryStatusHistory`, `DeliveryWebhookLog`)
   - Update existing models (`Order`, `DeliveryCompany`, `Warehouse`, `User`)
   - Update `OrderStatus` enum

2. **Seed Default Data**
   - Create default Ozone statuses (based on current API)
   - Create default status mappings for Ozone

### Phase 2: Status Import & Mapping UI (Week 2)

1. **Admin Pages**
   - `/admin/delivery-companies/[id]/statuses` - View imported statuses
   - `/admin/delivery-companies/[id]/mappings` - Configure status mappings
2. **Import Scripts**
   - `scripts/import-delivery-company-statuses.ts` - Generic importer
   - Company-specific implementations (Ozone first)

### Phase 3: Delivery List UI (Week 2-3)

1. **Pages Structure**

   ```
   /dashboards/admin/delivery/
   /dashboards/warehouse/delivery/
   /dashboards/seller/delivery/  (read-only)
   ```

2. **Components**

   - `DeliveryListTable` - Main data table with filters
   - `DeliveryStatusBadge` - Color-coded status display
   - `DeliveryTimeline` - Status history visualization
   - `DeliveryOrderSheet` - Detail view slide-over

3. **Filters**
   - By internal status (multi-select)
   - By delivery company
   - By date range
   - By warehouse
   - Search (tracking number, customer name, phone)

### Phase 4: Order Transition Logic (Week 3)

1. **Server Actions**

   - `sendToDelivery(orderIds: number[])` - Create DeliveryOrder records
   - `returnFromDelivery(deliveryOrderIds: string[])` - Handle returns
   - `updateDeliveryStatus(deliveryOrderId: string, status: InternalDeliveryStatus)` - Manual update

2. **Validation**
   - Ensure warehouse has delivery company
   - Ensure status mappings exist
   - Validate order status transitions

### Phase 5: Webhook Integration (Week 4)

1. **Webhook Endpoints**

   - `POST /api/webhooks/delivery/[companyCode]`
   - Signature validation
   - Payload parsing per company

2. **Status Sync Logic**

   - Map external → internal status
   - Update DeliveryOrder
   - Create history entries
   - Update parent Order status for terminal states

3. **Error Handling**
   - Retry logic for failed webhook processing
   - Admin notifications for unmapped statuses
   - Dead letter queue for unprocessable webhooks

### Phase 6: API Polling (Optional, Week 5)

1. **Background Worker**
   - Poll delivery company APIs for updates
   - Batch processing for efficiency
   - Rate limiting per company

---

## UI/UX Specifications

### Delivery List Table Columns

| Column      | Description                      | Sortable | Filterable |
| ----------- | -------------------------------- | -------- | ---------- |
| Tracking #  | Tracking number / Order number   | ✓        | ✓          |
| Customer    | Name + Phone                     | ✓        | ✓          |
| City        | Delivery city                    | ✓        | ✓          |
| Company     | Delivery company logo + name     | ✓        | ✓          |
| Status      | Internal status with color badge | ✓        | ✓          |
| Handed Over | Date/time handed to courier      | ✓        | ✓          |
| Last Update | Time since last status change    | ✓        | -          |
| COD Amount  | Amount to collect                | ✓        | -          |
| Actions     | View details, Update status      | -        | -          |

### Status Color Scheme

```typescript
const STATUS_COLORS: Record<
  InternalDeliveryStatus,
  { bg: string; text: string; icon: string }
> = {
  HANDED_OVER: { bg: "bg-gray-100", text: "text-gray-800", icon: "Package" },
  PICKED_UP: { bg: "bg-blue-100", text: "text-blue-800", icon: "Truck" },
  IN_TRANSIT: { bg: "bg-indigo-100", text: "text-indigo-800", icon: "Route" },
  AT_SORTING_CENTER: {
    bg: "bg-purple-100",
    text: "text-purple-800",
    icon: "Warehouse",
  },
  OUT_FOR_DELIVERY: {
    bg: "bg-amber-100",
    text: "text-amber-800",
    icon: "MapPin",
  },
  DELIVERY_ATTEMPT: {
    bg: "bg-orange-100",
    text: "text-orange-800",
    icon: "AlertCircle",
  },
  DELIVERED: {
    bg: "bg-green-100",
    text: "text-green-800",
    icon: "CheckCircle",
  },
  DELIVERY_FAILED: { bg: "bg-red-100", text: "text-red-800", icon: "XCircle" },
  CUSTOMER_REFUSED: { bg: "bg-red-100", text: "text-red-800", icon: "UserX" },
  RETURNED_TO_SENDER: {
    bg: "bg-rose-100",
    text: "text-rose-800",
    icon: "RotateCcw",
  },
  RETURNED_RECEIVED: {
    bg: "bg-slate-100",
    text: "text-slate-800",
    icon: "PackageCheck",
  },
  ON_HOLD: { bg: "bg-yellow-100", text: "text-yellow-800", icon: "Pause" },
  LOST: { bg: "bg-black", text: "text-white", icon: "PackageX" },
}
```

### Delivery Order Detail Sheet

```
┌─────────────────────────────────────────────────────────────────────┐
│  Tracking: TRK-2025-001234                              [Close X]  │
├─────────────────────────────────────────────────────────────────────┤
│                                                                      │
│  Status: [🟢 OUT_FOR_DELIVERY]                                      │
│                                                                      │
│  ┌─ Order Info ───────────────────────────────────────────────────┐ │
│  │ Order #: ORD-2025-0001                                         │ │
│  │ Seller: @store_name                                            │ │
│  │ Items: 2 products (3 items total)                              │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                      │
│  ┌─ Delivery Info ────────────────────────────────────────────────┐ │
│  │ Company: [Logo] Ozone Express                                  │ │
│  │ Warehouse: Casablanca Main                                     │ │
│  │ Handed Over: Jan 10, 2026 at 09:30 AM                         │ │
│  │ Est. Delivery: Jan 12, 2026                                    │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                      │
│  ┌─ Customer ─────────────────────────────────────────────────────┐ │
│  │ Name: Ahmed Ben Ali                                            │ │
│  │ Phone: +212 612 345 678                                        │ │
│  │ Address: 123 Main Street, Casablanca                           │ │
│  │ COD Amount: 450.00 MAD                                         │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                      │
│  ┌─ Status Timeline ──────────────────────────────────────────────┐ │
│  │ ● OUT_FOR_DELIVERY        Today 08:15      [Ozone: DELIVERING] │ │
│  │ │                                                              │ │
│  │ ○ AT_SORTING_CENTER       Yesterday 18:30  [Ozone: IN_HUB]    │ │
│  │ │                                                              │ │
│  │ ○ PICKED_UP               Yesterday 14:00  [Ozone: PICKED_UP] │ │
│  │ │                                                              │ │
│  │ ○ HANDED_OVER             Jan 10, 09:30    [System]           │ │
│  └────────────────────────────────────────────────────────────────┘ │
│                                                                      │
│  [Mark as Delivered] [Report Issue] [Track on Company Site]         │
│                                                                      │
└─────────────────────────────────────────────────────────────────────┘
```

---

## Permission Matrix

| Action                          | Admin  | Warehouse        | Seller        |
| ------------------------------- | ------ | ---------------- | ------------- |
| View delivery list              | ✅ All | ✅ Own warehouse | ✅ Own orders |
| Send orders to delivery         | ✅     | ✅               | ❌            |
| Update delivery status (manual) | ✅     | ✅               | ❌            |
| Configure status mappings       | ✅     | ❌               | ❌            |
| Import company statuses         | ✅     | ❌               | ❌            |
| View webhook logs               | ✅     | ❌               | ❌            |
| Mark as returned                | ✅     | ✅               | ❌            |
| View delivery statistics        | ✅ All | ✅ Own warehouse | ❌            |

---

## Migration Strategy

### Step 1: Pre-Migration Analysis

```sql
-- Check existing orders in PROCESSING status
SELECT COUNT(*) FROM "Order" WHERE status = 'PROCESSING';

-- These orders will remain in PROCESSING until explicitly moved to IN_DELIVERY
```

### Step 2: Schema Migration

```sql
-- 1. Add new status values to OrderStatus enum
ALTER TYPE "OrderStatus" ADD VALUE 'IN_DELIVERY';
ALTER TYPE "OrderStatus" ADD VALUE 'COMPLETED';
ALTER TYPE "OrderStatus" ADD VALUE 'RETURNED';
ALTER TYPE "OrderStatus" ADD VALUE 'CANCELLED';

-- 2. Create InternalDeliveryStatus enum
CREATE TYPE "InternalDeliveryStatus" AS ENUM (
  'HANDED_OVER', 'PICKED_UP', 'IN_TRANSIT', 'AT_SORTING_CENTER',
  'OUT_FOR_DELIVERY', 'DELIVERY_ATTEMPT', 'DELIVERED',
  'DELIVERY_FAILED', 'CUSTOMER_REFUSED', 'RETURNED_TO_SENDER',
  'RETURNED_RECEIVED', 'ON_HOLD', 'LOST'
);

-- 3. Create DeliveryStatusSource enum
CREATE TYPE "DeliveryStatusSource" AS ENUM (
  'WEBHOOK', 'API_POLL', 'MANUAL', 'SYSTEM'
);

-- 4. Create new tables (see schema above)
```

### Step 3: Seed Ozone Statuses

```typescript
// scripts/seed-ozone-statuses.ts
const ozoneStatuses = [
  { code: "PICKED_UP", name: "Picked Up", isTerminal: false },
  { code: "IN_HUB", name: "At Hub", isTerminal: false },
  { code: "OUT_FOR_DELIVERY", name: "Out for Delivery", isTerminal: false },
  { code: "DELIVERED", name: "Delivered", isTerminal: true, isSuccess: true },
  {
    code: "RETURNED_TO_SENDER",
    name: "Returned",
    isTerminal: true,
    isFailure: true,
  },
]

// Default mappings
const defaultMappings = [
  { external: "PICKED_UP", internal: "PICKED_UP" },
  { external: "IN_HUB", internal: "AT_SORTING_CENTER" },
  { external: "OUT_FOR_DELIVERY", internal: "OUT_FOR_DELIVERY" },
  { external: "DELIVERED", internal: "DELIVERED" },
  { external: "RETURNED_TO_SENDER", internal: "RETURNED_TO_SENDER" },
]
```

---

## Technical Considerations

### 1. Webhook Security

```typescript
// Verify webhook signature per company
function verifyWebhookSignature(
  companyCode: string,
  payload: string,
  signature: string,
  secret: string
): boolean {
  const expectedSignature = crypto
    .createHmac("sha256", secret)
    .update(payload)
    .digest("hex")

  return crypto.timingSafeEqual(
    Buffer.from(signature),
    Buffer.from(expectedSignature)
  )
}
```

### 2. Idempotency

```typescript
// Prevent duplicate status updates
async function processStatusUpdate(
  deliveryOrderId: string,
  newStatus: InternalDeliveryStatus
) {
  const existing = await prisma.deliveryOrder.findUnique({
    where: { id: deliveryOrderId },
    select: { currentInternalStatus: true },
  })

  // Skip if status hasn't changed
  if (existing?.currentInternalStatus === newStatus) {
    return { updated: false, reason: "Status unchanged" }
  }

  // ... proceed with update
}
```

### 3. Bulk Operations

```typescript
// Efficient bulk send to delivery
async function sendToDelivery(orderIds: number[]) {
  const orders = await prisma.order.findMany({
    where: {
      id: { in: orderIds },
      status: "PROCESSING",
    },
    include: {
      fulfillmentWarehouse: { include: { deliveryCompany: true } },
      customer: true,
      deliveryFee: true,
    },
  })

  // Group by delivery company for batch API calls
  const byCompany = groupBy(
    orders,
    (o) => o.fulfillmentWarehouse.deliveryCompanyId
  )

  // Process each company batch
  for (const [companyId, companyOrders] of Object.entries(byCompany)) {
    await createDeliveryOrdersBatch(Number(companyId), companyOrders)
  }
}
```

---

## Summary

This architecture provides:

1. **Flexibility**: Admin can map any delivery company's statuses to our unified statuses
2. **Scalability**: Designed for 10+ delivery companies with efficient indexes
3. **Auditability**: Complete status history with raw webhook data
4. **Real-time Updates**: Webhook integration for instant status sync
5. **User Experience**: Unified status view regardless of delivery company
6. **Data Integrity**: Snapshots of critical data prevent data loss

### Key Design Decisions

| Decision                       | Rationale                                        |
| ------------------------------ | ------------------------------------------------ |
| Separate `DeliveryOrder` table | Isolates delivery tracking from order management |
| Many-to-one status mapping     | Allows flexible grouping of similar statuses     |
| Full webhook logging           | Essential for debugging integration issues       |
| Status history table           | Complete audit trail for disputes/analysis       |
| Recipient data snapshot        | Preserves delivery info even if order changes    |

### Next Steps

1. Review this document with the team
2. Finalize internal status list based on business needs
3. Get Ozone API documentation for webhook format
4. Begin Phase 1 implementation (schema migration)
