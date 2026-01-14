/**
 * Script to add delivery permissions to warehouse role
 *
 * Run with: node scripts/add-warehouse-delivery-permissions.js
 */

/* eslint-disable @typescript-eslint/no-require-imports */

// Load environment variables from .env file
require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")

const db = createPrismaClient()

const WAREHOUSE_DELIVERY_PERMISSIONS = [
  {
    name: "delivery:view",
    module: "delivery",
    description: "View delivery list and tracking",
  },
  {
    name: "delivery:approve-requests",
    module: "delivery",
    description: "Approve or reject delivery personnel requests",
  },
]

async function main() {
  console.log("🚀 Adding warehouse delivery permissions...")

  // 1. Ensure permissions exist
  for (const perm of WAREHOUSE_DELIVERY_PERMISSIONS) {
    const existing = await db.permission.findUnique({
      where: { name: perm.name },
    })

    if (!existing) {
      await db.permission.create({
        data: perm,
      })
      console.log(`  ✅ Created permission: ${perm.name}`)
    } else {
      console.log(`  ⏭️ Permission exists: ${perm.name}`)
    }
  }

  // 2. Find warehouse role
  const warehouseRole = await db.role.findFirst({
    where: {
      OR: [
        { name: { contains: "warehouse", mode: "insensitive" } },
        { name: { contains: "Warehouse", mode: "insensitive" } },
      ],
    },
    include: {
      permissions: {
        include: {
          permission: true,
        },
      },
    },
  })

  if (!warehouseRole) {
    console.log("⚠️ No warehouse role found. Please create one manually.")
    return
  }

  console.log(
    `\n📦 Found warehouse role: ${warehouseRole.name} (ID: ${warehouseRole.id})`
  )

  // 3. Add permissions to warehouse role using RolePermission join table
  const existingPermNames = warehouseRole.permissions.map(
    (p) => p.permission.name
  )

  for (const perm of WAREHOUSE_DELIVERY_PERMISSIONS) {
    if (existingPermNames.includes(perm.name)) {
      console.log(`  ⏭️ Role already has: ${perm.name}`)
      continue
    }

    const permission = await db.permission.findUnique({
      where: { name: perm.name },
    })

    if (permission) {
      await db.rolePermission.create({
        data: {
          roleId: warehouseRole.id,
          permissionId: permission.id,
        },
      })
      console.log(`  ✅ Added to role: ${perm.name}`)
    }
  }

  console.log("\n✨ Done! Warehouse users can now access delivery features.")
}

main()
  .catch(console.error)
  .finally(() => db.$disconnect())
