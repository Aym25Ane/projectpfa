// Script to add withdrawal permissions to the database
// Run with: node scripts/add-withdrawal-permissions.js

// Load environment variables
require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")
const prisma = createPrismaClient()

async function main() {
  console.log("Adding withdrawal permissions...")

  const permissions = [
    {
      name: "withdrawals:view",
      module: "withdrawals",
      description: "View own withdrawal requests",
    },
    {
      name: "withdrawals:create",
      module: "withdrawals",
      description: "Create withdrawal requests",
    },
    {
      name: "withdrawals:cancel",
      module: "withdrawals",
      description: "Cancel own pending withdrawal requests",
    },
    {
      name: "withdrawals:manage",
      module: "withdrawals",
      description: "Review and process all withdrawal requests (admin)",
    },
    {
      name: "withdrawals:approve",
      module: "withdrawals",
      description: "Approve or reject withdrawal requests",
    },
    {
      name: "withdrawals:pay",
      module: "withdrawals",
      description: "Mark withdrawals as paid",
    },
  ]

  // Add permissions
  for (const p of permissions) {
    await prisma.permission.upsert({
      where: { name: p.name },
      update: { description: p.description, module: p.module },
      create: p,
    })
    console.log("✓ Added permission:", p.name)
  }

  // Get seller role and add permissions
  const sellerRole = await prisma.role.findFirst({ where: { name: "seller" } })
  if (sellerRole) {
    const sellerPerms = await prisma.permission.findMany({
      where: {
        name: {
          in: ["withdrawals:view", "withdrawals:create", "withdrawals:cancel"],
        },
      },
    })
    for (const perm of sellerPerms) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: sellerRole.id, permissionId: perm.id },
        },
        update: {},
        create: { roleId: sellerRole.id, permissionId: perm.id },
      })
    }
    console.log("✓ Added seller withdrawal permissions")
  } else {
    console.log("⚠ Seller role not found")
  }

  // Get admin role and add all withdrawal permissions
  const adminRole = await prisma.role.findFirst({ where: { name: "admin" } })
  if (adminRole) {
    const allPerms = await prisma.permission.findMany({
      where: { module: "withdrawals" },
    })
    for (const perm of allPerms) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: { roleId: adminRole.id, permissionId: perm.id },
        },
        update: {},
        create: { roleId: adminRole.id, permissionId: perm.id },
      })
    }
    console.log("✓ Added admin withdrawal permissions")
  } else {
    console.log("⚠ Admin role not found")
  }

  // Get manager role and add manage/approve permissions
  const managerRole = await prisma.role.findFirst({
    where: { name: "manager" },
  })
  if (managerRole) {
    const managerPerms = await prisma.permission.findMany({
      where: { name: { in: ["withdrawals:manage", "withdrawals:approve"] } },
    })
    for (const perm of managerPerms) {
      await prisma.rolePermission.upsert({
        where: {
          roleId_permissionId: {
            roleId: managerRole.id,
            permissionId: perm.id,
          },
        },
        update: {},
        create: { roleId: managerRole.id, permissionId: perm.id },
      })
    }
    console.log("✓ Added manager withdrawal permissions")
  } else {
    console.log("⚠ Manager role not found")
  }

  await prisma.$disconnect()
  console.log("\n✅ Done! Withdrawal permissions added successfully.")
}

main().catch((e) => {
  console.error("Error:", e)
  process.exit(1)
})
