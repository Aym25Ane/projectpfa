// Safe script to add missing RBAC permissions and role links
// Run with: node scripts/add-missing-rbac-permissions.js

/* eslint-disable @typescript-eslint/no-require-imports */

require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

const MISSING_PERMISSIONS = [
  {
    name: "automation:manage",
    module: "automation",
    description: "Manage automated processes",
  },
  {
    name: "bl:view",
    module: "bl",
    description: "View bon de livraison",
  },
  {
    name: "bl:create",
    module: "bl",
    description: "Create bon de livraison",
  },
  {
    name: "bl:manage",
    module: "bl",
    description: "Create/manage bon de livraison",
  },
  {
    name: "team:manage",
    module: "team",
    description: "Manage team members and roles",
  },
]

async function ensureRolePermissions(roleName, permissionNames) {
  const role = await prisma.role.findFirst({ where: { name: roleName } })
  if (!role) {
    console.log(`⚠ Role not found: ${roleName}`)
    return
  }

  const permissions = await prisma.permission.findMany({
    where: { name: { in: permissionNames } },
    select: { id: true, name: true },
  })

  for (const permission of permissions) {
    await prisma.rolePermission.upsert({
      where: {
        roleId_permissionId: {
          roleId: role.id,
          permissionId: permission.id,
        },
      },
      update: {},
      create: {
        roleId: role.id,
        permissionId: permission.id,
      },
    })
  }

  console.log(
    `✓ ${roleName}: linked ${permissions.length} permission(s) (${permissions
      .map((p) => p.name)
      .join(", ")})`
  )

  // Invalidate cached permissions for users holding this role
  const usersInRole = await prisma.userRole.findMany({
    where: { roleId: role.id },
    select: { userId: true },
  })

  for (const { userId } of usersInRole) {
    const updated = await prisma.user.update({
      where: { id: userId },
      data: { sessionVersion: { increment: 1 } },
      select: { sessionVersion: true },
    })

    await prisma.userRoleUpdate.create({
      data: { userId, version: updated.sessionVersion },
    })
  }

  console.log(`↻ ${roleName}: refreshed ${usersInRole.length} user session(s)`)
}

async function main() {
  console.log("🔐 Adding missing RBAC permissions...\n")

  for (const permission of MISSING_PERMISSIONS) {
    await prisma.permission.upsert({
      where: { name: permission.name },
      update: {
        module: permission.module,
        description: permission.description,
      },
      create: permission,
    })
    console.log(`✓ ensured permission: ${permission.name}`)
  }

  console.log("\n🔗 Ensuring role-permission links...")

  await ensureRolePermissions("admin", [
    "automation:manage",
    "bl:view",
    "bl:create",
    "bl:manage",
    "team:manage",
  ])

  // Keep manager automation capability aligned with role policy usage
  await ensureRolePermissions("manager", [
    "automation:manage",
    "bl:view",
    "bl:create",
    "bl:manage",
  ])

  // Seller team section needs this permission in many deployments
  await ensureRolePermissions("seller", ["team:manage"])

  console.log("\n✅ Missing RBAC permissions sync complete.")
}

main()
  .catch((error) => {
    console.error("❌ Failed to sync missing RBAC permissions:", error)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
