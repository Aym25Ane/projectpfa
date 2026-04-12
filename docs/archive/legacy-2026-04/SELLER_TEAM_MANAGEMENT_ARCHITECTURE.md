# Seller Team Management Architecture - Complete Design Document

## Executive Summary

This document outlines the architecture for allowing **sellers to add team members (sub-users)** to their accounts with **delegated permissions**. This enables sellers to have assistants, employees, or partners who can perform specific tasks on their behalf.

### Key Principle: Permission Delegation

**Sellers can ONLY delegate permissions they already have.** A seller cannot grant a team member more access than they themselves possess. This creates a hierarchical permission model where:

```
Admin → Seller → Team Member
  ↓        ↓          ↓
 All    Subset     Subset of
Perms   of All     Seller's
        Perms      Perms
```

---

## Current System Analysis

### Existing RBAC Architecture

```prisma
// Current Role-Based Access Control
model Role {
  id          String   @id @default(cuid())
  name        String   @unique
  isSystem    Boolean  @default(false)
  permissions RolePermission[]
  users       UserRole[]
}

model Permission {
  id     String @id @default(cuid())
  name   String @unique  // e.g., "orders:create", "products:view"
  module String          // e.g., "orders", "products"
  roles  RolePermission[]
}

model UserRole {
  userId String
  roleId String
  user   User @relation(...)
  role   Role @relation(...)
  @@id([userId, roleId])
}
```

### Current User Hierarchy

```prisma
model User {
  // Existing affiliate/seller relationship
  affiliateId String?  // The affiliate this seller belongs to
  affiliate   User?    @relation("AffiliateToSeller", ...)
  sellers     User[]   @relation("AffiliateToSeller")

  // Roles assigned by admin
  userRoles   UserRole[]
  sessionVersion Int @default(0)  // For cache invalidation
}
```

### Current Permission Resolution

```typescript
// src/lib/rbac.ts
export async function getUserPermissions(userId: string): Promise<Set<string>> {
  // Joins: User → UserRole → Role → RolePermission → Permission
  // Returns Set<"orders:create", "products:view", ...>
}
```

---

## Problem Statement

### Business Requirements

1. **Seller wants team members**: A seller (e.g., online store owner) wants to add:

   - An order manager who only handles orders
   - A content creator who only manages product descriptions
   - A part-time assistant with limited access

2. **Permission inheritance**: Team members can only have permissions the seller has

3. **Seller-scoped roles**: Each seller creates their OWN roles for their team (not shared globally)

4. **Data isolation**: Team members see ONLY their parent seller's data (orders, products, etc.)

5. **Audit trail**: Track who did what (seller vs team member)

### Technical Challenges

| Challenge               | Description                                               |
| ----------------------- | --------------------------------------------------------- |
| **Permission Boundary** | Ensure team members can't exceed seller's permissions     |
| **Role Isolation**      | Seller A's custom roles shouldn't affect Seller B         |
| **Data Scoping**        | All queries for team members must filter by parent seller |
| **Session Management**  | Handle permission changes for team members                |
| **UI Complexity**       | Seller needs to see their own permissions to delegate     |

---

## Architecture Design

### Design Philosophy

```
┌─────────────────────────────────────────────────────────────────────────────┐
│                      SELLER TEAM PERMISSION MODEL                            │
├─────────────────────────────────────────────────────────────────────────────┤
│                                                                              │
│  ADMIN LEVEL                                                                 │
│  ┌─────────────────────────────────────────────────────────────────────────┐│
│  │ Global Roles: "seller", "admin", "warehouse-manager"                    ││
│  │ Global Permissions: All 100+ permissions in the system                  ││
│  │ Admin assigns: Roles → Users                                             ││
│  └─────────────────────────────────────────────────────────────────────────┘│
│                              │                                               │
│                              ▼                                               │
│  SELLER LEVEL                                                                │
│  ┌─────────────────────────────────────────────────────────────────────────┐│
│  │ Seller "Store X" has permissions: [orders:*, products:view, ...]        ││
│  │ Seller creates Team Roles: "Order Manager", "Assistant"                 ││
│  │ Team Roles use SUBSET of seller's permissions                           ││
│  │ Seller invites: Team Members → Team Roles                               ││
│  └─────────────────────────────────────────────────────────────────────────┘│
│                              │                                               │
│                              ▼                                               │
│  TEAM MEMBER LEVEL                                                           │
│  ┌─────────────────────────────────────────────────────────────────────────┐│
│  │ Team Member "Ahmed" works for "Store X"                                 ││
│  │ Has Team Role: "Order Manager"                                          ││
│  │ Effective permissions: orders:create, orders:view (subset of seller)   ││
│  │ Data scope: ONLY "Store X" orders/products                              ││
│  └─────────────────────────────────────────────────────────────────────────┘│
│                                                                              │
└─────────────────────────────────────────────────────────────────────────────┘
```

