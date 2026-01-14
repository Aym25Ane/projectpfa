# Delivery Personnel System Architecture Decision

## Context

We are implementing an internal delivery system for our multi-warehouse e-commerce platform. Delivery personnel will handle orders in the same city as their assigned warehouse, enabling reduced delivery fees compared to external delivery companies (like Ozone Express).

**Key Constraint:** This is an internal delivery system only - no external clients.

---

## Options Analysis

### Option A: PWA Dashboard Route (`/delivery-personnel`)

Extend the existing Next.js dashboard with a dedicated delivery personnel section.

```
src/app/[lang]/(dashboard-layout)/dashboards/delivery/
├── page.tsx                    # Dashboard home
├── orders/
│   ├── page.tsx               # Assigned deliveries list
│   └── [id]/page.tsx          # Delivery details + actions
├── scan/page.tsx              # Barcode scanner
├── history/page.tsx           # Completed deliveries
└── _components/
    ├── delivery-map.tsx
    ├── barcode-scanner.tsx
    └── status-updater.tsx
```

**Pros:**

- ✅ **Zero additional infrastructure** - Uses existing Next.js + Prisma + Auth.js stack
- ✅ **Shared codebase** - Reuse components, hooks, utilities, types
- ✅ **Server Actions work natively** - No API wrapping needed
- ✅ **Same authentication system** - RBAC already in place
- ✅ **Faster development** - 2-3 weeks vs 6-8 weeks for native
- ✅ **PWA capabilities cover all needs:**
  - Camera access for barcode scanning (via `navigator.mediaDevices`)
  - Geolocation for tracking
  - Push notifications (via service worker)
  - Offline support (already have service worker)
  - Home screen installation
- ✅ **Single deployment** - No app store approvals/updates
- ✅ **Real-time sync** - Same database, instant updates

**Cons:**

- ❌ No native-level performance (minimal impact for this use case)
- ❌ Push notifications require HTTPS + service worker setup (already have this)
- ❌ Camera/GPS drain battery faster than native (negligible for delivery workflow)

---

### Option B: React Native Mobile App

Build a separate mobile application for delivery personnel.

**Pros:**

- ✅ Native performance and feel
- ✅ Better background location tracking
- ✅ Native push notifications
- ✅ Offline-first architecture is easier

**Cons:**

- ❌ **Requires API layer** - Must wrap server actions in `/api` routes or build separate backend
- ❌ **Duplicate authentication** - Need to handle tokens, refresh, etc.
- ❌ **Double maintenance** - Two codebases to update
- ❌ **App store deployment** - Review times, update delays
- ❌ **Different tech stack** - React Native ≠ Next.js patterns
- ❌ **Longer development time** - 6-8 weeks minimum
- ❌ **Separate deployment pipeline** - CI/CD for mobile
- ❌ **Device compatibility issues** - Android/iOS fragmentation

---

## Recommendation: **Option A - PWA Dashboard Route**

For an **internal-only delivery system**, the PWA approach is the clear winner.

### Why PWA is Right for This Use Case

1. **Internal Users Only**

   - No public app store presence needed
   - Can mandate device requirements (modern browser)
   - Can provide direct installation instructions
   - Users are employees, not random customers

2. **Simple Workflow**

   - View assigned orders
   - Navigate to address
   - Scan barcode on delivery
   - Update status (delivered/returned/failed)
   - Collect payment (if COD)

   This workflow doesn't require native capabilities beyond what PWA provides.

3. **PWA Capabilities Are Sufficient**

   | Feature            | PWA Support        | Native Needed? |
   | ------------------ | ------------------ | -------------- |
   | Barcode scanning   | ✅ Camera API      | No             |
   | GPS/Navigation     | ✅ Geolocation API | No             |
   | Push notifications | ✅ Web Push        | No             |
   | Offline mode       | ✅ Service Worker  | No             |
   | Home screen icon   | ✅ manifest.json   | No             |
   | Background sync    | ✅ Service Worker  | No             |

4. **Cost-Benefit Analysis**

   | Factor           | PWA          | React Native     |
   | ---------------- | ------------ | ---------------- |
   | Development time | 2-3 weeks    | 6-8 weeks        |
   | Maintenance cost | Low (shared) | High (separate)  |
   | Infrastructure   | None         | API layer needed |
   | Updates          | Instant      | App store delay  |
   | Learning curve   | None         | React Native     |

---

## Implementation Plan

### Phase 1: Database Schema (1-2 days)

