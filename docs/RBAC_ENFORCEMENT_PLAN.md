# RBAC Enforcement Plan — Full Application Coverage

> **Goal:** Protect every page and every server action across all dashboards so that access is fully controlled by the admin via the dynamic RBAC system.

---

## Table of Contents

1. [Current State Audit](#1-current-state-audit)
2. [Architecture Overview](#2-architecture-overview)
3. [Existing Infrastructure (Already Built)](#3-existing-infrastructure-already-built)
4. [Permission Map (Complete)](#4-permission-map-complete)
5. [Phase 1 — Server Actions Protection](#phase-1--server-actions-protection)
6. [Phase 2 — Page-Level Protection](#phase-2--page-level-protection)
7. [Phase 3 — Client-Side UI Gating](#phase-3--client-side-ui-gating)
8. [Phase 4 — API Routes Protection](#phase-4--api-routes-protection)
9. [Phase 5 — Shared Component Actions](#phase-5--shared-component-actions)
10. [Phase 6 — Seed & Migration](#phase-6--seed--migration)
11. [Implementation Patterns](#implementation-patterns)
12. [Checklist](#checklist)

---

## 1) Current State Audit

### Coverage Summary

| Layer                                            | Total | Protected | Unprotected | Coverage  |
| ------------------------------------------------ | :---: | :-------: | :---------: | :-------: |
| **Dashboard Pages**                              |  116  |    13     |     103     | **11.2%** |
| **Server Actions** (dedicated `src/actions/`)    |  11   |     1     |     10      |  **9%**   |
| **Server Actions** (inline `_lib/actions.ts`)    |  68   |     2     |     66      |  **3%**   |
| **Shared Component Actions** (`src/components/`) |  13   |     0     |     13      |  **0%**   |

### What IS Protected

| Item                                  | How                                                    | Permission                                |
| ------------------------------------- | ------------------------------------------------------ | ----------------------------------------- |
| Admin layout                          | `hasPermission` in layout.tsx                          | `dashboard:admin:access`                  |
| Seller layout                         | `hasPermission` in layout.tsx                          | `dashboard:seller:access`                 |
| Warehouse layout                      | `hasPermission` in layout.tsx                          | `dashboard:warehouse:access`              |
| Navigation sidebar                    | `useFilteredNavigation` + `navigationPermissions` maps | Various                                   |
| RBAC roles actions                    | `requirePermission` in every action                    | `roles:manage`, `users:assign-role`       |
| WhatsApp actions                      | `hasPermission` inline                                 | `dashboard:admin:access`                  |
| Admin/Seller/Warehouse profile pages  | `hasPermission` in page                                | `dashboard:*:access`                      |
| Admin/Seller/Warehouse settings pages | `hasPermission` in page                                | `dashboard:*:access`                      |
| Seller team pages                     | `hasPermission` in page                                | `dashboard:seller:access` + `team:manage` |
| Warehouse operational-settings        | `hasPermission` in page                                | `dashboard:warehouse:access`              |

### What is NOT Protected

- **95 out of 98 server action files** can be called directly without any permission check
- **103 out of 116 pages** have no page-level RBAC guard
- **All shared component actions** (POS, cash, customers, stock exports, tickets) have zero checks
- **No in-page action buttons** use `<PermissionGate>` (the component exists but is unused)

### Critical Risk Areas

1. **Admin orders** — create, update, cancel orders with no permission check
2. **Admin products** — create, edit, delete products unprotected
3. **Stock management** — transfers, movements, adjustments unprotected
4. **User management** — view/manage users (the actions file has no RBAC)
5. **Delivery management** — all delivery actions unprotected
6. **Warehouse POS** — full POS operations with no permission check
7. **Cash management** — cash operations (open, close, adjust) unprotected
8. **Purchases & Returns** — financial operations unprotected
9. **Withdrawals** — seller benefit withdrawals unprotected

---

## 2) Architecture Overview

The app uses a **3-layer defense** model:

```
┌─────────────────────────────────────────────────┐
│  Layer 1: Middleware (Edge Runtime)              │
│  → Authentication only (no RBAC - can't use DB) │
│  → Redirects unauthenticated users to /sign-in  │
├─────────────────────────────────────────────────┤
│  Layer 2: Layout (Node Runtime)                  │
│  → Dashboard-level access gate                   │
│  → Loads permissions into PermissionProvider     │
│  → Already done for admin/seller/warehouse       │
├─────────────────────────────────────────────────┤
│  Layer 3: Page + Actions (Node Runtime)          │
│  → Page-level permission checks                  │
│  → Server action permission enforcement          │
│  → Client-side UI gating via <PermissionGate>    │
│  → ⚠️ THIS IS WHERE THE GAPS ARE                │
└─────────────────────────────────────────────────┘
```

---

## 3) Existing Infrastructure (Already Built)

All the tooling needed to enforce RBAC already exists. We only need to **use it** consistently.

### Server-Side Tools

| Tool                          | Location                                  | Purpose                                                              |
| ----------------------------- | ----------------------------------------- | -------------------------------------------------------------------- |
| `requirePermission(perm)`     | `src/lib/authorize.ts`                    | Throws 403 if user lacks permission. **Use in every server action.** |
| `requireAuth()`               | `src/lib/authorize.ts`                    | Throws if unauthenticated. Returns session.                          |
| `hasPermission(userId, perm)` | `src/lib/rbac.ts`                         | Boolean check. Use in pages for conditional rendering.               |
| `getUserPermissions(userId)`  | `src/lib/rbac.ts`                         | Returns `Set<string>` of all user perms. Used by layouts.            |
| `ServerPermissionGate`        | `src/components/auth/permission-gate.tsx` | Server component for conditional rendering with permissions array.   |

### Client-Side Tools

| Tool                      | Location                                  | Purpose                                                                               |
| ------------------------- | ----------------------------------------- | ------------------------------------------------------------------------------------- |
| `PermissionProvider`      | `src/contexts/permission-context.tsx`     | Context provider — already mounted in all 3 dashboard layouts.                        |
| `usePermissions()`        | `src/contexts/permission-context.tsx`     | Hook returning `{ permissions, hasPermission, hasAnyPermission, hasAllPermissions }`. |
| `useHasPermission(perm)`  | `src/contexts/permission-context.tsx`     | Shorthand boolean hook.                                                               |
| `PermissionGate`          | `src/components/auth/permission-gate.tsx` | Client component — wraps children, shows only if user has permission.                 |
| `useFilteredNavigation()` | `src/hooks/use-filtered-navigation.ts`    | Filters sidebar nav items by permissions. Already active.                             |

### Permission Naming Convention

```
<module>:<action>

Examples:
  products:view        → Read access to product list
  products:create      → Create new products
  products:update      → Edit existing products
  products:delete      → Delete products
  orders:view          → Read access to order list
  orders:create        → Create new orders
  dashboard:admin:access → Access to admin dashboard
```

---

## 4) Permission Map (Complete)

Below is the complete map of all permissions needed. Permissions already in the seed/database are marked with ✅.

### Dashboard Access

| Permission                   | Module    | Status    |
| ---------------------------- | --------- | --------- |
| `dashboard:admin:access`     | dashboard | ✅ Exists |
| `dashboard:seller:access`    | dashboard | ✅ Exists |
| `dashboard:warehouse:access` | dashboard | ✅ Exists |
| `dashboard:provider:access`  | dashboard | ✅ Exists |

### Products & Inventory

| Permission                | Module           | Status    |
| ------------------------- | ---------------- | --------- |
| `products:view`           | products         | ✅ Exists |
| `products:create`         | products         | ✅ Exists |
| `products:update`         | products         | ✅ Exists |
| `products:delete`         | products         | ✅ Exists |
| `categories:view`         | categories       | ✅ Exists |
| `categories:manage`       | categories       | ✅ Exists |
| `variants:view`           | variants         | ✅ Exists |
| `variants:manage`         | variants         | ✅ Exists |
| `product-variants:view`   | product-variants | ✅ Exists |
| `product-variants:manage` | product-variants | ✅ Exists |
| `inventory:view`          | inventory        | ✅ Exists |

### Purchases & Returns

| Permission         | Module    | Status    |
| ------------------ | --------- | --------- |
| `purchases:view`   | purchases | ✅ Exists |
| `purchases:create` | purchases | ✅ Exists |
| `returns:view`     | returns   | ✅ Exists |
| `returns:create`   | returns   | ✅ Exists |

### Stock

| Permission               | Module          | Status    |
| ------------------------ | --------------- | --------- |
| `stock:view`             | stock           | ✅ Exists |
| `stock:manage`           | stock           | ✅ Exists |
| `stock:transfer`         | stock           | ✅ Exists |
| `warehouse-stock:view`   | warehouse-stock | ✅ Exists |
| `warehouse-stock:manage` | warehouse-stock | ✅ Exists |
| `stock-requests:view`    | stock-requests  | ✅ Exists |
| `stock-requests:create`  | stock-requests  | ✅ Exists |
| `stock-requests:approve` | stock-requests  | ✅ Exists |
| `stock-movements:view`   | stock-movements | ✅ Exists |

### Orders

| Permission      | Module | Status    |
| --------------- | ------ | --------- |
| `orders:view`   | orders | ✅ Exists |
| `orders:create` | orders | ✅ Exists |
| `orders:update` | orders | ✅ Exists |
| `orders:cancel` | orders | ✅ Exists |

### Delivery

| Permission                  | Module             | Status    |
| --------------------------- | ------------------ | --------- |
| `delivery:view`             | delivery           | ✅ Exists |
| `delivery:manage`           | delivery           | ✅ Exists |
| `delivery:approve-requests` | delivery           | ✅ Exists |
| `delivery-companies:view`   | delivery-companies | ✅ Exists |
| `delivery-companies:manage` | delivery-companies | ✅ Exists |
| `delivery-fees:view`        | delivery-fees      | ✅ Exists |
| `delivery-fees:manage`      | delivery-fees      | ✅ Exists |

### Customers & Users

| Permission          | Module    | Status    |
| ------------------- | --------- | --------- |
| `customers:view`    | customers | ✅ Exists |
| `customers:manage`  | customers | ✅ Exists |
| `users:view`        | users     | ✅ Exists |
| `users:manage`      | users     | ✅ Exists |
| `users:assign-role` | users     | ✅ Exists |

### Financial

| Permission           | Module      | Status     |
| -------------------- | ----------- | ---------- |
| `pos:access`         | pos         | ✅ Exists  |
| `commissions:view`   | commissions | ✅ Exists  |
| `withdrawals:view`   | withdrawals | 🆕 **Add** |
| `withdrawals:manage` | withdrawals | 🆕 **Add** |

### Support & Notifications

| Permission           | Module        | Status    |
| -------------------- | ------------- | --------- |
| `support:view`       | support       | ✅ Exists |
| `support:manage`     | support       | ✅ Exists |
| `alerts:view`        | alerts        | ✅ Exists |
| `notifications:view` | notifications | ✅ Exists |

### Management

| Permission          | Module     | Status    |
| ------------------- | ---------- | --------- |
| `roles:manage`      | roles      | ✅ Exists |
| `warehouses:view`   | warehouses | ✅ Exists |
| `warehouses:manage` | warehouses | ✅ Exists |
| `automation:view`   | automation | ✅ Exists |
| `automation:manage` | automation | ✅ Exists |
| `team:manage`       | team       | ✅ Exists |

### Account

| Permission      | Module  | Status    |
| --------------- | ------- | --------- |
| `profile:view`  | account | ✅ Exists |
| `settings:view` | account | ✅ Exists |
| `reports:view`  | reports | ✅ Exists |

### Bon de Livraison (BL)

| Permission  | Module | Status     |
| ----------- | ------ | ---------- |
| `bl:view`   | bl     | 🆕 **Add** |
| `bl:manage` | bl     | 🆕 **Add** |

---

## Phase 1 — Server Actions Protection

> **Priority: CRITICAL** — This is the most important phase. Server actions can be called directly (even without the UI), so every mutating action must check permissions.

### Pattern to Apply

```typescript
// In every server action file:
"use server"

import { requirePermission } from "@/lib/authorize"

export async function createProduct(formData: FormData) {
  await requirePermission("products:create") // ← ADD THIS LINE
  // ... rest of the action
}

export async function updateProduct(id: string, formData: FormData) {
  await requirePermission("products:update") // ← ADD THIS LINE
  // ... rest of the action
}
```

### Admin Dashboard Actions

| File                                                         | Actions                        | Permission                                              |
| ------------------------------------------------------------ | ------------------------------ | ------------------------------------------------------- |
| `admin/products/_lib/actions.ts`                             | create, update, delete product | `products:create`, `products:update`, `products:delete` |
| `admin/products/new/_lib/actions.ts`                         | create product                 | `products:create`                                       |
| `admin/products/[id]/_lib/actions.ts`                        | update/delete product          | `products:update`, `products:delete`                    |
| `admin/products/[id]/edit/_lib/actions.ts`                   | update product                 | `products:update`                                       |
| `admin/products-variants/_lib/actions.ts`                    | manage product variants        | `product-variants:manage`                               |
| `admin/variants/_lib/actions.ts`                             | manage variant types           | `variants:manage`                                       |
| `admin/category/_lib/actions.ts`                             | manage categories              | `categories:manage`                                     |
| `admin/orders/_lib/actions.ts`                               | update/cancel orders           | `orders:update`, `orders:cancel`                        |
| `admin/orders/new/_lib/actions.ts`                           | create order                   | `orders:create`                                         |
| `admin/orders/[id]/edit/_lib/actions.ts`                     | edit order                     | `orders:update`                                         |
| `admin/delivery/_lib/actions.ts`                             | manage delivery                | `delivery:manage`                                       |
| `admin/delivery-companies/_lib/actions.ts`                   | manage companies               | `delivery-companies:manage`                             |
| `admin/delivery-companies/_lib/delivery-actions.ts`          | delivery operations            | `delivery:manage`                                       |
| `admin/delivery-companies/[id]/webhook-logs/_lib/actions.ts` | webhook management             | `delivery-companies:manage`                             |
| `admin/deliveryFee/_lib/actions.ts`                          | manage fees                    | `delivery-fees:manage`                                  |
| `admin/bl/_lib/internal-bl-actions.ts`                       | manage BL                      | `bl:manage`                                             |
| `admin/stock/main/_lib/actions.ts`                           | manage stock                   | `stock:manage`                                          |
| `admin/stock/transfer/_lib/actions.ts`                       | transfer stock                 | `stock:transfer`                                        |
| `admin/returns/_lib/actions.ts`                              | manage returns                 | `returns:create`                                        |
| `admin/returns/new/_lib/actions.ts`                          | create return                  | `returns:create`                                        |
| `admin/purchases/new/_lib/actions.ts`                        | create purchase                | `purchases:create`                                      |
| `admin/users/_lib/actions.ts`                                | manage users                   | `users:manage`                                          |
| `admin/warehouses/_lib/actions.ts`                           | manage warehouses              | `warehouses:manage`                                     |
| `admin/withdrawals/_lib/actions.ts`                          | manage withdrawals             | `withdrawals:manage`                                    |
| `admin/automation/whatsapp-reminders/_lib/actions.ts`        | manage automation              | `automation:manage`                                     |

### Admin Dashboard Queries (Read Actions)

| File                                            | Permission                |
| ----------------------------------------------- | ------------------------- |
| `admin/products/_lib/queries.ts`                | `products:view`           |
| `admin/products/new/_lib/queries.ts`            | `products:view`           |
| `admin/products/[id]/_lib/queries.ts`           | `products:view`           |
| `admin/orders/_lib/queries.ts`                  | `orders:view`             |
| `admin/orders/new/_lib/queries.ts`              | `orders:view`             |
| `admin/orders/[id]/edit/_lib/queries.ts`        | `orders:view`             |
| `admin/variants/_lib/queries.ts`                | `variants:view`           |
| `admin/deliveryFee/_lib/queries.ts`             | `delivery-fees:view`      |
| `admin/delivery-companies/[id]/_lib/queries.ts` | `delivery-companies:view` |
| `admin/stock/main/_lib/queries.ts`              | `stock:view`              |
| `admin/stock/warehouses/_lib/queries.ts`        | `warehouse-stock:view`    |
| `admin/returns/_lib/queries.ts`                 | `returns:view`            |
| `admin/returns/new/_lib/queries.ts`             | `returns:view`            |
| `admin/returns/[id]/_lib/queries.ts`            | `returns:view`            |
| `admin/purchases/_lib/queries.ts`               | `purchases:view`          |
| `admin/purchases/new/_lib/queries.ts`           | `purchases:view`          |
| `admin/purchases/[id]/_lib/queries.ts`          | `purchases:view`          |
| `admin/users/_lib/queries.ts`                   | `users:view`              |
| `admin/warehouses/_lib/queries.ts`              | `warehouses:view`         |
| `admin/withdrawals/_lib/queries.ts`             | `withdrawals:view`        |

### Warehouse Dashboard Actions

| File                                           | Permission                                          |
| ---------------------------------------------- | --------------------------------------------------- |
| `warehouse/pos/_lib/actions.ts`                | `pos:access`                                        |
| `warehouse/pos/_lib/cart-hold-actions.ts`      | `pos:access`                                        |
| `warehouse/pos/_lib/sync-actions.ts`           | `pos:access`                                        |
| `warehouse/stock-requests/_lib/actions.ts`     | `stock-requests:create` or `stock-requests:approve` |
| `warehouse/stock-requests/new/_lib/actions.ts` | `stock-requests:create`                             |

### Warehouse Dashboard Queries

| File                                           | Permission                   |
| ---------------------------------------------- | ---------------------------- |
| `warehouse/_lib/queries.ts`                    | `dashboard:warehouse:access` |
| `warehouse/pos/_lib/queries.ts`                | `pos:access`                 |
| `warehouse/stock-requests/_lib/queries.ts`     | `stock-requests:view`        |
| `warehouse/stock-requests/new/_lib/queries.ts` | `stock-requests:view`        |
| `warehouse/alerts/_lib/queries.ts`             | `alerts:view`                |

### Seller Dashboard Actions

| File                                          | Permission         |
| --------------------------------------------- | ------------------ |
| `seller/withdrawals/_lib/actions.ts`          | `withdrawals:view` |
| `seller/inventory/_lib/engagement-actions.ts` | `inventory:view`   |
| `seller/inventory/[id]/_lib/actions.ts`       | `inventory:view`   |

### Seller Dashboard Queries

| File                                    | Permission                |
| --------------------------------------- | ------------------------- |
| `seller/_lib/queries.ts`                | `dashboard:seller:access` |
| `seller/withdrawals/_lib/queries.ts`    | `withdrawals:view`        |
| `seller/inventory/_lib/queries.ts`      | `inventory:view`          |
| `seller/inventory/[id]/_lib/queries.ts` | `inventory:view`          |

### Dedicated `src/actions/` Files

| File                              | Permission                                           |
| --------------------------------- | ---------------------------------------------------- |
| `actions/seller-team/roles.ts`    | `team:manage`                                        |
| `actions/seller-team/members.ts`  | `team:manage`                                        |
| `actions/seller-team/activity.ts` | `team:manage`                                        |
| `actions/user/user.ts`            | `users:manage` (admin) or self-service (own profile) |

---

## Phase 2 — Page-Level Protection

> **Priority: HIGH** — Pages should verify permissions before rendering. The layout already checks dashboard-level access, but each page should verify the specific feature permission.

### Pattern to Apply

```typescript
// In page.tsx:
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { hasPermission } from "@/lib/rbac"

export default async function ProductsPage({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const session = await auth()
  if (!session?.user?.id) redirect(`/${lang}/sign-in`)

  const canView = await hasPermission(session.user.id, "products:view")
  if (!canView) redirect(`/${lang}/pages/unauthorized-401`)

  // ... render page
}
```

### Admin Pages to Protect

| Page                                                    | Permission                  |
| ------------------------------------------------------- | --------------------------- |
| `admin/analytics/page.tsx`                              | `analytics:view`            |
| `admin/products/page.tsx`                               | `products:view`             |
| `admin/products/new/page.tsx`                           | `products:create`           |
| `admin/products/[id]/page.tsx`                          | `products:view`             |
| `admin/products/[id]/edit/page.tsx`                     | `products:update`           |
| `admin/products-variants/page.tsx`                      | `product-variants:view`     |
| `admin/products-variants/create/page.tsx`               | `product-variants:manage`   |
| `admin/variants/page.tsx`                               | `variants:view`             |
| `admin/category/page.tsx`                               | `categories:view`           |
| `admin/orders/new-orders/page.tsx`                      | `orders:view`               |
| `admin/orders/processing/page.tsx`                      | `orders:view`               |
| `admin/orders/in_delivery/page.tsx`                     | `orders:view`               |
| `admin/orders/new/page.tsx`                             | `orders:create`             |
| `admin/orders/[id]/page.tsx`                            | `orders:view`               |
| `admin/orders/[id]/edit/page.tsx`                       | `orders:update`             |
| `admin/delivery/page.tsx`                               | `delivery:view`             |
| `admin/delivery/[id]/page.tsx`                          | `delivery:view`             |
| `admin/delivery/new-parcels/page.tsx`                   | `delivery:view`             |
| `admin/delivery/in-progress/page.tsx`                   | `delivery:view`             |
| `admin/delivery/requests/page.tsx`                      | `delivery:view`             |
| `admin/delivery/returns/page.tsx`                       | `delivery:view`             |
| `admin/delivery/waiting-pickup/page.tsx`                | `delivery:view`             |
| `admin/delivery-companies/page.tsx`                     | `delivery-companies:view`   |
| `admin/delivery-companies/[id]/page.tsx`                | `delivery-companies:view`   |
| `admin/delivery-companies/[id]/api-settings/page.tsx`   | `delivery-companies:manage` |
| `admin/delivery-companies/[id]/status-mapping/page.tsx` | `delivery-companies:manage` |
| `admin/delivery-companies/[id]/statuses/page.tsx`       | `delivery-companies:manage` |
| `admin/delivery-companies/[id]/webhook-logs/page.tsx`   | `delivery-companies:manage` |
| `admin/customers/page.tsx`                              | `customers:view`            |
| `admin/users/page.tsx`                                  | `users:view`                |
| `admin/warehouses/page.tsx`                             | `warehouses:view`           |
| `admin/stock/main/page.tsx`                             | `stock:view`                |
| `admin/stock/transfer/page.tsx`                         | `stock:transfer`            |
| `admin/stock/warehouses/page.tsx`                       | `warehouse-stock:view`      |
| `admin/stock-requests/page.tsx`                         | `stock-requests:view`       |
| `admin/stock-requests/[id]/page.tsx`                    | `stock-requests:view`       |
| `admin/purchases/page.tsx`                              | `purchases:view`            |
| `admin/purchases/new/page.tsx`                          | `purchases:create`          |
| `admin/purchases/[id]/page.tsx`                         | `purchases:view`            |
| `admin/returns/page.tsx`                                | `returns:view`              |
| `admin/returns/new/page.tsx`                            | `returns:create`            |
| `admin/returns/[id]/page.tsx`                           | `returns:view`              |
| `admin/pos-sales/page.tsx`                              | `pos:access`                |
| `admin/pos-sales/stats/page.tsx`                        | `pos:access`                |
| `admin/cash/page.tsx`                                   | `pos:access`                |
| `admin/bl/page.tsx`                                     | `bl:view`                   |
| `admin/bl/add/page.tsx`                                 | `bl:manage`                 |
| `admin/shipped-orders/page.tsx`                         | `orders:view`               |
| `admin/notifications/page.tsx`                          | `notifications:view`        |
| `admin/support/tickets/page.tsx`                        | `support:view`              |
| `admin/support/tickets/[ticketId]/page.tsx`             | `support:view`              |
| `admin/withdrawals/page.tsx`                            | `withdrawals:view`          |
| `admin/withdrawals/[id]/page.tsx`                       | `withdrawals:view`          |

### Warehouse Pages to Protect

| Page                                              | Permission                  |
| ------------------------------------------------- | --------------------------- |
| `warehouse/stock/page.tsx`                        | `warehouse-stock:view`      |
| `warehouse/stock/warehouses/page.tsx`             | `warehouse-stock:view`      |
| `warehouse/transfer/page.tsx`                     | `stock:transfer`            |
| `warehouse/stock-requests/page.tsx`               | `stock-requests:view`       |
| `warehouse/stock-requests/new/page.tsx`           | `stock-requests:create`     |
| `warehouse/stock-requests/[id]/page.tsx`          | `stock-requests:view`       |
| `warehouse/stock-requests/incoming/page.tsx`      | `stock-requests:view`       |
| `warehouse/stock-requests/incoming/[id]/page.tsx` | `stock-requests:approve`    |
| `warehouse/pos/page.tsx`                          | `pos:access`                |
| `warehouse/pos-sales/page.tsx`                    | `pos:access`                |
| `warehouse/pos-sales/stats/page.tsx`              | `pos:access`                |
| `warehouse/cash/page.tsx`                         | `pos:access`                |
| `warehouse/orders/new-orders/page.tsx`            | `orders:view`               |
| `warehouse/orders/processing/page.tsx`            | `orders:view`               |
| `warehouse/orders/in_delivery/page.tsx`           | `orders:view`               |
| `warehouse/orders/new/page.tsx`                   | `orders:create`             |
| `warehouse/orders/[id]/page.tsx`                  | `orders:view`               |
| `warehouse/orders/[id]/edit/page.tsx`             | `orders:update`             |
| `warehouse/customers/page.tsx`                    | `customers:view`            |
| `warehouse/delivery/page.tsx`                     | `delivery:view`             |
| `warehouse/delivery/[id]/page.tsx`                | `delivery:view`             |
| `warehouse/delivery/new-parcels/page.tsx`         | `delivery:view`             |
| `warehouse/delivery/in-progress/page.tsx`         | `delivery:view`             |
| `warehouse/delivery/requests/page.tsx`            | `delivery:approve-requests` |
| `warehouse/delivery/returns/page.tsx`             | `delivery:view`             |
| `warehouse/delivery/waiting-pickup/page.tsx`      | `delivery:view`             |
| `warehouse/bl/page.tsx`                           | `bl:view`                   |
| `warehouse/bl/add/page.tsx`                       | `bl:manage`                 |
| `warehouse/alerts/page.tsx`                       | `alerts:view`               |
| `warehouse/notifications/page.tsx`                | `notifications:view`        |
| `warehouse/support/tickets/page.tsx`              | `support:view`              |
| `warehouse/support/tickets/[ticketId]/page.tsx`   | `support:view`              |
| `warehouse/shipped-orders/page.tsx`               | `orders:view`               |

### Seller Pages to Protect

| Page                                         | Permission                                     |
| -------------------------------------------- | ---------------------------------------------- |
| `seller/page.tsx`                            | `dashboard:seller:access` (layout covers this) |
| `seller/inventory/page.tsx`                  | `inventory:view`                               |
| `seller/inventory/[id]/page.tsx`             | `inventory:view`                               |
| `seller/orders/new-orders/page.tsx`          | `orders:view`                                  |
| `seller/orders/processing/page.tsx`          | `orders:view`                                  |
| `seller/orders/new/page.tsx`                 | `orders:create`                                |
| `seller/orders/[id]/page.tsx`                | `orders:view`                                  |
| `seller/orders/[id]/edit/page.tsx`           | `orders:update`                                |
| `seller/notifications/page.tsx`              | `notifications:view`                           |
| `seller/support/tickets/page.tsx`            | `support:view`                                 |
| `seller/support/tickets/[ticketId]/page.tsx` | `support:view`                                 |
| `seller/shipped-orders/page.tsx`             | `orders:view`                                  |
| `seller/withdrawals/page.tsx`                | `withdrawals:view`                             |
| `seller/withdrawals/[id]/page.tsx`           | `withdrawals:view`                             |
| `seller/withdrawals/new/page.tsx`            | `withdrawals:view`                             |

---

## Phase 3 — Client-Side UI Gating

> **Priority: MEDIUM** — Hide buttons/actions that users cannot perform. This is a UX improvement; the server-side checks (Phase 1) are the real enforcement.

### Pattern to Apply

```tsx
import { PermissionGate } from "@/components/auth/permission-gate"

// Hide "Create Product" button if user lacks permission
<PermissionGate permission="products:create">
  <Button onClick={handleCreate}>Create Product</Button>
</PermissionGate>

// Hide "Delete" with fallback
<PermissionGate permission="products:delete" fallback={<span className="text-muted-foreground">No delete access</span>}>
  <Button variant="destructive" onClick={handleDelete}>Delete</Button>
</PermissionGate>
```

### Key UI Elements to Gate

#### Admin Dashboard

| Page               | Element                  | Permission                            |
| ------------------ | ------------------------ | ------------------------------------- |
| Products list      | "New Product" button     | `products:create`                     |
| Products list      | Edit/Delete row actions  | `products:update` / `products:delete` |
| Product detail     | "Edit" button            | `products:update`                     |
| Product detail     | "Delete" button          | `products:delete`                     |
| Orders list        | "New Order" button       | `orders:create`                       |
| Orders list        | Status change actions    | `orders:update`                       |
| Order detail       | "Edit" button            | `orders:update`                       |
| Order detail       | "Cancel" button          | `orders:cancel`                       |
| Categories         | Add/Edit/Delete actions  | `categories:manage`                   |
| Variants           | Add/Edit/Delete actions  | `variants:manage`                     |
| Product Variants   | Add/Edit/Delete actions  | `product-variants:manage`             |
| Stock main         | Adjust/Add stock actions | `stock:manage`                        |
| Stock transfer     | Transfer form/buttons    | `stock:transfer`                      |
| Stock requests     | Approve/Reject buttons   | `stock-requests:approve`              |
| Purchases          | "New Purchase" button    | `purchases:create`                    |
| Returns            | "New Return" button      | `returns:create`                      |
| Users list         | "Assign Role" buttons    | `users:assign-role`                   |
| Users list         | Edit/Manage actions      | `users:manage`                        |
| Delivery list      | Status update actions    | `delivery:manage`                     |
| Delivery companies | Add/Edit/Delete actions  | `delivery-companies:manage`           |
| Customers          | Blacklist/Edit actions   | `customers:manage`                    |
| Warehouses         | Add/Edit/Delete actions  | `warehouses:manage`                   |
| Withdrawals        | Approve/Reject actions   | `withdrawals:manage`                  |
| BL                 | Create BL button         | `bl:manage`                           |
| Support tickets    | Respond/Close actions    | `support:manage`                      |

#### Warehouse Dashboard

| Page                    | Element                 | Permission                  |
| ----------------------- | ----------------------- | --------------------------- |
| POS                     | Full POS interface      | `pos:access`                |
| Cash management         | Open/Close cash actions | `pos:access`                |
| Stock requests          | "New Request" button    | `stock-requests:create`     |
| Stock requests incoming | Approve/Reject buttons  | `stock-requests:approve`    |
| Stock transfer          | Transfer actions        | `stock:transfer`            |
| Orders                  | "New Order" button      | `orders:create`             |
| Orders                  | Status update actions   | `orders:update`             |
| Delivery requests       | Approve/Reject buttons  | `delivery:approve-requests` |

#### Seller Dashboard

| Page        | Element                 | Permission         |
| ----------- | ----------------------- | ------------------ |
| Orders      | "New Order" button      | `orders:create`    |
| Orders      | Edit order actions      | `orders:update`    |
| Team        | "Add Member" button     | `team:manage`      |
| Team        | "Create Role" button    | `team:manage`      |
| Withdrawals | "New Withdrawal" button | `withdrawals:view` |

---

## Phase 4 — API Routes Protection

> Check all API routes under `src/app/api/` and add `requirePermission` or `hasPermission` checks.

### Pattern to Apply

```typescript
// In API route handlers:
import { requirePermission } from "@/lib/authorize"

export async function POST(req: Request) {
  const session = await requirePermission("products:create")
  // ... handle request
}
```

### Routes to Audit

- `src/app/api/admin/impersonate/route.ts` — ✅ Already protected
- Any other API routes under `src/app/api/` — audit and protect accordingly

---

## Phase 5 — Shared Component Actions

> **Priority: HIGH** — These actions are shared across multiple dashboards and are currently completely unprotected.

| File                                                    | Permission to Add                                   |
| ------------------------------------------------------- | --------------------------------------------------- |
| `components/dashboards/pos-sales/_lib/actions.ts`       | `pos:access`                                        |
| `components/dashboards/pos-sales/_lib/queries.ts`       | `pos:access`                                        |
| `components/dashboards/cash-management/_lib/actions.ts` | `pos:access`                                        |
| `components/dashboards/cash-management/_lib/queries.ts` | `pos:access`                                        |
| `components/dashboards/customers/_lib/actions.ts`       | `customers:manage`                                  |
| `components/dashboards/customers/_lib/queries.ts`       | `customers:view`                                    |
| `components/dashboards/profile/_lib/actions.ts`         | `profile:view` (self-service)                       |
| `components/dashboards/profile/_lib/queries.ts`         | `profile:view`                                      |
| `components/dashboards/stock-requests/_lib/actions.ts`  | `stock-requests:create` or `stock-requests:approve` |
| `components/dashboards/stock-requests/_lib/queries.ts`  | `stock-requests:view`                               |
| `components/dashboards/stock-export/actions.ts`         | `stock:view`                                        |
| `components/dashboards/tickets/_lib/actions.ts`         | `support:manage`                                    |
| `components/dashboards/tickets/_lib/queries.ts`         | `support:view`                                      |

---

## Phase 6 — Seed & Migration

### New Permissions to Add to Seed

Add to `prisma/seed.js` and to `ALL_NAVIGATION_PERMISSIONS` in `src/configs/navigation-permissions.ts`:

```javascript
// New permissions
{ name: "withdrawals:view", module: "withdrawals", description: "View withdrawals" },
{ name: "withdrawals:manage", module: "withdrawals", description: "Approve/reject withdrawals" },
{ name: "bl:view", module: "bl", description: "View bon de livraison" },
{ name: "bl:manage", module: "bl", description: "Create/manage bon de livraison" },
```

### Update Navigation Permission Maps

Add to `adminNavigationPermissions`:

```typescript
"/dashboards/admin/withdrawals": "withdrawals:view",
"/dashboards/admin/notifications": "notifications:view",
```

Add to `warehouseNavigationPermissions`:

```typescript
"/dashboards/warehouse/shipped-orders": "orders:view",
```

Add to `sellerNavigationPermissions`:

```typescript
"/dashboards/seller/withdrawals": "withdrawals:view",
"/dashboards/seller/shipped-orders": "orders:view",
"/dashboards/seller/notifications": "notifications:view",
```

### Run Seed Script

```bash
pnpm prisma db seed
```

---

## Implementation Patterns

### 1. Server Action — Mutation

```typescript
"use server"

import { requirePermission } from "@/lib/authorize"

export async function deleteProduct(productId: string) {
  await requirePermission("products:delete")
  // ... delete logic
}
```

### 2. Server Action — Query

```typescript
"use server"

import { requirePermission } from "@/lib/authorize"

export async function getProducts() {
  await requirePermission("products:view")
  // ... query logic
}
```

### 3. Page-Level Check

```typescript
import { redirect } from "next/navigation"
import { auth } from "@/auth"

import { hasPermission } from "@/lib/rbac"

export default async function Page({
  params,
}: {
  params: Promise<{ lang: string }>
}) {
  const { lang } = await params
  const session = await auth()
  if (!session?.user?.id) redirect(`/${lang}/sign-in`)

  if (!(await hasPermission(session.user.id, "products:view"))) {
    redirect(`/${lang}/pages/unauthorized-401`)
  }
  // ... render
}
```

### 4. Client-Side UI Gating

```tsx
<PermissionGate permission="products:delete">
  <DeleteButton productId={product.id} />
</PermissionGate>
```

### 5. Conditional Rendering with Hook

```tsx
const { hasPermission } = usePermissions()

return (
  <DataTable
    actions={hasPermission("products:update") ? editActions : undefined}
  />
)
```

### 6. Multi-Permission Gate

```tsx
<PermissionGate permission={["orders:update", "orders:cancel"]} requireAll>
  <OrderManagementPanel />
</PermissionGate>
```

---

## Checklist

### Preparation

- [ ] Add `withdrawals:view`, `withdrawals:manage`, `bl:view`, `bl:manage` to seed
- [ ] Update `ALL_NAVIGATION_PERMISSIONS` array
- [ ] Update navigation permission maps for missing entries
- [ ] Run seed script to create new permissions in DB

### Phase 1 — Server Actions (Critical)

- [ ] Admin: `products/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `products/new/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `products/[id]/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `products/[id]/edit/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `products-variants/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `variants/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `category/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `orders/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `orders/new/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `orders/[id]/edit/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `delivery/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `delivery-companies/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `delivery-companies/_lib/delivery-actions.ts` — add `requirePermission`
- [ ] Admin: `delivery-companies/[id]/webhook-logs/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `deliveryFee/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `bl/_lib/internal-bl-actions.ts` — add `requirePermission`
- [ ] Admin: `stock/main/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `stock/transfer/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `returns/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `returns/new/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `purchases/new/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `users/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `warehouses/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `withdrawals/_lib/actions.ts` — add `requirePermission`
- [ ] Admin: `automation/whatsapp-reminders/_lib/actions.ts` — add `requirePermission`
- [ ] Warehouse: `pos/_lib/actions.ts` — add `requirePermission`
- [ ] Warehouse: `pos/_lib/cart-hold-actions.ts` — add `requirePermission`
- [ ] Warehouse: `pos/_lib/sync-actions.ts` — add `requirePermission`
- [ ] Warehouse: `stock-requests/_lib/actions.ts` — add `requirePermission`
- [ ] Warehouse: `stock-requests/new/_lib/actions.ts` — add `requirePermission`
- [ ] Seller: `withdrawals/_lib/actions.ts` — add `requirePermission`
- [ ] Seller: `inventory/_lib/engagement-actions.ts` — add `requirePermission`
- [ ] Seller: `inventory/[id]/_lib/actions.ts` — add `requirePermission`
- [ ] Actions: `seller-team/roles.ts` — add `requirePermission`
- [ ] Actions: `seller-team/members.ts` — add `requirePermission`
- [ ] Actions: `seller-team/activity.ts` — add `requirePermission`

### Phase 1b — Server Queries (High)

- [ ] Add `requirePermission` to all query files listed in Phase 1

### Phase 2 — Page-Level Protection (High)

- [ ] Add `hasPermission` check to all admin pages listed in Phase 2
- [ ] Add `hasPermission` check to all warehouse pages listed in Phase 2
- [ ] Add `hasPermission` check to all seller pages listed in Phase 2

### Phase 3 — Client-Side UI Gating (Medium)

- [ ] Wrap create/edit/delete buttons in `<PermissionGate>` across admin pages
- [ ] Wrap action buttons in `<PermissionGate>` across warehouse pages
- [ ] Wrap action buttons in `<PermissionGate>` across seller pages

### Phase 4 — API Routes (Medium)

- [ ] Audit all `src/app/api/` routes for permission checks
- [ ] Add `requirePermission` where missing

### Phase 5 — Shared Components (High)

- [ ] Add `requirePermission` to all shared component actions/queries listed in Phase 5

### Testing

- [ ] Test with admin role (full access) — all features accessible
- [ ] Test with limited role — restricted features blocked at action level
- [ ] Test direct action invocation without UI — verify 403 responses
- [ ] Test navigation filtering — only permitted items shown
- [ ] Test `<PermissionGate>` — buttons hidden for unpermitted users
- [ ] Test team member permissions — ceiling model enforced
- [ ] Test session invalidation — permission changes take effect immediately

---

## Implementation Order (Recommended)

1. **Seed new permissions** (Phase 6) — 30 minutes
2. **Protect all server actions** (Phase 1) — 1-2 days ⚡ highest impact
3. **Protect all server queries** (Phase 1b) — 1 day
4. **Protect shared component actions** (Phase 5) — half day
5. **Add page-level checks** (Phase 2) — 1 day
6. **Add UI gating with PermissionGate** (Phase 3) — 1-2 days
7. **Audit API routes** (Phase 4) — half day
8. **Full testing pass** — 1 day

**Estimated total: 5-7 days**

---

> ⚠️ **Important:** Phase 1 (server actions) is the **security-critical** phase. Phases 2 and 3 are defense-in-depth and UX improvements. Even if you only complete Phase 1, the system will be secure against direct action invocation.