---

## Database Schema Design

### New Enums

```prisma
// Team member status
enum TeamMemberStatus {
  PENDING     // Invitation sent, not yet accepted
  ACTIVE      // Active team member
  SUSPENDED   // Temporarily suspended by seller
  REMOVED     // Removed from team (soft delete for audit)
}
```

### New Models

```prisma
// ============ SELLER TEAM ROLE ============
// Roles created BY sellers FOR their team members
// These are SEPARATE from global admin-created Roles

model SellerTeamRole {
  id          String   @id @default(cuid())
  sellerId    String   // Which seller owns this role

  name        String   // e.g., "Order Manager", "Assistant"
  description String?

  // Permissions for this team role (must be subset of seller's)
  // Stored as array of permission IDs for simplicity
  permissionIds String[]  // Array of Permission IDs

  isActive    Boolean  @default(true)
  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // Relations
  seller      User     @relation("SellerTeamRoles", fields: [sellerId], references: [id], onDelete: Cascade)
  teamMembers SellerTeamMember[]  // Members assigned this role

  // Ensure unique role name per seller
  @@unique([sellerId, name])
  @@index([sellerId, isActive])
}


// ============ SELLER TEAM MEMBER ============
// Users who work under a seller's account

model SellerTeamMember {
  id          String   @id @default(cuid())

  // The seller this team member belongs to
  sellerId    String

  // The actual user account for the team member
  userId      String   @unique  // One-to-one: each user can only be ONE seller's team member

  // Team role assigned to this member
  teamRoleId  String

  // Status and metadata
  status      TeamMemberStatus @default(PENDING)
  invitedAt   DateTime @default(now())
  acceptedAt  DateTime?
  suspendedAt DateTime?
  removedAt   DateTime?

  // Invitation tracking
  invitationToken     String?  @unique
  invitationExpiresAt DateTime?

  // Optional: nickname or display name within the team
  displayName String?

  // Notes from seller about this team member
  notes       String?

  createdAt   DateTime @default(now())
  updatedAt   DateTime @updatedAt

  // Relations
  seller      User           @relation("SellerTeamMembers", fields: [sellerId], references: [id], onDelete: Cascade)
  user        User           @relation("TeamMemberUser", fields: [userId], references: [id], onDelete: Cascade)
  teamRole    SellerTeamRole @relation(fields: [teamRoleId], references: [id])

  // Activity log
  activityLogs TeamMemberActivityLog[]

  @@index([sellerId, status])
  @@index([teamRoleId])
}


// ============ TEAM MEMBER ACTIVITY LOG ============
// Track important actions by team members for seller oversight

model TeamMemberActivityLog {
  id            String   @id @default(cuid())
  teamMemberId  String

  // What action was performed
  action        String   // e.g., "order:created", "order:updated", "login"

  // Additional context
  resourceType  String?  // e.g., "Order", "Product"
  resourceId    String?  // e.g., order ID
  metadata      Json?    // Additional details

  // IP and device info (optional)
  ipAddress     String?
  userAgent     String?

  createdAt     DateTime @default(now())

  // Relations
  teamMember    SellerTeamMember @relation(fields: [teamMemberId], references: [id], onDelete: Cascade)

  @@index([teamMemberId, createdAt])
  @@index([action, createdAt])
}
```

### Modified User Model

