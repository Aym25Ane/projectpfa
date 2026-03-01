/**
 * Ensure `delivery:view` permission exists and is assigned to the seller role.
 *
 * Safe to run multiple times.
 *
 * Usage:
 *   node scripts/add-seller-delivery-view-permission.js
 */

/* eslint-disable @typescript-eslint/no-require-imports */

require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

const DELIVERY_VIEW_PERMISSION = {
  name: "delivery:view",
  module: "delivery",
  description: "View delivery list and tracking",
}

async function ensurePermission() {
  const existing = await prisma.permission.findUnique({
    where: { name: DELIVERY_VIEW_PERMISSION.name },
  })

  if (existing) {
    console.log(`⏭ Permission exists: ${existing.name}`)
    return existing
  }

  const created = await prisma.permission.create({
    data: DELIVERY_VIEW_PERMISSION,
  })

  console.log(`✅ Created permission: ${created.name}`)
  return created
}

async function ensureRolePermission(roleName, permissionId) {
  const role = await prisma.role.findUnique({
    where: { name: roleName },
    select: { id: true, name: true },
  })

  if (!role) {
    console.log(`⚠ Role not found: ${roleName}`)
    return { role: null, linked: false }
  }

  const existing = await prisma.rolePermission.findUnique({
    where: {
      roleId_permissionId: {
        roleId: role.id,
        permissionId,
      },
    },
    select: { roleId: true },
  })

  if (existing) {
    console.log(`⏭ Already linked: ${role.name} -> delivery:view`)
    return { role, linked: false }
  }

  await prisma.rolePermission.create({
    data: {
      roleId: role.id,
      permissionId,
    },
  })

  console.log(`✅ Linked: ${role.name} -> delivery:view`)
  return { role, linked: true }
}

async function refreshRoleUsersSessions(roleId, roleName) {
  const userRoles = await prisma.userRole.findMany({
    where: { roleId },
    select: { userId: true },
  })

  if (userRoles.length === 0) {
    console.log(`ℹ No users in role: ${roleName}`)
    return 0
  }

  let refreshed = 0

  for (const { userId } of userRoles) {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
      select: { sessionVersion: true },
    })

    await prisma.userRoleUpdate.create({
      data: {
        userId,
        version: updated.sessionVersion,
      },
    })

    refreshed++
  }

  console.log(
    `↻ Refreshed sessions for ${refreshed} user(s) in role: ${roleName}`
  )
  return refreshed
}

async function main() {
  console.log("🔐 Seller Delivery Permission Sync")
  console.log("=================================")

  const permission = await ensurePermission()

  // Primary requirement from issue: assign to seller role
  const sellerResult = await ensureRolePermission("seller", permission.id)

  // Optional alignment: keep admin role able to access delivery list
  const adminResult = await ensureRolePermission("admin", permission.id)

  // Refresh sessions so new permission is applied immediately
  if (sellerResult.role) {
    await refreshRoleUsersSessions(sellerResult.role.id, sellerResult.role.name)
  }

  if (adminResult.role) {
    await refreshRoleUsersSessions(adminResult.role.id, adminResult.role.name)
  }

  console.log("\n✅ Done.")
  console.log(
    "If a user is currently logged in, they may need to refresh or sign in again."
  )
}

main()
  .catch((error) => {
    console.error("\n❌ Script failed:", error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
