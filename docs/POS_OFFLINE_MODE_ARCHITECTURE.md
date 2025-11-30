# POS Offline Mode Architecture & Implementation Plan

## Executive Summary

This document outlines a comprehensive plan to implement offline-first capabilities for the warehouse POS system. The architecture follows industry best practices for Progressive Web Apps (PWAs), ensuring the POS remains fully functional without network connectivity while maintaining data integrity through robust sync mechanisms.

---

## Table of Contents

1. [Current State Analysis](#current-state-analysis)
2. [Architecture Overview](#architecture-overview)
3. [Implementation Phases](#implementation-phases)
4. [Technical Specifications](#technical-specifications)
5. [Data Flow & Sync Strategy](#data-flow--sync-strategy)
6. [File Structure](#file-structure)
7. [Performance Considerations](#performance-considerations)
8. [Error Handling & Conflict Resolution](#error-handling--conflict-resolution)
9. [Testing Strategy](#testing-strategy)
10. [Rollback Plan](#rollback-plan)

---

## Current State Analysis

### Existing PWA Foundation ✅

- **next-pwa v5.6.0** already configured in `next.config.mjs`
- Service worker registration is handled on the client via `ServiceWorkerRegister` so the PWA boots even inside the App Router tree
- Basic service worker with workbox runtime caching for:
  - Google Fonts (CacheFirst, 365 days)
  - UploadThing images (StaleWhileRevalidate, 7 days)
  - Static assets (images, JS, CSS, fonts)
- Fallback offline page at `/[lang]/offline/page.tsx`
- Manifest file configured (`public/manifest.json`)
- Offline fallback access is tied to an `ma-offline-access` flag that is synced to `localStorage` after a successful NextAuth session so that only authenticated operators can view the secure POS shortcuts while offline.

> **Dev testing tip:** set both `ENABLE_PWA_DEV=true` (build-time) and `NEXT_PUBLIC_ENABLE_PWA_DEV=true` (client-side) in `.env.local` to allow the service worker to compile and register while running `pnpm dev`.

### POS Current Architecture

```
pos/
├── types.ts                    # Full TypeScript definitions
├── _components/
│   ├── pos-interface.tsx       # Main orchestrator
│   ├── product-browser.tsx     # Grid-based product selection
│   ├── shopping-cart.tsx       # Cart with localStorage persistence ✅
│   ├── customer-form.tsx       # Customer data collection
│   └── order-ticket.tsx        # Receipt generation
├── _hooks/
│   ├── use-cart.ts            # Already uses localStorage ✅
│   └── use-pos-order.ts       # Server action wrapper
└── _lib/
    ├── actions.ts             # Server actions (requires network)
    └── queries.ts             # Database queries (requires network)
```

### Key Findings

1. **Cart persistence already exists** via localStorage
2. **No service worker customization** for POS-specific routes
3. **Server actions require network** - no offline queue
4. **No IndexedDB usage** for structured offline data
5. **No background sync** implementation

---

## Architecture Overview

### Offline-First Design Principles

```
┌─────────────────────────────────────────────────────────────────┐
│                        POS Interface                             │
├─────────────────────────────────────────────────────────────────┤
│                                                                  │
│   ┌──────────────┐    ┌──────────────┐    ┌──────────────┐     │
│   │   Product    │    │    Cart      │    │    Order     │     │
│   │   Browser    │    │   Manager    │    │   Creator    │     │
│   └──────┬───────┘    └──────┬───────┘    └──────┬───────┘     │
│          │                   │                   │              │
│   ┌──────▼───────────────────▼───────────────────▼──────┐      │
│   │              Offline Data Layer (New)                │      │
│   │  ┌─────────────────────────────────────────────────┐ │      │
│   │  │  IndexedDB Store                                │ │      │
│   │  │  • products    • customers    • pending_orders  │ │      │
│   │  │  • categories  • sync_queue   • offline_meta    │ │      │
│   │  └─────────────────────────────────────────────────┘ │      │
│   └──────────────────────────┬──────────────────────────┘      │
│                              │                                  │
│   ┌──────────────────────────▼──────────────────────────┐      │
│   │           Sync Manager (Background Sync)             │      │
│   └──────────────────────────┬──────────────────────────┘      │
│                              │                                  │
└──────────────────────────────┼──────────────────────────────────┘
                               │
                    ┌──────────▼──────────┐
                    │   Service Worker    │
                    │   (Enhanced PWA)    │
                    └──────────┬──────────┘
                               │
                    ┌──────────▼──────────┐
                    │   Server Actions    │
                    │   (When Online)     │
                    └─────────────────────┘
```

### Core Components

| Component           | Technology                       | Purpose                              |
| ------------------- | -------------------------------- | ------------------------------------ |
| **Offline Store**   | IndexedDB (via Dexie.js)         | Persistent structured data           |
| **Sync Queue**      | IndexedDB + Background Sync API  | Pending operations                   |
| **Service Worker**  | Workbox (enhanced)               | Caching, offline fallback, sync      |
| **State Manager**   | React hooks + Context            | Runtime state with offline awareness |
| **Network Monitor** | Navigator.onLine + custom events | Connectivity detection               |

---

## Implementation Phases

### Phase 1: Foundation (Days 1-2)

**Goal**: Set up IndexedDB schema and offline infrastructure

1. Install and configure Dexie.js for IndexedDB
2. Create offline database schema
3. Implement network status detection hook
4. Create offline context provider
5. Update service worker configuration for POS routes

### Phase 2: Data Sync Layer (Days 3-4)

**Goal**: Implement product catalog caching and sync

1. Create product sync service
2. Implement initial data download on POS page load
3. Set up incremental sync with timestamps
4. Add category caching
5. Create sync status indicators

### Phase 3: Offline Operations (Days 5-6)

**Goal**: Enable full offline functionality

1. Refactor ProductBrowser to use cached data
2. Update QRScanner for offline barcode lookup
3. Implement offline order creation with pending queue
4. Add customer data caching
5. Create offline receipt generation

### Phase 4: Background Sync (Days 7-8)

**Goal**: Robust sync when coming back online

1. Implement Background Sync API registration
2. Create order sync handler in service worker
3. Add conflict resolution logic
4. Implement retry strategies with exponential backoff
5. Add sync failure notifications

### Phase 5: Polish & Testing (Days 9-10)

**Goal**: UX refinement and comprehensive testing

1. Add offline mode indicators in UI
2. Implement data freshness warnings
3. Add manual sync triggers
4. Comprehensive offline testing
5. Performance optimization

---

## Technical Specifications

### 1. IndexedDB Schema (Dexie.js)

```typescript
// src/lib/offline/pos-database.ts

import Dexie, { Table } from "dexie"

export interface OfflineProduct {
  id: number
  name: string
  code: string
  images: string[]
  posPrice: number
  wareHousePrice: number
  categoryId: number
  status: string
  variants: OfflineVariant[]
  lastSynced: number // timestamp
}

export interface OfflineVariant {
  assignmentId: number
  variantId: number
  sku: string
  colorId?: number
  colorName?: string
  colorHex?: string
  sizeId?: number
  sizeName?: string
  customTypeId?: number
  customTypeName?: string
  customValue?: string
  warehouseStockId: number
  quantity: number
  reservedQuantity: number
  barcodes: string[]
}

export interface OfflineCategory {
  id: number
  name: string
  slug: string
}

export interface OfflineCustomer {
  id?: number
  phone: string
  name?: string
  orderCount?: number
  lastSynced: number
}

export interface PendingOrder {
  id: string // UUID for local identification
  createdAt: number
  customer: {
    id?: number
    phone: string
    name?: string
  }
  items: Array<{
    productId: number
    productVariantAssignmentId: number
    warehouseStockId: number
    quantity: number
    price: number
    productName: string
    variantName: string
  }>
  totalPrice: number
  paymentMethod: string
  status: "pending" | "syncing" | "synced" | "failed"
  syncAttempts: number
  lastSyncAttempt?: number
  serverOrderId?: string // Set after successful sync
  error?: string
}

export interface SyncMeta {
  key: string
  value: string | number
}

export class POSOfflineDatabase extends Dexie {
  products!: Table<OfflineProduct>
  categories!: Table<OfflineCategory>
  customers!: Table<OfflineCustomer>
  pendingOrders!: Table<PendingOrder>
  syncMeta!: Table<SyncMeta>

  constructor() {
    super("POSOfflineDB")

    this.version(1).stores({
      products: "id, categoryId, code, status, lastSynced",
      categories: "id, name",
      customers: "phone, id",
      pendingOrders: "id, status, createdAt",
      syncMeta: "key",
    })
  }
}

export const posDb = new POSOfflineDatabase()
```

### 2. Network Status Hook

```typescript
// src/hooks/use-network-status.ts

"use client"

import * as React from "react"

export interface NetworkStatus {
  isOnline: boolean
  effectiveType?: "slow-2g" | "2g" | "3g" | "4g"
  downlink?: number
  rtt?: number
  saveData?: boolean
}

export function useNetworkStatus(): NetworkStatus {
  const [status, setStatus] = React.useState<NetworkStatus>({
    isOnline: typeof navigator !== "undefined" ? navigator.onLine : true,
  })

  React.useEffect(() => {
    const updateStatus = () => {
      const connection = (navigator as any).connection

      setStatus({
        isOnline: navigator.onLine,
        effectiveType: connection?.effectiveType,
        downlink: connection?.downlink,
        rtt: connection?.rtt,
        saveData: connection?.saveData,
      })
    }

    window.addEventListener("online", updateStatus)
    window.addEventListener("offline", updateStatus)

    const connection = (navigator as any).connection
    if (connection) {
      connection.addEventListener("change", updateStatus)
    }

    updateStatus()

    return () => {
      window.removeEventListener("online", updateStatus)
      window.removeEventListener("offline", updateStatus)
      if (connection) {
        connection.removeEventListener("change", updateStatus)
      }
    }
  }, [])

  return status
}
```

### 3. Offline Context Provider

```typescript
// src/contexts/offline-context.tsx

"use client"

import * as React from "react"
import { useNetworkStatus } from "@/hooks/use-network-status"
import { posDb } from "@/lib/offline/pos-database"

interface OfflineContextValue {
  isOnline: boolean
  isOfflineReady: boolean
  isSyncing: boolean
  lastSyncTime: Date | null
  pendingOrdersCount: number
  syncProducts: () => Promise<void>
  syncOrders: () => Promise<void>
  forceSync: () => Promise<void>
}

const OfflineContext = React.createContext<OfflineContextValue | null>(null)

export function OfflineProvider({ children }: { children: React.ReactNode }) {
  const { isOnline } = useNetworkStatus()
  const [isOfflineReady, setIsOfflineReady] = React.useState(false)
  const [isSyncing, setIsSyncing] = React.useState(false)
  const [lastSyncTime, setLastSyncTime] = React.useState<Date | null>(null)
  const [pendingOrdersCount, setPendingOrdersCount] = React.useState(0)

  // Implementation details...

  return (
    <OfflineContext.Provider value={{
      isOnline,
      isOfflineReady,
      isSyncing,
      lastSyncTime,
      pendingOrdersCount,
      syncProducts: async () => {},
      syncOrders: async () => {},
      forceSync: async () => {},
    }}>
      {children}
    </OfflineContext.Provider>
  )
}

export function useOffline() {
  const context = React.useContext(OfflineContext)
  if (!context) {
    throw new Error('useOffline must be used within OfflineProvider')
  }
  return context
}
```

### 4. Enhanced Service Worker Configuration

```javascript
// next.config.mjs (updated runtimeCaching)

const posOfflineCaching = [
  // POS page shell - cache the main POS page
  {
    urlPattern: /\/[a-z]{2}\/dashboards\/warehouse\/pos$/i,
    handler: "NetworkFirst",
    options: {
      cacheName: "pos-page-cache",
      networkTimeoutSeconds: 3,
      expiration: {
        maxEntries: 5,
        maxAgeSeconds: 60 * 60 * 24 * 7, // 7 days
      },
      cacheableResponse: {
        statuses: [0, 200],
      },
    },
  },
  // POS API routes for product data
  {
    urlPattern: /\/api\/pos\/.*$/i,
    handler: "NetworkFirst",
    options: {
      cacheName: "pos-api-cache",
      networkTimeoutSeconds: 5,
      expiration: {
        maxEntries: 100,
        maxAgeSeconds: 60 * 60, // 1 hour
      },
      cacheableResponse: {
        statuses: [0, 200],
      },
    },
  },
  // Product images used in POS
  {
    urlPattern: /\/pos-images\/.*$/i,
    handler: "CacheFirst",
    options: {
      cacheName: "pos-images-cache",
      expiration: {
        maxEntries: 500,
        maxAgeSeconds: 60 * 60 * 24 * 30, // 30 days
      },
    },
  },
]
```

### 5. Sync Service

```typescript
// src/lib/offline/sync-service.ts

import { OfflineProduct, PendingOrder, posDb } from "./pos-database"

export class POSSyncService {
  private static instance: POSSyncService
  private syncInProgress = false

  static getInstance(): POSSyncService {
    if (!POSSyncService.instance) {
      POSSyncService.instance = new POSSyncService()
    }
    return POSSyncService.instance
  }

  async syncProducts(warehouseId: number): Promise<{
    success: boolean
    count: number
    error?: string
  }> {
    if (this.syncInProgress) {
      return { success: false, count: 0, error: "Sync already in progress" }
    }

    try {
      this.syncInProgress = true

      // Get last sync timestamp
      const lastSync = await posDb.syncMeta.get("products_last_sync")
      const lastSyncTime = lastSync ? Number(lastSync.value) : 0

      // Fetch products from server (new API endpoint needed)
      const response = await fetch(`/api/pos/sync/products`, {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          warehouseId,
          since: lastSyncTime,
        }),
      })

      if (!response.ok) {
        throw new Error("Failed to fetch products")
      }

      const { products, timestamp } = await response.json()

      // Bulk upsert products
      await posDb.products.bulkPut(
        products.map((p: any) => ({
          ...p,
          lastSynced: timestamp,
        }))
      )

      // Update sync timestamp
      await posDb.syncMeta.put({
        key: "products_last_sync",
        value: timestamp,
      })

      return { success: true, count: products.length }
    } catch (error) {
      console.error("Product sync failed:", error)
      return {
        success: false,
        count: 0,
        error: error instanceof Error ? error.message : "Sync failed",
      }
    } finally {
      this.syncInProgress = false
    }
  }

  async syncPendingOrders(): Promise<{
    synced: number
    failed: number
    errors: string[]
  }> {
    const result = { synced: 0, failed: 0, errors: [] as string[] }

    const pendingOrders = await posDb.pendingOrders
      .where("status")
      .equals("pending")
      .toArray()

    for (const order of pendingOrders) {
      try {
        // Update status to syncing
        await posDb.pendingOrders.update(order.id, {
          status: "syncing",
          lastSyncAttempt: Date.now(),
        })

        // Send to server
        const response = await fetch("/api/pos/orders", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify(order),
        })

        if (!response.ok) {
          throw new Error(await response.text())
        }

        const { orderId, orderNumber } = await response.json()

        // Mark as synced
        await posDb.pendingOrders.update(order.id, {
          status: "synced",
          serverOrderId: orderId,
        })

        result.synced++
      } catch (error) {
        const errorMsg =
          error instanceof Error ? error.message : "Unknown error"

        await posDb.pendingOrders.update(order.id, {
          status: "failed",
          syncAttempts: order.syncAttempts + 1,
          error: errorMsg,
        })

        result.failed++
        result.errors.push(`Order ${order.id}: ${errorMsg}`)
      }
    }

    return result
  }

  async getOfflineProducts(params: {
    search?: string
    categoryId?: number
    limit?: number
  }): Promise<OfflineProduct[]> {
    let query = posDb.products.where("status").equals("AVAILABLE")

    if (params.categoryId) {
      query = posDb.products.where({
        status: "AVAILABLE",
        categoryId: params.categoryId,
      })
    }

    let products = await query.toArray()

    if (params.search) {
      const searchLower = params.search.toLowerCase()
      products = products.filter(
        (p) =>
          p.name.toLowerCase().includes(searchLower) ||
          p.code.toLowerCase().includes(searchLower)
      )
    }

    if (params.limit) {
      products = products.slice(0, params.limit)
    }

    return products
  }

  async lookupBarcode(barcode: string): Promise<{
    product: OfflineProduct
    variant: OfflineProduct["variants"][0]
  } | null> {
    const products = await posDb.products.toArray()

    for (const product of products) {
      for (const variant of product.variants) {
        if (variant.barcodes.includes(barcode)) {
          return { product, variant }
        }
      }
    }

    return null
  }

  async createOfflineOrder(
    order: Omit<PendingOrder, "id" | "createdAt" | "status" | "syncAttempts">
  ): Promise<string> {
    const id = crypto.randomUUID()

    await posDb.pendingOrders.add({
      ...order,
      id,
      createdAt: Date.now(),
      status: "pending",
      syncAttempts: 0,
    })

    // Update local stock quantities
    for (const item of order.items) {
      const product = await posDb.products.get(item.productId)
      if (product) {
        const variants = product.variants.map((v) =>
          v.warehouseStockId === item.warehouseStockId
            ? { ...v, quantity: v.quantity - item.quantity }
            : v
        )
        await posDb.products.update(item.productId, { variants })
      }
    }

    // Trigger background sync if online
    if (navigator.onLine && "serviceWorker" in navigator) {
      const registration = await navigator.serviceWorker.ready
      if ("sync" in registration) {
        await (registration as any).sync.register("sync-pos-orders")
      }
    }

    return id
  }
}

export const syncService = POSSyncService.getInstance()
```

---

## Data Flow & Sync Strategy

### Initial Load Flow (Online)

```
┌─────────────┐    ┌──────────────┐    ┌─────────────┐
│  POS Page   │───▶│ Sync Service │───▶│   Server    │
│   Loads     │    │              │    │             │
└─────────────┘    └──────────────┘    └─────────────┘
                          │
                          ▼
                   ┌──────────────┐
                   │  IndexedDB   │
                   │  (Products,  │
                   │  Categories) │
                   └──────────────┘
```

### Offline Operation Flow

```
User Action              Local Processing              Pending Queue
     │                         │                           │
     │  Scan/Select Product    │                           │
     ├────────────────────────▶│                           │
     │                         │ Query IndexedDB           │
     │                         │──────────────────┐        │
     │                         │                  ▼        │
     │                         │           ┌──────────┐    │
     │                         │           │ Offline  │    │
     │                         │           │ Products │    │
     │                         │           └──────────┘    │
     │◀────────────────────────│                           │
     │     Return Product      │                           │
     │                         │                           │
     │  Create Order           │                           │
     ├────────────────────────▶│                           │
     │                         │ Store Pending Order       │
     │                         │──────────────────────────▶│
     │                         │                           │
     │                         │ Update Local Stock        │
     │◀────────────────────────│                           │
     │  Show Receipt           │                           │
```

### Background Sync Flow (When Online)

```
┌────────────────┐     ┌──────────────────┐     ┌────────────┐
│ Service Worker │────▶│  Sync Service    │────▶│   Server   │
│ (sync event)   │     │                  │     │            │
└────────────────┘     └──────────────────┘     └────────────┘
                              │                       │
                              │◀──────────────────────│
                              │   Order Created       │
                              │                       │
                              ▼
                       ┌──────────────┐
                       │  IndexedDB   │
                       │  Update      │
                       │  Order Status│
                       └──────────────┘
```

---

## File Structure

```
src/
├── lib/
│   └── offline/
│       ├── pos-database.ts         # IndexedDB schema (Dexie)
│       ├── sync-service.ts         # Sync logic
│       ├── background-sync.ts      # Background sync handlers
│       └── index.ts                # Exports
│
├── hooks/
│   ├── use-network-status.ts       # Network connectivity hook
│   ├── use-offline-products.ts     # Cached product queries
│   └── use-pending-orders.ts       # Pending order management
│
├── contexts/
│   └── offline-context.tsx         # Offline state provider
│
├── app/
│   ├── api/
│   │   └── pos/
│   │       ├── sync/
│   │       │   └── products/
│   │       │       └── route.ts    # Product sync endpoint
│   │       └── orders/
│   │           └── route.ts        # Order creation endpoint
│   │
│   └── [lang]/(dashboard-layout)/dashboards/warehouse/pos/
│       ├── _components/
│       │   ├── offline-status-bar.tsx    # Connection indicator
│       │   ├── sync-indicator.tsx        # Sync progress
│       │   └── pending-orders-badge.tsx  # Queue counter
│       ├── _hooks/
│       │   ├── use-cart.ts              # Updated for offline
│       │   └── use-pos-order.ts         # Updated for offline
│       └── _lib/
│           ├── actions.ts               # Server actions
│           ├── queries.ts               # Database queries
│           └── offline-actions.ts       # Offline operations
│
└── worker/
    └── pos-sync-worker.ts          # Custom sync logic for SW
```

---

## Performance Considerations

### Data Size Estimates

| Data Type      | Est. Records | Est. Size/Record | Total     |
| -------------- | ------------ | ---------------- | --------- |
| Products       | 500-2000     | ~2KB             | 1-4MB     |
| Variants       | 2000-8000    | ~500B            | 1-4MB     |
| Categories     | 20-50        | ~200B            | ~10KB     |
| Pending Orders | 0-50         | ~5KB             | ~250KB    |
| **Total**      |              |                  | **2-8MB** |

### Optimization Strategies

1. **Incremental Sync**

   - Only fetch products updated since last sync
   - Use server timestamps for change detection

2. **Image Optimization**

   - Pre-cache only thumbnail images
   - Full images loaded on-demand
   - Use WebP format where supported

3. **Lazy Loading**

   - Load product catalog in chunks
   - Paginate initial sync (100 products/batch)

4. **Index Optimization**

   - IndexedDB indexes on frequently queried fields
   - Compound indexes for complex queries

5. **Memory Management**
   - Limit in-memory product cache size
   - Use cursor-based iteration for large datasets

---

## Error Handling & Conflict Resolution

### Sync Conflict Scenarios

| Scenario                      | Detection                        | Resolution                          |
| ----------------------------- | -------------------------------- | ----------------------------------- |
| Stock changed while offline   | Compare local vs server quantity | Use server value, notify user       |
| Product deleted while offline | 404 on sync attempt              | Remove from local, notify user      |
| Price changed while offline   | Compare on order sync            | Flag for review, use original price |
| Duplicate order submission    | Server returns existing order    | Link to existing, mark as synced    |

### Retry Strategy

```typescript
const RETRY_CONFIG = {
  maxAttempts: 5,
  baseDelay: 1000, // 1 second
  maxDelay: 60000, // 1 minute
  backoffMultiplier: 2, // Exponential backoff
}

function calculateDelay(attempt: number): number {
  const delay =
    RETRY_CONFIG.baseDelay *
    Math.pow(RETRY_CONFIG.backoffMultiplier, attempt - 1)
  return Math.min(delay, RETRY_CONFIG.maxDelay)
}
```

### User Notifications

| Event          | Notification Type | Action                                   |
| -------------- | ----------------- | ---------------------------------------- |
| Going offline  | Toast (info)      | "You're offline. Data saved locally."    |
| Coming online  | Toast (success)   | "Back online. Syncing..."                |
| Sync complete  | Toast (success)   | "X orders synced successfully"           |
| Sync failed    | Toast (error)     | "Sync failed. Will retry automatically." |
| Stock conflict | Dialog (warning)  | User chooses: proceed or cancel          |

---

## Testing Strategy

### Unit Tests

- IndexedDB operations (mock Dexie)
- Sync service logic
- Offline/online state transitions

### Integration Tests

- Full sync cycle (products + orders)
- Background sync triggering
- Conflict resolution flows

### E2E Tests (Playwright)

- Offline mode simulation
- Cart persistence across reloads
- Order creation while offline
- Sync verification when online

### Manual Testing Checklist

- [ ] Initial product sync completes
- [ ] Products display when offline
- [ ] QR scan works offline
- [ ] Cart persists across offline sessions
- [ ] Order created offline
- [ ] Receipt prints offline
- [ ] Orders sync when online
- [ ] Stock updates reflect after sync
- [ ] Conflict resolution works
- [ ] Clear data and re-sync works

---

## Rollback Plan

If issues arise post-deployment:

1. **Feature Flag**: Wrap offline features in feature flag
2. **Disable Background Sync**: Comment out sync registration
3. **Clear IndexedDB**: Provide admin button to clear offline data
4. **Revert to Online-Only**: Fall back to server actions only

---

## Dependencies to Add

```json
{
  "dependencies": {
    "dexie": "^4.0.10",
    "dexie-react-hooks": "^1.1.7"
  }
}
```

---

## API Endpoints Required

| Endpoint                   | Method | Purpose                          |
| -------------------------- | ------ | -------------------------------- |
| `/api/pos/sync/products`   | POST   | Fetch products for offline cache |
| `/api/pos/sync/categories` | GET    | Fetch categories                 |
| `/api/pos/sync/customers`  | POST   | Search/sync customers            |
| `/api/pos/orders`          | POST   | Create order (online or sync)    |
| `/api/pos/orders/batch`    | POST   | Batch order sync                 |

---

## Timeline Summary

| Phase     | Duration    | Deliverables                             |
| --------- | ----------- | ---------------------------------------- |
| Phase 1   | 2 days      | IndexedDB schema, network hook, context  |
| Phase 2   | 2 days      | Product sync, category cache, indicators |
| Phase 3   | 2 days      | Offline operations, order queue          |
| Phase 4   | 2 days      | Background sync, conflict resolution     |
| Phase 5   | 2 days      | Polish, testing, documentation           |
| **Total** | **10 days** | Full offline POS capability              |

---

## Next Steps

1. **Review and approve this plan**
2. **Install Dexie.js dependency**
3. **Begin Phase 1 implementation**
4. **Set up test environment with network throttling**

---

_Document Version: 1.0_
_Last Updated: November 29, 2025_
_Author: GitHub Copilot_