```prisma
model User {
  // ... existing fields ...

  // ============ NEW: Team Management Relations ============

  // If this user IS a seller: their team roles and members
  teamRolesOwned    SellerTeamRole[]   @relation("SellerTeamRoles")
  teamMembersOwned  SellerTeamMember[] @relation("SellerTeamMembers")

  // If this user IS a team member: link to their membership
  teamMembership    SellerTeamMember?  @relation("TeamMemberUser")
}
```

---

## Permission Resolution Logic

### Enhanced Permission Flow

```typescript
// src/lib/rbac.ts - Enhanced

/**
 * Get effective permissions for any user (seller or team member)
 *
 * For sellers: Returns permissions from their admin-assigned roles
 * For team members: Returns permissions from their team role (validated against seller's)
 */
export async function getUserPermissions(userId: string): Promise<Set<string>> {
  if (!userId) return new Set()

  // Check cache first (existing logic)
  // ...

  // Check if user is a team member
  const teamMembership = await db.sellerTeamMember.findUnique({
    where: { userId },
    select: {
      status: true,
      sellerId: true,
      teamRole: {
        select: { permissionIds: true },
      },
    },
  })

  if (teamMembership && teamMembership.status === "ACTIVE") {
    // User is a team member - get permissions from team role
    // AND validate they're still within seller's permissions
    const sellerPermissions = await getSellerOwnPermissions(
      teamMembership.sellerId
    )

    // Team role permissions that are still valid (seller still has them)
    const teamRolePermIds = teamMembership.teamRole.permissionIds
    const validPermIds = teamRolePermIds.filter((pid) =>
      sellerPermissions.has(pid)
    )

    // Convert permission IDs to permission names
    const permissions = await db.permission.findMany({
      where: { id: { in: validPermIds } },
      select: { name: true },
    })

    return new Set(permissions.map((p) => p.name))
  }

  // User is NOT a team member - use existing logic (admin-assigned roles)
  return getSellerOwnPermissions(userId)
}

/**
 * Get a seller's own permissions (from admin-assigned roles)
 * This is the "ceiling" for what they can delegate
 */
async function getSellerOwnPermissions(userId: string): Promise<Set<string>> {
  const user = await db.user.findUnique({
    where: { id: userId },
    select: {
      userRoles: {
        select: {
          role: {
            select: {
              permissions: {
                select: { permission: { select: { name: true, id: true } } },
              },
            },
          },
        },
      },
    },
  })

  if (!user) return new Set()

  const permissions = new Set<string>()
  for (const ur of user.userRoles) {
    for (const rp of ur.role.permissions) {
      if (rp.permission) permissions.add(rp.permission.name)
    }
  }

  return permissions
}

/**
 * Get seller's delegatable permissions (for team role UI)
 * Returns permissions with ID and name for the role editor
 */
export async function getSellerDelegatablePermissions(
  sellerId: string
): Promise<
  {
    id: string
    name: string
    module: string
  }[]
> {
  const user = await db.user.findUnique({
    where: { id: sellerId },
    select: {
      userRoles: {
        select: {
          role: {
            select: {
              permissions: {
                select: {
                  permission: {
                    select: { id: true, name: true, module: true },
                  },
                },
              },
            },
          },
        },
      },
    },
  })

  if (!user) return []

  // Deduplicate and flatten
  const permMap = new Map<
    string,
    { id: string; name: string; module: string }
  >()
  for (const ur of user.userRoles) {
    for (const rp of ur.role.permissions) {
      if (rp.permission) {
        permMap.set(rp.permission.id, rp.permission)
      }
    }
  }

  return Array.from(permMap.values()).sort(
    (a, b) => a.module.localeCompare(b.module) || a.name.localeCompare(b.name)
  )
}

/**
 * Check if current user is acting as a team member
 * Used for data scoping
 */
export async function getTeamMemberContext(userId: string): Promise<{
  isTeamMember: boolean
  parentSellerId: string | null
} | null> {
  const membership = await db.sellerTeamMember.findUnique({
    where: { userId, status: "ACTIVE" },
    select: { sellerId: true },
  })

  return membership
    ? { isTeamMember: true, parentSellerId: membership.sellerId }
    : { isTeamMember: false, parentSellerId: null }
}
```

