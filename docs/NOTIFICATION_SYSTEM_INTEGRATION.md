# Notification System Integration

## Overview

This document describes the **General-Purpose Notification Service** for the affiliate platform. The service is built in Go and handles all types of app notifications through Web Push, with a roadmap to multi-channel support (email, SMS, etc.).

> **Note**: All notifications are now centralized in the Go notification service. The platform no longer uses `StockRequestNotification` in the database - all notification logic is handled by the notification service.

## Current State

### ✅ Notification Service (Go) — Fully Operational

The standalone Go notification service is **fully implemented and tested**:

| Component  | Status      | Description                                   |
| ---------- | ----------- | --------------------------------------------- |
| REST API   | ✅ Running  | chi-based HTTP server on port 8080            |
| PostgreSQL | ✅ Running  | Stores subscriptions, notifications, attempts |
| Redis      | ✅ Running  | Asynq job queue for async delivery            |
| Worker     | ✅ Running  | Background job processor for Web Push         |
| HMAC Auth  | ✅ Tested   | Service-to-service authentication             |
| Docker     | ✅ Deployed | All services containerized                    |

## Service Architecture

```
┌─────────────────────────────────────────────────────────────────────────┐
│                    Notification Service (Docker)                         │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│   ┌─────────────┐         ┌──────────┐         ┌─────────────┐          │
│   │   API       │────────▶│  Redis   │────────▶│   Worker    │          │
│   │  (chi)      │         │  (asynq) │         │  (delivery) │          │
│   │  :8080      │         │  :6381   │         │             │          │
│   └─────────────┘         └──────────┘         └─────────────┘          │
│         │                                             │                  │
│         ▼                                             ▼                  │
│   ┌──────────────┐                            ┌──────────────┐          │
│   │   Postgres   │◀───────────────────────────│   WebPush    │          │
│   │   :5434      │                            │   Sender     │          │
│   └──────────────┘                            └──────────────┘          │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

## Supported Notification Types

The notification service is **general-purpose** and supports any notification type. The `type` field is a string that you define:

### Implemented Types

| Category | Event Type               | Trigger                   | Recipients                 |
| -------- | ------------------------ | ------------------------- | -------------------------- |
| Orders   | `ORDER.NEW_ORDER`        | New order created         | Warehouse manager + Admins |
| Orders   | `ORDER.ORDER_CONFIRMED`  | Order confirmed           | Warehouse manager          |
| Orders   | `ORDER.ORDER_PROCESSING` | Order moves to processing | Admins                     |

### Planned Types

| Category | Event Type                    | Use Case              |
| -------- | ----------------------------- | --------------------- |
| Stock    | `STOCK.LOW_STOCK`             | Stock below threshold |
| Stock    | `STOCK.OUT_OF_STOCK`          | Stock depleted        |
| Stock    | `STOCK.STOCK_REQUEST_CREATED` | New stock request     |
| Delivery | `DELIVERY.PARCEL_DELIVERED`   | Delivery completed    |
| System   | `SYSTEM.ANNOUNCEMENT`         | System announcement   |

---

## API Reference

| Endpoint                         | Method | Auth   | Description                 |
| -------------------------------- | ------ | ------ | --------------------------- |
| `/healthz`                       | GET    | Public | Health check with DB status |
| `/metrics`                       | GET    | Public | Prometheus metrics          |
| `/v1/push/public-key`            | GET    | Public | Get VAPID public key        |
| `/v1/subscriptions`              | POST   | HMAC   | Register device for push    |
| `/v1/subscriptions/:id`          | DELETE | HMAC   | Unregister device           |
| `/v1/notifications`              | POST   | HMAC   | Send notification           |
| `/v1/notifications/:id`          | GET    | HMAC   | Get notification status     |
| `/v1/notifications/:id/attempts` | GET    | HMAC   | List delivery attempts      |

#### Database Schema (Notification Service)

```sql
-- Device subscriptions (Web Push)
device_subscriptions (
  id, user_id, endpoint, p256dh, auth,
  device_id, user_agent, locale, timezone,
  is_active, created_at, updated_at
)

-- Notification records
notifications (
  id, idempotency_key, type, title, body,
  icon, url, locale, data, status,
  dedupe_key, ttl_seconds, priority, created_at
)

