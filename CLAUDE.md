# CLAUDE.md

This file provides guidance to Claude Code (claude.ai/code) when working with code in this repository.

## LLM Wiki First

For fast project understanding, read in this order before deep code traversal:

1. `llm-wiki/index.md`
2. `llm-wiki/project-overview.md`
3. `llm-wiki/architecture.md`
4. `AGENTS.md`

## Development Commands

```bash
# Development
pnpm dev                    # Start dev server with Turbopack
pnpm build                  # Build for production
pnpm start                  # Start production server

# Code Quality
pnpm lint                   # Run ESLint
pnpm lint:fix               # Run ESLint with auto-fix
pnpm format                 # Format code with Prettier

# Database
pnpm exec prisma generate   # Generate Prisma client
pnpm exec prisma migrate dev # Run database migrations
pnpm exec prisma db seed    # Seed database

# Background Workers
pnpm reminder:worker        # Run WhatsApp reminder worker
```

## Architecture Overview

### Tech Stack

- **Next.js 15** with App Router and Turbopack
- **TypeScript** with strict mode enabled
- **PostgreSQL** with Prisma ORM
- **NextAuth v5** (beta) for authentication
- **Tailwind CSS** + Radix UI + shadcn/ui for UI components
- **BullMQ** + Redis for background jobs
- **pnpm** as package manager (requires Node.js >= 22)

### Route Structure

All routes are prefixed with locale parameter `[lang]` (en, ar, fr).

Route groups:

- `(dashboard-layout)` - Protected dashboards with RBAC checks at layout level
- `(plain-layout)` - Public/auth pages
- `(delivery-layout)` - Delivery personnel interface

Dashboard types:

- `admin` - Full platform management
- `seller` - Product browsing and ordering (supports team members)
- `warehouse` - POS, local stock, order fulfillment

### Authentication & Authorization

**NextAuth v5 dual configuration:**

- `auth.config.ts` - Edge-compatible for middleware
- `configs/next-auth.ts` - Full config with Prisma adapter

**RBAC System:**

- Granular permissions: `products:view`, `orders:create`, etc.
- `User` ↔ `UserRole` ↔ `Role` ↔ `RolePermission` ↔ `Permission`
- Session invalidation via `sessionVersion` field (increments when roles/permissions change)
- In-memory permission cache keyed by `userId:sessionVersion` (60s TTL)

**Key authorization helpers:**

- `hasPermission(user, permission)` - Check permission
- `requirePermission(user, permission)` - Throw if denied
- `getEffectiveSellerId(user)` - Get seller ID (respects team members)
- `getActorId(user)` - Get actual user ID for audit trails
- `buildSellerWhereClause(user)` - Generate Prisma where for data scoping

**Seller team members:**

- Work under a parent seller via `SellerTeamMember`
- Have custom roles via `SellerTeamRole`
- Permissions are intersection of team role + parent seller permissions
- All data automatically scoped to parent seller

### Database Patterns

**Key conventions:**

- All variant-level logic (stock, barcodes, purchases) uses `ProductVariantAssignment`
- Orders must have `fulfillmentWarehouseId` - all items from single warehouse
- Audit trails: `StockMovement`, `DeliveryStatusHistory`, `TeamMemberActivityLog`

**Important models:**

- `Product`, `ProductVariant`, `ProductVariantAssignment` - Product catalog with variants
- `MainStock`, `WarehouseStock` - Inventory by location
- `Order`, `OrderItem` - Customer orders
- `DeliveryOrder`, `DeliveryStatusMapping` - Delivery integration
- `POSSale`, `POSSaleItem` - Point of sale (separate from online orders)

### Server Actions Pattern

Each feature directory organizes code as:

```
feature/
├── page.tsx              # Server component page
├── layout.tsx            # Feature layout
├── _components/          # Feature-specific components
├── _lib/
│   ├── actions.ts        # Server actions (mutations)
│   ├── queries.ts        # Database queries
│   └── utils.ts          # Helpers
└── _schemas/             # Zod validation schemas
```