---

## Data Scoping Strategy

### Critical: All Queries Must Be Scoped

When a team member accesses data, they should ONLY see their parent seller's data:

```typescript
// src/lib/data-scope.ts

/**
 * Get the effective seller ID for data queries
 * - If user is a seller: returns their own ID
 * - If user is a team member: returns their parent seller's ID
 */
export async function getEffectiveSellerId(userId: string): Promise<string> {
  const context = await getTeamMemberContext(userId)

  if (context?.isTeamMember && context.parentSellerId) {
    return context.parentSellerId
  }

  return userId // User is the seller themselves
}

// Example: Get orders (scoped to effective seller)
export async function getSellerOrders(userId: string) {
  const effectiveSellerId = await getEffectiveSellerId(userId)

  return db.order.findMany({
    where: { sellerId: effectiveSellerId },
    // ... other options
  })
}
```

### Middleware Enhancement

```typescript
// src/middleware.ts - Add team member context

export async function middleware(request: NextRequest) {
  // ... existing auth checks ...

  // Add team member context to request headers
  if (session?.user?.id) {
    const context = await getTeamMemberContext(session.user.id)
    if (context?.isTeamMember) {
      // Set header for server components/actions to read
      request.headers.set("x-team-member", "true")
      request.headers.set("x-parent-seller-id", context.parentSellerId!)
    }
  }
}
```

---

## Session Management

### Team Member Session Flow

```
┌─────────────────────────────────────────────────────────────────────────┐
│                 TEAM MEMBER ACCOUNT LIFECYCLE (SIMPLIFIED)               │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  1. ACCOUNT CREATION (by Seller)                                         │
│     ├─ Seller creates team role with permissions                        │
│     ├─ Seller creates team member account (email, password, phone)      │
│     ├─ System creates User with isTeamMemberAccount=true                │
│     ├─ System creates SellerTeamMember with status=ACTIVE               │
│     ├─ Email is auto-verified, admin approval bypassed                  │
│     └─ Seller shares credentials with team member (WhatsApp, etc.)      │
│                                                                          │
│  2. FIRST LOGIN                                                          │
│     ├─ Team member logs in with provided credentials                    │
│     ├─ System checks isTeamMemberAccount flag → bypasses verification   │
│     ├─ System checks SellerTeamMember.status === ACTIVE                 │
│     ├─ mustChangePassword flag prompts password change (optional)       │
│     └─ User redirected to seller dashboard with team permissions        │
│                                                                          │
│  3. ACTIVE SESSION                                                       │
│     ├─ On each request: resolve permissions via team role               │
│     ├─ Automatic dashboard:seller:access granted to all team members    │
│     ├─ Data queries scoped to parent seller                             │
│     └─ Activity logged for seller oversight                             │
│                                                                          │
│  4. PERMISSION CHANGES                                                   │
│     ├─ Seller modifies team role permissions                            │
│     ├─ OR seller's own permissions change (admin action)                │
│     └─ All affected team members' sessionVersion bumped                 │
│                                                                          │
│  5. REMOVAL/SUSPENSION                                                   │
│     ├─ Seller suspends or removes team member                           │
│     ├─ Team member's sessionVersion bumped                              │
│     └─ On next request: access denied, redirect to login                │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Cascading Session Invalidation

```typescript
// When seller's permissions change, cascade to team members
export async function onSellerPermissionsChange(sellerId: string) {
  // Find all active team members
  const teamMembers = await db.sellerTeamMember.findMany({
    where: { sellerId, status: "ACTIVE" },
    select: { userId: true },
  })

  // Bump session version for each team member
  for (const member of teamMembers) {
    await bumpUserSessionVersion(member.userId)
  }
}

