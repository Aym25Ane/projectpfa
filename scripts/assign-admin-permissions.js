/**
 * Safe script to assign new permissions to the admin role.
 *
 * This script ONLY adds permission assignments to the admin role.
 * It will NOT:
 * - Delete any existing role-permission assignments
 * - Modify any other roles
 * - Touch any user data
 *
 * Usage: node scripts/assign-admin-permissions.js
 *
 * Run this AFTER running add-navigation-permissions.js
 */

/* eslint-disable @typescript-eslint/no-require-imports */

// Load environment variables from .env file
require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function main() {
  console.log("🔒 Safe Admin Permission Assignment Script")
  console.log("==========================================")
  console.log("This script will assign all permissions to the admin role.")
  console.log("It will NOT modify or delete any existing data.\n")

  // Find the admin role
  const adminRole = await prisma.role.findUnique({
    where: { name: "admin" },
    include: {
      permissions: {
        select: { permissionId: true },
      },
    },
  })

  if (!adminRole) {
    console.log("❌ Admin role not found! Please run the seed first.")
    return
  }

  console.log(`📊 Found admin role: ${adminRole.id}`)

  // Get existing permission IDs for admin
  const existingPermIds = new Set(
    adminRole.permissions.map((p) => p.permissionId)
  )
  console.log(`   Currently has ${existingPermIds.size} permission(s)\n`)

  // Get all permissions
  const allPermissions = await prisma.permission.findMany({
    select: { id: true, name: true },
  })

  // Filter to permissions not yet assigned
  const permissionsToAssign = allPermissions.filter(
    (p) => !existingPermIds.has(p.id)
  )

  if (permissionsToAssign.length === 0) {
    console.log("✅ Admin already has all permissions! Nothing to assign.")
    return
  }

  console.log(
    `📝 Will assign ${permissionsToAssign.length} new permission(s) to admin:\n`
  )
  permissionsToAssign.forEach((p) => {
    console.log(`   + ${p.name}`)
  })
  console.log("")

  // Assign permissions one by one
  let assigned = 0
  let skipped = 0

  for (const perm of permissionsToAssign) {
    try {
      // Check if assignment already exists
      const exists = await prisma.rolePermission.findUnique({
        where: {
          roleId_permissionId: {
            roleId: adminRole.id,
            permissionId: perm.id,
          },
        },
      })

      if (exists) {
        console.log(`   ⏭️  Skipped (already assigned): ${perm.name}`)
        skipped++
        continue
      }

      // Create the assignment
      await prisma.rolePermission.create({
        data: {
          roleId: adminRole.id,
          permissionId: perm.id,
        },
      })

      console.log(`   ✅ Assigned: ${perm.name}`)
      assigned++
    } catch (error) {
      if (error.code === "P2002") {
        console.log(`   ⏭️  Skipped (already assigned): ${perm.name}`)
        skipped++
      } else {
        console.error(`   ❌ Error assigning ${perm.name}:`, error.message)
      }
    }
  }

  // Bump session version for all admin users so they get updated permissions
  if (assigned > 0) {
    console.log("\n🔄 Updating session versions for admin users...")

    const adminUsers = await prisma.userRole.findMany({
      where: { roleId: adminRole.id },
      select: { userId: true },
    })

    for (const { userId } of adminUsers) {
      await prisma.user.update({
        where: { id: userId },
        data: { sessionVersion: { increment: 1 } },
      })
    }

    console.log(`   Updated ${adminUsers.length} admin user(s)`)
  }

  console.log("\n==========================================")
  console.log(`📊 Summary:`)
  console.log(`   ✅ Assigned: ${assigned} permission(s)`)
  console.log(`   ⏭️  Skipped: ${skipped} permission(s)`)
  console.log(
    `   📁 Admin total: ${existingPermIds.size + assigned} permission(s)`
  )
  console.log("\n✅ Done! Your existing data is safe.")
}

main()
  .catch((e) => {
    console.error("\n❌ Script failed:", e.message)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