```prisma
// Add to schema.prisma

model DeliveryPersonnel {
  id                String   @id @default(cuid())
  userId            String   @unique
  user              User     @relation(fields: [userId], references: [id])
  warehouseId       String
  warehouse         Warehouse @relation(fields: [warehouseId], references: [id])
  isActive          Boolean  @default(true)
  vehicleType       VehicleType @default(MOTORCYCLE)
  phoneNumber       String?
  currentLatitude   Float?
  currentLongitude  Float?
  lastLocationUpdate DateTime?
  createdAt         DateTime @default(now())
  updatedAt         DateTime @updatedAt

  deliveries        InternalDelivery[]
}

model InternalDelivery {
  id                    String   @id @default(cuid())
  orderId               Int      @unique
  order                 Order    @relation(fields: [orderId], references: [id])
  deliveryPersonnelId   String?
  deliveryPersonnel     DeliveryPersonnel? @relation(fields: [deliveryPersonnelId], references: [id])
  status                InternalDeliveryStatus @default(PENDING_ASSIGNMENT)
  assignedAt            DateTime?
  pickedUpAt            DateTime?
  deliveredAt           DateTime?
  failedAt              DateTime?
  failureReason         String?
  customerSignature     String?  // Base64 or URL
  deliveryPhoto         String?  // Proof of delivery
  notes                 String?
  attempts              Int      @default(0)
  createdAt             DateTime @default(now())
  updatedAt             DateTime @updatedAt
}

enum VehicleType {
  MOTORCYCLE
  CAR
  BICYCLE
  ON_FOOT
}

// Update existing enum
enum InternalDeliveryStatus {
  PENDING_ASSIGNMENT    // Waiting to be assigned to delivery person
  ASSIGNED              // Assigned but not picked up
  PICKED_UP             // Delivery person has the package
  IN_TRANSIT            // On the way to customer
  DELIVERED             // Successfully delivered
  FAILED                // Delivery failed (customer not available, etc.)
  RETURNED              // Returned to warehouse
}
```

### Phase 2: RBAC Setup (1 day)

Add `DELIVERY_PERSONNEL` role with permissions:

- `delivery:view-assigned` - View own assigned deliveries
- `delivery:update-status` - Update delivery status
- `delivery:scan-barcode` - Scan package barcodes
- `delivery:view-history` - View own delivery history

### Phase 3: Dashboard Routes (1 week)

```
/dashboards/delivery/
├── page.tsx                    # Today's deliveries overview
├── orders/
│   ├── page.tsx               # List of assigned orders
│   └── [id]/
│       ├── page.tsx           # Order details
│       └── deliver/page.tsx   # Delivery confirmation screen
├── scan/page.tsx              # Barcode scanner
├── history/page.tsx           # Completed deliveries
└── profile/page.tsx           # Profile & settings
```

### Phase 4: Key Components (1 week)

```tsx
// Barcode Scanner Component
"use client"

import { useEffect, useRef, useState } from "react"
import { BrowserMultiFormatReader } from "@zxing/library"

export function BarcodeScanner({ onScan }: { onScan: (code: string) => void }) {
  const videoRef = useRef<HTMLVideoElement>(null)
  const [error, setError] = useState<string | null>(null)

  useEffect(() => {
    const codeReader = new BrowserMultiFormatReader()

    codeReader.decodeFromVideoDevice(
      null, // Use default camera
      videoRef.current!,
      (result, err) => {
        if (result) {
          onScan(result.getText())
        }
      }
    )

    return () => codeReader.reset()
  }, [onScan])

  return (
    <div className="relative aspect-square w-full max-w-sm mx-auto">
      <video ref={videoRef} className="w-full h-full object-cover rounded-lg" />
      <div className="absolute inset-0 border-2 border-primary/50 rounded-lg" />
      {/* Scanning overlay */}
      <div className="absolute inset-x-0 top-1/2 h-0.5 bg-primary animate-pulse" />
    </div>
  )
}
```

```tsx
// Delivery Status Updater
"use client"

import { useState } from "react"

import { updateDeliveryStatus } from "../_lib/actions"

export function DeliveryStatusUpdater({ deliveryId }: { deliveryId: string }) {
  const [isPending, startTransition] = useTransition()

  const handleStatusUpdate = (status: InternalDeliveryStatus) => {
    startTransition(async () => {
      await updateDeliveryStatus({ deliveryId, status })
    })
  }

  return (
    <div className="grid grid-cols-2 gap-4">
      <Button
        size="lg"
        onClick={() => handleStatusUpdate("DELIVERED")}
        className="h-20"
      >
        <CheckCircle className="mr-2 h-6 w-6" />
        Delivered
      </Button>
      <Button
        size="lg"
        variant="destructive"
        onClick={() => handleStatusUpdate("FAILED")}
        className="h-20"
      >
        <XCircle className="mr-2 h-6 w-6" />
        Failed
      </Button>
    </div>
  )
}
```