// When team role changes, invalidate assigned members
export async function onTeamRoleChange(roleId: string) {
  const members = await db.sellerTeamMember.findMany({
    where: { teamRoleId: roleId, status: "ACTIVE" },
    select: { userId: true },
  })

  for (const member of members) {
    await bumpUserSessionVersion(member.userId)
  }
}
```

---

## UI/UX Design

### Seller Dashboard - Team Management

```
┌─────────────────────────────────────────────────────────────────────────┐
│  My Team                                              [+ Invite Member] │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  ┌─ Team Roles ──────────────────────────────────────────────────────┐  │
│  │                                                                    │  │
│  │  [+ Create Role]                                                   │  │
│  │                                                                    │  │
│  │  ┌─────────────────────────────────────────────────────────────┐  │  │
│  │  │ 👥 Order Manager                           [Edit] [Delete]  │  │  │
│  │  │ Permissions: orders:create, orders:view, orders:update      │  │  │
│  │  │ Members: 2                                                   │  │  │
│  │  └─────────────────────────────────────────────────────────────┘  │  │
│  │                                                                    │  │
│  │  ┌─────────────────────────────────────────────────────────────┐  │  │
│  │  │ 📝 Content Editor                          [Edit] [Delete]  │  │  │
│  │  │ Permissions: products:view, products:update                 │  │  │
│  │  │ Members: 1                                                   │  │  │
│  │  └─────────────────────────────────────────────────────────────┘  │  │
│  │                                                                    │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│                                                                          │
│  ┌─ Team Members ────────────────────────────────────────────────────┐  │
│  │                                                                    │  │
│  │  ┌────────┬──────────────────┬───────────────┬────────┬────────┐ │  │
│  │  │ Status │ Name             │ Role          │ Joined │ Action │ │  │
│  │  ├────────┼──────────────────┼───────────────┼────────┼────────┤ │  │
│  │  │ 🟢     │ Ahmed Ben Ali    │ Order Manager │ Jan 5  │ ⋮      │ │  │
│  │  │ 🟢     │ Fatima Zahra     │ Order Manager │ Dec 20 │ ⋮      │ │  │
│  │  │ 🟢     │ Youssef Amrani   │ Content Editor│ Jan 8  │ ⋮      │ │  │
│  │  │ 🟡     │ sara@email.com   │ Order Manager │ Pending│ ⋮      │ │  │
│  │  └────────┴──────────────────┴───────────────┴────────┴────────┘ │  │
│  │                                                                    │  │
│  └────────────────────────────────────────────────────────────────────┘  │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Team Role Editor

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Create Team Role                                            [X Close]  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Role Name: [Order Manager                    ]                         │
│  Description: [Handles customer orders        ]                         │
│                                                                          │
│  ┌─ Your Available Permissions ─────────────────────────────────────┐   │
│  │                                                                   │   │
│  │  These are the permissions YOU have. Select which ones to         │   │
│  │  grant to team members with this role.                            │   │
│  │                                                                   │   │
│  │  🔍 Search permissions...                                         │   │
│  │                                                                   │   │
│  │  📦 Orders                                                        │   │
│  │    ☑ orders:view       View orders                               │   │
│  │    ☑ orders:create     Create new orders                         │   │
│  │    ☑ orders:update     Update order details                      │   │
│  │    ☐ orders:delete     Delete orders                             │   │
│  │                                                                   │   │
│  │  🏷️ Products                                                      │   │
│  │    ☑ products:view     View products                             │   │
│  │    ☐ products:update   Update product details                    │   │
│  │                                                                   │   │
│  │  👥 Customers                                                     │   │
│  │    ☑ customers:view    View customer info                        │   │
│  │                                                                   │   │
│  │  ⚠️ Grayed out = You don't have this permission                   │   │
│  │                                                                   │   │
│  └───────────────────────────────────────────────────────────────────┘   │
│                                                                          │
│  [Cancel]                                            [Save Role]        │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

### Team Member Activity Log

```
┌─────────────────────────────────────────────────────────────────────────┐
│  Activity Log - Ahmed Ben Ali                                           │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  Today                                                                   │
│  ├─ 14:32  Created order #ORD-2026-0145                                 │
│  ├─ 14:15  Updated order #ORD-2026-0142 (status: confirmed)             │
│  ├─ 11:45  Logged in from 196.65.xxx.xxx                                │
│  │                                                                       │
│  Yesterday                                                               │
│  ├─ 18:20  Created order #ORD-2026-0138                                 │
│  ├─ 16:45  Created order #ORD-2026-0137                                 │
│  └─ 09:30  Logged in from 196.65.xxx.xxx                                │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## API & Actions Design

### Server Actions

```typescript
// src/actions/seller-team/roles.ts

