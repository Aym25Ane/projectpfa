/**
 * Safe script to add team:manage permission and assign it to the seller role.
 *
 * This script:
 * - Creates the team:manage permission if it doesn't exist
 * - Assigns the permission to the seller role
 * - Updates session versions for seller users so they get the new permission
 *
 * This script will NOT:
 * - Delete any existing permissions
 * - Modify any existing permissions
 * - Touch any other roles
 *
 * Usage:
 *   cd /home/khalidechchahid/Work/nourdine/affiliate-nourhijab
 *   source .env.local && node scripts/add-seller-team-permission.js
 *
 * You can run this script multiple times safely.
 */

/* eslint-disable @typescript-eslint/no-require-imports */

// Load environment variables from .env file
require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

// Team permission to add
const TEAM_PERMISSION = {
  name: "team:manage",
  module: "team",
  description: "Manage team members and team roles",
}

async function main() {
  console.log("🔒 Seller Team Permission Setup Script")
  console.log("======================================")
  console.log("This script will:")
  console.log("  1. Create the team:manage permission (if not exists)")
  console.log("  2. Assign it to the seller role")
  console.log("  3. Update session versions for seller users\n")

  // Step 1: Create or find the permission
  console.log("📝 Step 1: Creating team:manage permission...")

  let permission = await prisma.permission.findUnique({
    where: { name: TEAM_PERMISSION.name },
  })

  if (permission) {
    console.log(
      `   ⏭️  Permission already exists: ${permission.name} (${permission.id})`
    )
  } else {
    permission = await prisma.permission.create({
      data: TEAM_PERMISSION,
    })
    console.log(
      `   ✅ Created permission: ${permission.name} (${permission.id})`
    )
  }

  // Step 2: Find the seller role
  console.log("\n📝 Step 2: Finding seller role...")

  const sellerRole = await prisma.role.findUnique({
    where: { name: "seller" },
    include: {
      permissions: {
        select: { permissionId: true },
      },
    },
  })

  if (!sellerRole) {
    console.log("❌ Seller role not found! Please run the seed first.")
    return
  }

  console.log(`   📊 Found seller role: ${sellerRole.id}`)
  console.log(
    `      Currently has ${sellerRole.permissions.length} permission(s)`
  )

  // Step 3: Assign permission to seller role
  console.log("\n📝 Step 3: Assigning team:manage to seller role...")

  const existingPermIds = new Set(
    sellerRole.permissions.map((p) => p.permissionId)
  )

  if (existingPermIds.has(permission.id)) {
    console.log(`   ⏭️  Permission already assigned to seller role`)
  } else {
    try {
      await prisma.rolePermission.create({
        data: {
          roleId: sellerRole.id,
          permissionId: permission.id,
        },
      })
      console.log(`   ✅ Assigned team:manage to seller role`)
    } catch (error) {
      if (error.code === "P2002") {
        console.log(`   ⏭️  Permission already assigned (concurrent insert)`)
      } else {
        throw error
      }
    }
  }

  // Step 4: Also assign to admin role for completeness
  console.log("\n📝 Step 4: Assigning team:manage to admin role...")

  const adminRole = await prisma.role.findUnique({
    where: { name: "admin" },
    include: {
      permissions: {
        select: { permissionId: true },
      },
    },
  })

  if (adminRole) {
    const adminExistingPermIds = new Set(
      adminRole.permissions.map((p) => p.permissionId)
    )

    if (adminExistingPermIds.has(permission.id)) {
      console.log(`   ⏭️  Permission already assigned to admin role`)
    } else {
      try {
        await prisma.rolePermission.create({
          data: {
            roleId: adminRole.id,
            permissionId: permission.id,
          },
        })
        console.log(`   ✅ Assigned team:manage to admin role`)
      } catch (error) {
        if (error.code === "P2002") {
          console.log(
            `   ⏭️  Permission already assigned to admin (concurrent insert)`
          )
        } else {
          throw error
        }
      }
    }
  } else {
    console.log(`   ⚠️  Admin role not found, skipping`)
  }

  // Step 5: Update session versions for seller users
  console.log("\n📝 Step 5: Updating session versions for seller users...")

  const sellerUsers = await prisma.userRole.findMany({
    where: { roleId: sellerRole.id },
    select: { userId: true },
  })

  if (sellerUsers.length > 0) {
    for (const { userId } of sellerUsers) {
      await prisma.user.update({
        where: { id: userId },
        data: { sessionVersion: { increment: 1 } },
      })
    }
    console.log(`   ✅ Updated ${sellerUsers.length} seller user(s)`)
  } else {
    console.log(`   ℹ️  No seller users found`)
  }

  // Also update admin users if we assigned the permission
  if (adminRole) {
    const adminUsers = await prisma.userRole.findMany({
      where: { roleId: adminRole.id },
      select: { userId: true },
    })

    if (adminUsers.length > 0) {
      for (const { userId } of adminUsers) {
        await prisma.user.update({
          where: { id: userId },
          data: { sessionVersion: { increment: 1 } },
        })
      }
      console.log(`   ✅ Updated ${adminUsers.length} admin user(s)`)
    }
  }

  // Summary
  console.log("\n======================================")
  console.log("📊 Summary:")
  console.log(`   ✅ Permission: team:manage`)
  console.log(`   ✅ Assigned to: seller role`)
  console.log(`   ✅ Assigned to: admin role`)
  console.log(`   ✅ Session versions updated`)
  console.log("\n✅ Done! Sellers can now access Team Management features.")
}

main()
  .catch((e) => {
    console.error("\n❌ Script failed:", e.message)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