### Phase 5: PWA Enhancements (2-3 days)

Update `manifest.json` for delivery-specific features:

```json
{
  "name": "NourHijab Delivery",
  "short_name": "NH Delivery",
  "start_url": "/ar/dashboards/delivery",
  "display": "standalone",
  "orientation": "portrait",
  "theme_color": "#000000",
  "background_color": "#ffffff",
  "icons": [
    {
      "src": "/icons/delivery-192.png",
      "sizes": "192x192",
      "type": "image/png"
    },
    {
      "src": "/icons/delivery-512.png",
      "sizes": "512x512",
      "type": "image/png"
    }
  ],
  "shortcuts": [
    {
      "name": "Scan Package",
      "url": "/ar/dashboards/delivery/scan",
      "icons": [{ "src": "/icons/scan.png", "sizes": "96x96" }]
    },
    {
      "name": "My Deliveries",
      "url": "/ar/dashboards/delivery/orders",
      "icons": [{ "src": "/icons/list.png", "sizes": "96x96" }]
    }
  ]
}
```

---

## Order Flow Integration

```
┌─────────────────────────────────────────────────────────────────┐
│                        ORDER LIFECYCLE                          │
├─────────────────────────────────────────────────────────────────┤
│                                                                 │
│  PENDING → CONFIRMED → PROCESSING → IN_DELIVERY → COMPLETED    │
│                              │                                  │
│                              ▼                                  │
│                    ┌─────────────────┐                         │
│                    │ Delivery Route  │                         │
│                    │   Decision      │                         │
│                    └────────┬────────┘                         │
│                             │                                   │
│              ┌──────────────┴──────────────┐                   │
│              ▼                              ▼                   │
│     ┌─────────────────┐           ┌─────────────────┐         │
│     │ Same City as    │           │ Different City  │         │
│     │ Warehouse?      │           │ or No Internal  │         │
│     │                 │           │ Delivery        │         │
│     └────────┬────────┘           └────────┬────────┘         │
│              │ YES                          │ NO               │
│              ▼                              ▼                   │
│     ┌─────────────────┐           ┌─────────────────┐         │
│     │ INTERNAL        │           │ EXTERNAL        │         │
│     │ DELIVERY        │           │ (Ozone, etc.)   │         │
│     │ - Reduced fee   │           │ - Standard fee  │         │
│     │ - Own personnel │           │ - API call      │         │
│     └─────────────────┘           └─────────────────┘         │
│                                                                 │
└─────────────────────────────────────────────────────────────────┘
```

---

## Security Considerations

1. **Role-Based Access**

   - Delivery personnel can ONLY see orders assigned to them
   - Cannot access admin, seller, or warehouse dashboards
   - Limited to delivery-specific actions

2. **Location Privacy**

   - Location only tracked during active delivery hours
   - Delivery person can toggle tracking on/off
   - Location data retained for 30 days only

3. **Order Data**
   - Only expose necessary customer info (name, phone, address)
   - Hide financial details from delivery view
   - No access to other orders in the system

---

## Conclusion

**Go with the PWA approach.** It provides:

- ✅ Fastest time to market (2-3 weeks)
- ✅ Zero additional infrastructure
- ✅ Full feature coverage for the use case
- ✅ Seamless integration with existing system
- ✅ Single codebase to maintain
- ✅ Instant updates without app store delays

The React Native option would only make sense if:

- You needed background location tracking for hours (not needed here)
- You had external users who expect app store apps (not the case)
- You needed native-level animations/performance (overkill for this workflow)

For an internal delivery team doing a simple pickup → deliver → confirm workflow, PWA is the pragmatic engineering choice.

---

## Next Steps

1. [ ] Finalize schema changes with team
2. [ ] Create migration for delivery personnel tables
3. [ ] Add RBAC permissions for delivery role
4. [ ] Build delivery dashboard routes
5. [ ] Implement barcode scanner component
6. [ ] Add delivery assignment logic in admin dashboard
7. [ ] Test PWA installation on Android/iOS devices
8. [ ] Deploy and onboard first delivery personnel