export async function createTeamRole(data: {
  name: string
  description?: string
  permissionIds: string[]
}) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Unauthorized")

  // Verify user is a seller (not a team member themselves)
  const teamContext = await getTeamMemberContext(session.user.id)
  if (teamContext?.isTeamMember) {
    throw new Error("Team members cannot create team roles")
  }

  // Validate all permissionIds are within seller's permissions
  const sellerPermissions = await getSellerDelegatablePermissions(
    session.user.id
  )
  const validPermIds = new Set(sellerPermissions.map((p) => p.id))

  for (const pid of data.permissionIds) {
    if (!validPermIds.has(pid)) {
      throw new Error("Cannot grant permission you don't have")
    }
  }

  // Create the team role
  return db.sellerTeamRole.create({
    data: {
      sellerId: session.user.id,
      name: data.name,
      description: data.description,
      permissionIds: data.permissionIds,
    },
  })
}

export async function updateTeamRole(
  roleId: string,
  data: {
    name?: string
    description?: string
    permissionIds?: string[]
  }
) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Unauthorized")

  // Verify role belongs to this seller
  const role = await db.sellerTeamRole.findUnique({
    where: { id: roleId, sellerId: session.user.id },
  })
  if (!role) throw new Error("Role not found")

  // If updating permissions, validate against seller's
  if (data.permissionIds) {
    const sellerPermissions = await getSellerDelegatablePermissions(
      session.user.id
    )
    const validPermIds = new Set(sellerPermissions.map((p) => p.id))

    for (const pid of data.permissionIds) {
      if (!validPermIds.has(pid)) {
        throw new Error("Cannot grant permission you don't have")
      }
    }
  }

  // Update role
  const updated = await db.sellerTeamRole.update({
    where: { id: roleId },
    data: {
      name: data.name,
      description: data.description,
      permissionIds: data.permissionIds,
    },
  })

  // Invalidate sessions for all team members with this role
  await onTeamRoleChange(roleId)

  return updated
}

// src/actions/seller-team/members.ts

export async function inviteTeamMember(data: {
  email: string
  teamRoleId: string
  displayName?: string
}) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Unauthorized")

  // Verify team role belongs to seller
  const role = await db.sellerTeamRole.findUnique({
    where: { id: data.teamRoleId, sellerId: session.user.id },
  })
  if (!role) throw new Error("Team role not found")

  // Check if user already exists
  let inviteeUser = await db.user.findUnique({
    where: { email: data.email },
  })

  // Generate invitation token
  const token = crypto.randomUUID()
  const expiresAt = new Date(Date.now() + 7 * 24 * 60 * 60 * 1000) // 7 days

  if (inviteeUser) {
    // Check if already a team member somewhere
    const existingMembership = await db.sellerTeamMember.findUnique({
      where: { userId: inviteeUser.id },
    })
    if (existingMembership) {
      throw new Error("User is already a team member of another seller")
    }

    // Create pending membership for existing user
    await db.sellerTeamMember.create({
      data: {
        sellerId: session.user.id,
        userId: inviteeUser.id,
        teamRoleId: data.teamRoleId,
        displayName: data.displayName,
        status: "PENDING",
        invitationToken: token,
        invitationExpiresAt: expiresAt,
      },
    })
  } else {
    // Create placeholder and send registration invite
    // (User will be created when they accept invite)
    // Store invitation in a separate PendingInvitation table or similar
  }

  // Send invitation email
  await sendTeamInvitationEmail({
    email: data.email,
    sellerName: session.user.storeName || session.user.firstName,
    roleName: role.name,
    token,
  })

  return { ok: true }
}