-- Recipients per notification
notification_recipients (notification_id, user_id)

-- Delivery tracking
notification_attempts (
  id, notification_id, subscription_id, user_id,
  status, http_status, latency_ms, error,
  retry_count, pruned, created_at
)
```

### Affiliate Platform (Next.js) — ✅ Integrated

The platform is now integrated with the notification service:

| Component           | Status         | Location                                     |
| ------------------- | -------------- | -------------------------------------------- |
| TypeScript SDK      | ✅ Complete    | `src/lib/notifications/`                     |
| Order Notifications | ✅ Implemented | `notifyNewOrder()`, `notifyOrderConfirmed()` |
| HMAC Authentication | ✅ Working     | Auto-generated from env vars                 |
| Email Notifications | ✅ Working     | Using Resend via `src/lib/mail.ts`           |

#### Using the Notification SDK

```typescript
// Import from the notifications library
import { notifyNewOrder } from "@/lib/notifications"

// After creating an order
await notifyNewOrder({
  orderId: order.id,
  orderNumber: order.orderNumber,
  sellerId: order.sellerId,
  warehouseId: order.fulfillmentWarehouseId,
  totalPrice: order.totalPrice,
  totalItems: 5,
  sellerStoreName: "My Store",
})
```

#### Environment Variables

Add to `.env`:

```bash
NOTIFICATION_SERVICE_URL="http://localhost:8080"
NOTIFICATION_SERVICE_HMAC_SECRET="your-hmac-secret-key"
```

---

## Running the Notification Service

### Prerequisites

- Docker and Docker Compose installed
- Ports 8080, 5434, 6381 available

### Quick Start

```bash
cd notification-service

# Start all services (postgres, redis, api, worker)
docker compose up -d

# Verify services are running
docker compose ps

# Check health
curl http://localhost:8080/healthz

# Run integration tests
./scripts/integration-test.sh
```

### Service URLs

| Service  | URL                   | Description           |
| -------- | --------------------- | --------------------- |
| API      | http://localhost:8080 | Notification REST API |
| Postgres | localhost:5434        | Database              |
| Redis    | localhost:6381        | Job queue             |

---

## Integration Architecture

### Target State

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                          Affiliate Platform (Next.js)                        │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│   ┌────────────────┐    ┌────────────────┐    ┌────────────────────────┐   │
│   │   Frontend     │    │  Server Actions │    │  Notification SDK      │   │
│   │   (Browser)    │    │  (Node.js)     │    │  (TypeScript)          │   │
│   │                │    │                 │    │                        │   │
│   │  - Service     │    │  Stock Request  │───▶│  sendNotification()   │   │
│   │    Worker      │    │  Order Actions  │    │  registerPush()       │   │
│   │  - Push Sub    │    │  User Actions   │    │  unregisterPush()     │   │
│   └────────────────┘    └────────────────┘    └────────────────────────┘   │
│          │                                               │                  │
│          │ Web Push                                      │ HMAC Auth        │
│          ▼                                               ▼                  │
│   ┌─────────────────────────────────────────────────────────────────────┐  │
│   │                     Notification Service (Go)                        │  │
│   └─────────────────────────────────────────────────────────────────────┘  │
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## What Needs to Be Done

### ✅ Phase 6: TypeScript SDK & Server Integration (COMPLETED)

The TypeScript SDK is now implemented in `src/lib/notifications/`:

| File              | Purpose                                 |
| ----------------- | --------------------------------------- |
| `client.ts`       | Core HTTP client with HMAC auth         |
| `types.ts`        | Notification categories and event types |
| `order-events.ts` | Order-specific notification functions   |
| `index.ts`        | Re-exports all public APIs              |

#### Integrated Actions

- ✅ `createOrder()` in `dashboards/admin/orders/new/_lib/actions.ts`
- ✅ `syncOfflineOrder()` in `dashboards/warehouse/pos/_lib/sync-actions.ts`

### Phase 7: Frontend Push Subscription (Next Step)

Implement browser-side Web Push subscription:

#### 7.1 Implement Service Worker

Update `public/sw.js` to handle push events:

```javascript
self.addEventListener("push", function (event) {
  const data = event.data?.json() || {}
  const options = {
    body: data.body,
    icon: data.icon || "/icons/icon-192x192.png",
    badge: "/icons/icon-72x72.png",
    data: { url: data.url, notification_id: data.notification_id },
    tag: data.notification_id,
  }
  event.waitUntil(self.registration.showNotification(data.title, options))
})