### Internationalization

- Dictionaries in `/src/data/dictionaries/{locale}/`
- Locale detection: settings cookie → Accept-Language header
- LTR for en/fr, RTL for ar
- Fonts: Lato (Latin), Cairo (Arabic)

### Background Jobs (BullMQ)

- Queue config: `/src/lib/queues/`
- Workers: `/src/workers/`
- Workers use `WHATSAPP_REMINDER_QUEUE_NAME`, default concurrency 5
- Key workers: WhatsApp reminders, trending scores computation

### External Services

- **WhatsApp** - Provider switch: Meta Cloud API or WasenderAPI
- **Notifications** - Go microservice at `NOTIFICATION_SERVICE_URL` with HMAC auth
- **UploadThing** - File uploads
- **Resend** - Email

### Offline Support (POS)

- PWA with service worker
- Dexie (IndexedDB) for local database
- Sync service for server reconciliation
- Enable PWA dev mode via `ENABLE_PWA_DEV=true`

## Important Notes

- **Database URLs**: Both `DATABASE_URL` (pooled) and `DATABASE_URL_UNPOOLED` required
- **Path alias**: `@/*` maps to `./src/*`
- **Permissions**: Always check permissions at server action level, not just UI
- **Data scoping**: Use `getEffectiveSellerId()` for seller-scoped queries
- **Team members**: Remember they inherit from parent seller permissions
- **Warehouse fulfillment**: Orders cannot span multiple warehouses
- **Session management**: When modifying roles/permissions, increment user's `sessionVersion`

---

## SYSTEM REMINDER: PENDING MIGRATION TASK

### Task Description

Migrate **Permissions**, **System Roles**, and create **Admin Account** from source database to target database.

### Source Database (Original Project)

```
postgresql://neondb_owner:npg_7wdEBCVukQ2o@ep-billowing-block-agpx2e5u-pooler.c-2.eu-central-1.aws.neon.tech/neondb?sslmode=require&channel_binding=require
```

### Target Database (marocAffiliate Project)

```
Uses DATABASE_URL from .env file
```

### What to Migrate

1. **Permissions** - All permission records from source

   - Fields: id, name, description, module, createdAt, updatedAt
   - Preserve IDs exactly

2. **System Roles** - Only roles where isSystem=true

   - Fields: id, name, description, isSystem, createdAt, updatedAt
   - Preserve IDs exactly

3. **Role-Permission Links** - Links between system roles and permissions

   - Fields: roleId, permissionId, createdAt
   - Only for system roles (where role.isSystem=true)

4. **Admin Account**
   - Email: admin@marocaffiliate.com
   - Password: Admin123! (hashed with SHA-256)
   - Role: ADMIN (should be created or found)
   - First name: System
   - Last name: Administrator
   - Phone: +212600000000
   - sellerType: ADMIN
   - isVerifiedByAdmin: true
   - profileCompleteness: 100
   - Language: en

### Important Notes

- **Skip existing users** - Do NOT migrate users, only create admin
- **Prisma Adapter**: Use @prisma/adapter-pg with Pool for both databases
- **Connection Pattern**: Use same pattern as scripts/utils/create-prisma-client.js
- **Handle duplicates**: Check if admin exists before creating
- **Handle role existence**: If ADMIN role exists in target, use it; if not, create it

### Steps

1. Connect to source database
2. Fetch all permissions
3. Fetch all system roles (isSystem=true)
4. Fetch all role-permission links (join with roles, filter where isSystem=true)
5. Connect to target database
6. Insert permissions (preserve IDs)
7. Insert system roles (preserve IDs)
8. Insert role-permission links
9. Check/create ADMIN role
10. Create admin user account
11. Assign admin user to ADMIN role
12. Verify the migration

### Testing

- After migration, verify counts match
- Test admin login (credentials provided above)
- Check that system roles have correct permissions

### DO NOT

- Do NOT run prisma/seed.js (it doesn't have all permissions from source)
- Do NOT migrate regular users
- Do NOT modify product data (already migrated)