export async function acceptTeamInvitation(token: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Must be logged in to accept")

  // Find invitation
  const membership = await db.sellerTeamMember.findUnique({
    where: { invitationToken: token },
  })

  if (!membership) throw new Error("Invalid invitation")
  if (membership.status !== "PENDING")
    throw new Error("Invitation already used")
  if (
    membership.invitationExpiresAt &&
    membership.invitationExpiresAt < new Date()
  ) {
    throw new Error("Invitation expired")
  }

  // Activate membership
  await db.sellerTeamMember.update({
    where: { id: membership.id },
    data: {
      status: "ACTIVE",
      acceptedAt: new Date(),
      invitationToken: null,
      invitationExpiresAt: null,
    },
  })

  // Bump user's session version
  await bumpUserSessionVersion(session.user.id)

  return { ok: true }
}

export async function removeTeamMember(membershipId: string) {
  const session = await auth()
  if (!session?.user?.id) throw new Error("Unauthorized")

  const membership = await db.sellerTeamMember.findUnique({
    where: { id: membershipId, sellerId: session.user.id },
  })
  if (!membership) throw new Error("Member not found")

  // Soft delete (keep for audit)
  await db.sellerTeamMember.update({
    where: { id: membershipId },
    data: { status: "REMOVED", removedAt: new Date() },
  })

  // Invalidate member's session
  await bumpUserSessionVersion(membership.userId)

  return { ok: true }
}
```

---

## Page Routes

### Seller Dashboard

| Route                                  | Purpose                         |
| -------------------------------------- | ------------------------------- |
| `/dashboards/seller/team`              | Team overview (roles + members) |
| `/dashboards/seller/team/roles`        | Manage team roles               |
| `/dashboards/seller/team/roles/[id]`   | Edit specific role              |
| `/dashboards/seller/team/members`      | Manage team members             |
| `/dashboards/seller/team/members/[id]` | View member details + activity  |
| `/dashboards/seller/team/invite`       | Invite new member form          |

### Team Member Dashboard

Team members access the **same seller dashboard** but with:

- Scoped data (only parent seller's orders/products)
- Limited navigation (only pages they have permission for)
- Team member indicator in header

```
┌─────────────────────────────────────────────────────────────────────────┐
│  🏪 Store X                        👤 Ahmed (Team: Order Manager) [▼]  │
├─────────────────────────────────────────────────────────────────────────┤
│                                                                          │
│  [Navigation shows only permitted pages]                                 │
│                                                                          │
│  📦 Orders        ← Has permission                                       │
│  👥 Customers     ← Has permission                                       │
│  ─────────────────                                                       │
│  🛒 Products      ← HIDDEN (no permission)                               │
│  📊 Analytics     ← HIDDEN (no permission)                               │
│  👥 Team          ← HIDDEN (only sellers)                                │
│                                                                          │
└─────────────────────────────────────────────────────────────────────────┘
```

---

## Permission Matrix

| Action                  | Seller          | Team Member              |
| ----------------------- | --------------- | ------------------------ |
| Create team roles       | ✅              | ❌                       |
| Edit team roles         | ✅              | ❌                       |
| Delete team roles       | ✅              | ❌                       |
| Invite team members     | ✅              | ❌                       |
| Remove team members     | ✅              | ❌                       |
| View team activity logs | ✅              | ❌                       |
| View own activity       | ❌              | ✅                       |
| Access seller data      | ✅ All own data | ✅ Scoped by permissions |
| Create orders           | ✅ If has perm  | ✅ If has perm           |
| See team management     | ✅              | ❌                       |

---

## Security Considerations

### 1. Permission Boundary Enforcement

```typescript
// CRITICAL: Always validate on write operations
async function validateTeamMemberPermission(
  userId: string,
  requiredPermission: string
) {
  const context = await getTeamMemberContext(userId)

  if (context?.isTeamMember) {
    // Get team member's actual permissions
    const permissions = await getUserPermissions(userId)

    // Also verify parent seller still has the permission
    const sellerPerms = await getUserPermissions(context.parentSellerId!)

    if (
      !permissions.has(requiredPermission) ||
      !sellerPerms.has(requiredPermission)
    ) {
      throw new Error("Permission denied")
    }
  }
}
```

### 2. Data Isolation

```typescript
// All data queries MUST use effective seller ID
const orders = await db.order.findMany({
  where: {
    sellerId: await getEffectiveSellerId(currentUserId), // NOT currentUserId directly
  },
})
```

### 3. Invitation Security

- Tokens are single-use and expire after 7 days
- Email verification required before accepting
- One user can only be team member of ONE seller (prevents confusion)

### 4. Audit Trail

All team member actions are logged with:

- Who performed the action
- What was changed
- When it happened
- IP address (for security)

---

## Implementation Phases

### Phase 1: Schema & Core (Week 1)

1. Add new models to Prisma schema
2. Create migration
3. Update User model with new relations
4. Implement enhanced `getUserPermissions` function
5. Implement `getEffectiveSellerId` helper

### Phase 2: Team Role Management (Week 2)

1. Create seller team roles CRUD actions
2. Build team role list UI
3. Build team role editor with permission picker
4. Show seller's available permissions in UI

### Phase 3: Team Member Management (Week 3)

1. Create invitation system (actions + emails)
2. Build invitation acceptance flow
3. Build team member list UI
4. Implement suspend/remove functionality

### Phase 4: Data Scoping & Integration (Week 3-4)

1. Update all seller data queries to use `getEffectiveSellerId`
2. Update navigation to filter by permissions
3. Add team member indicator to header
4. Test all existing seller features with team members

### Phase 5: Activity Logging & Polish (Week 4)

1. Implement activity logging
2. Build activity log viewer for sellers
3. Add notification system for seller oversight
4. Performance testing and optimization

---

## Performance Considerations

### Caching Strategy

```typescript
// Cache team member context (changes rarely)
const TEAM_CONTEXT_TTL = 5 * 60 * 1000 // 5 minutes
const teamContextCache = new Map<
  string,
  { context: TeamContext; expiresAt: number }