self.addEventListener("notificationclick", function (event) {
  event.notification.close()
  const url = event.notification.data?.url || "/"
  event.waitUntil(clients.openWindow(url))
})
```

#### 7.2 Create Push Registration Component

```typescript
// src/components/push-notification-manager.tsx
"use client"

import { useEffect } from "react"
import { useSession } from "next-auth/react"

export function PushNotificationManager() {
  const { data: session } = useSession()

  useEffect(() => {
    if (!session?.user?.id) return

    async function registerPush() {
      if (!("serviceWorker" in navigator) || !("PushManager" in window)) {
        return
      }

      // Get VAPID public key from notification service
      const response = await fetch("/api/notifications/vapid-key")
      const { publicKey } = await response.json()

      // Subscribe to push
      const registration = await navigator.serviceWorker.ready
      const subscription = await registration.pushManager.subscribe({
        userVisibleOnly: true,
        applicationServerKey: publicKey,
      })

      // Send subscription to notification service
      await fetch("/api/notifications/subscribe", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          userId: session.user.id,
          subscription,
        }),
      })
    }

    registerPush()
  }, [session?.user?.id])

  return null
}
```

### Phase 8: Additional Notification Events

Add more notification triggers:

| Action                          | Notification                  |
| ------------------------------- | ----------------------------- | ------------------ |
| `updateOrder()` when confirming | `notifyOrderConfirmed()`      |
| `sendToProcessing()`            | `notifyOrderProcessing()`     |
| Low stock detected              | `notifyLowStock()`            |
| Stock request created           | `notifyStockRequestCreated()` |
| `STOCK_UNAVAILABLE`             | `STOCK_REQUEST.UNAVAILABLE`   | Requester + Admins |

---

### Phase 8: Notification Templates (i18n)

Implement localized templates in the Go service:

```
internal/templates/
├── locales/
│   ├── en.json
│   ├── ar.json
│   └── fr.json
└── renderer.go
```

Example template structure:

```json
{
  "STOCK_REQUEST.NEW_REQUEST": {
    "title": "New Stock Request",
    "body": "Request {{.requestNumber}} from {{.warehouseName}} ({{.totalItems}} items)"
  },
  "STOCK_REQUEST.APPROVED": {
    "title": "Request Approved",
    "body": "Your request {{.requestNumber}} has been approved"
  }
}
```

---

### Phase 9: User Preferences UI

#### 9.1 Settings Page Enhancement

Add notification preferences to user settings:

```typescript
// src/app/(dashboard)/settings/notifications/page.tsx

interface NotificationPreferences {
  pushEnabled: boolean
  emailEnabled: boolean
  categories: {
    stockRequests: boolean
    orders: boolean
    system: boolean
  }
}
```

#### 9.2 Preference Sync

When preferences change:

1. Update `User.notifications` in Prisma
2. If push disabled → call `DELETE /v1/subscriptions`
3. If push enabled → re-register subscription

---

### Phase 10: Real-time In-App Updates

#### 10.1 WebSocket/SSE Integration

For real-time in-app notification updates:

```typescript
// Option A: Server-Sent Events
// Option B: WebSocket via Socket.io
// Option C: Polling with SWR/React Query
```

#### 10.2 Notification Bell Component

```typescript
// src/components/notifications/notification-bell.tsx
export function NotificationBell() {
  const { data: unreadCount } = useUnreadNotificationCount();
  const { data: notifications } = useRecentNotifications();

  return (
    <Popover>
      <PopoverTrigger>
        <Bell />
        {unreadCount > 0 && <Badge>{unreadCount}</Badge>}
      </PopoverTrigger>
      <PopoverContent>
        <NotificationList notifications={notifications} />
      </PopoverContent>
    </Popover>
  );
}
```

---

## Environment Configuration

### Notification Service (.env)

```bash
# Database
DATABASE_URL=postgres://user:pass@localhost:5432/notifications

# Redis (for Asynq queue)
REDIS_ADDR=localhost:6379