>()

// Cache seller's delegatable permissions (changes on admin action)
// Already cached via sessionVersion
```

### Query Optimization

```sql
-- Index for team member lookup (most frequent)
CREATE INDEX idx_team_member_user_status ON "SellerTeamMember" ("userId", "status");

-- Index for seller's team
CREATE INDEX idx_team_member_seller_status ON "SellerTeamMember" ("sellerId", "status");

-- Index for role lookup
CREATE INDEX idx_team_role_seller_active ON "SellerTeamRole" ("sellerId", "isActive");
```

---

## Summary

### Key Design Decisions

| Decision                           | Rationale                                          |
| ---------------------------------- | -------------------------------------------------- |
| Separate `SellerTeamRole` model    | Isolates seller-created roles from admin roles     |
| `permissionIds` array in team role | Simpler than many-to-many, easy to validate        |
| Single team membership per user    | Prevents data access confusion                     |
| Activity logging                   | Seller oversight and security audit                |
| Soft delete for removals           | Maintain audit trail                               |
| Session invalidation cascade       | Ensures permission changes take effect immediately |

### This Architecture Provides

1. **Security**: Permission delegation cannot exceed seller's permissions
2. **Isolation**: Each seller's team is completely separate
3. **Flexibility**: Sellers define their own roles and permissions
4. **Auditability**: Full activity tracking for seller oversight
5. **Scalability**: Efficient queries with proper indexes
6. **UX**: Familiar role-based interface similar to admin RBAC

### Files to Create/Modify

```
prisma/
  schema.prisma                    # Add new models

src/lib/
  rbac.ts                          # Enhanced permission resolution
  data-scope.ts                    # New: effective seller ID helper

src/actions/seller-team/
  roles.ts                         # Team role CRUD
  members.ts                       # Member management
  activity.ts                      # Activity logging

src/app/[lang]/(dashboard-layout)/dashboards/seller/team/
  page.tsx                         # Team overview
  roles/
    page.tsx                       # Role list
    [id]/page.tsx                  # Role editor
  members/
    page.tsx                       # Member list
    [id]/page.tsx                  # Member detail
  invite/
    page.tsx                       # Invitation form

src/components/seller-team/
  team-role-editor.tsx
  team-member-list.tsx
  permission-picker.tsx
  activity-log.tsx
```