# VAPID Keys (generate once, keep forever)
VAPID_PUBLIC_KEY=BEl62iUY...
VAPID_PRIVATE_KEY=8YNJbg...

# HMAC Secret (shared with Next.js app)
HMAC_SECRET=your-super-secret-key

# Optional
LOG_LEVEL=info
```

### Affiliate Platform (.env.local)

```bash
# Notification Service
NOTIFICATION_SERVICE_URL=http://localhost:8080
NOTIFICATION_HMAC_SECRET=your-super-secret-key  # Same as service

# VAPID Public Key (for client-side)
NEXT_PUBLIC_VAPID_PUBLIC_KEY=BEl62iUY...
```

---

## Deployment Considerations

### Docker Compose (Development)

```yaml
version: "3.8"
services:
  # Existing affiliate platform services...

  notification-api:
    build: ../notification-service
    ports:
      - "8080:8080"
    environment:
      - DATABASE_URL=postgres://...
      - REDIS_ADDR=redis:6379
    depends_on:
      - notification-postgres
      - redis

  notification-worker:
    build: ../notification-service
    command: ["/app/worker"]
    environment:
      - DATABASE_URL=postgres://...
      - REDIS_ADDR=redis:6379
    depends_on:
      - notification-postgres
      - redis

  notification-postgres:
    image: postgres:15
    volumes:
      - notification_data:/var/lib/postgresql/data

  redis:
    image: redis:7-alpine
```

### Production

1. **Kubernetes**: Deploy API and Worker as separate deployments
2. **Scale**: Workers can scale horizontally
3. **Redis**: Use managed Redis (e.g., AWS ElastiCache)
4. **Database**: Separate Postgres instance or shared with proper isolation

---

## Testing Checklist

### Unit Tests

- [ ] SDK HMAC signature generation
- [ ] Service Worker push handling
- [ ] Notification type mapping

### Integration Tests

- [ ] Register subscription flow
- [ ] Send notification flow
- [ ] Delivery attempt tracking

### E2E Tests

- [ ] Full flow: Action → Push → Browser notification
- [ ] Permission handling (granted/denied)
- [ ] Offline/online scenarios

---

## Implementation Priority

| Priority  | Task                      | Effort   | Impact         |
| --------- | ------------------------- | -------- | -------------- |
| 🔴 High   | TypeScript SDK            | 2-3 days | Foundation     |
| 🔴 High   | Service Worker            | 1 day    | Enable push    |
| 🔴 High   | Stock Request integration | 2-3 days | First use case |
| 🟡 Medium | User preferences UI       | 2 days   | User control   |
| 🟡 Medium | i18n templates            | 2-3 days | Localization   |
| 🟢 Low    | Notification bell UI      | 1-2 days | UX polish      |
| 🟢 Low    | Real-time updates         | 2-3 days | Enhanced UX    |

---

## Security Considerations

1. **HMAC Authentication**: All producer calls use HMAC-SHA256 signatures
2. **HTTPS Only**: Push endpoints require HTTPS
3. **Subscription Validation**: Endpoints must be valid push service URLs
4. **Rate Limiting**: Apply per-user limits on subscription endpoints
5. **Clock Skew**: 5-minute tolerance on timestamp validation

---

## Monitoring & Observability

### Metrics (Prometheus)

- `http_requests_total{method, path, status}` - API traffic
- `notifications_sent_total{type}` - Notifications by type
- `push_subscriptions_total{user_id}` - Active subscriptions
- `notification_deliveries_total{status, type}` - Delivery outcomes
- `notification_latency_ms` - Delivery latency histogram

### Logging

- Structured JSON logs (zap)
- Correlation IDs for tracing
- Error context with stack traces

---

## References

- [Notification Service README](/home/khalidechchahid/Work/nourdine/notification-service/README.md)
- [Implementation Tasks](/home/khalidechchahid/Work/nourdine/notification-service/tasks.md)
- [Phase Completion Reports](/home/khalidechchahid/Work/nourdine/notification-service/) (PHASE1-5_COMPLETION.md)
- [Stock Request Notification System](./STOCK_REQUEST_NOTIFICATION_SYSTEM.md)
- [Web Push Standard](https://developer.mozilla.org/en-US/docs/Web/API/Push_API)
- [VAPID Specification](https://datatracker.ietf.org/doc/html/rfc8292)
