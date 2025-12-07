/**
 * Script to add customers:view and customers:manage permissions to the database
 * and assign them to the manager role.
 *
 * Usage: node scripts/add-customers-permission.js
 */

/* eslint-disable @typescript-eslint/no-require-imports */

// Load environment variables from .env file
require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

const CUSTOMER_PERMISSIONS = [
  {
    name: "customers:view",
    module: "customers",
    description: "View customers",
  },
  {
    name: "customers:manage",
    module: "customers",
    description: "Manage customers (blacklist, loyalty, etc.)",
  },
]

async function main() {
  console.log("🔒 Adding Customers Permissions Script")
  console.log("======================================\n")

  // Step 1: Add permissions if they don't exist
  console.log("Step 1: Adding permissions to database...\n")

  const addedPermissions = []

  for (const perm of CUSTOMER_PERMISSIONS) {
    try {
      const exists = await prisma.permission.findUnique({
        where: { name: perm.name },
      })

      if (exists) {
        console.log(`   ⏭️  Permission already exists: ${perm.name}`)
        addedPermissions.push(exists)
      } else {
        const created = await prisma.permission.create({
          data: perm,
        })
        console.log(`   ✅ Created permission: ${perm.name}`)
        addedPermissions.push(created)
      }
    } catch (error) {
      if (error.code === "P2002") {
        console.log(`   ⏭️  Permission already exists: ${perm.name}`)
        const existing = await prisma.permission.findUnique({
          where: { name: perm.name },
        })
        if (existing) addedPermissions.push(existing)
      } else {
        console.error(`   ❌ Error with ${perm.name}:`, error.message)
      }
    }
  }

  // Step 2: Find the manager role
  console.log("\nStep 2: Finding manager role...\n")

  const managerRole = await prisma.role.findFirst({
    where: { name: "manager" },
    include: {
      permissions: {
        include: { permission: true },
      },
    },
  })

  if (!managerRole) {
    console.log("   ❌ Manager role not found in database!")
    console.log("   Please make sure the manager role exists.")
    return
  }

  console.log(`   ✅ Found manager role (ID: ${managerRole.id})`)

  // Step 3: Assign permissions to manager role
  console.log("\nStep 3: Assigning permissions to manager role...\n")

  const existingPermissionNames = new Set(
    managerRole.permissions.map((rp) => rp.permission.name)
  )

  for (const perm of addedPermissions) {
    if (existingPermissionNames.has(perm.name)) {
      console.log(`   ⏭️  Manager already has: ${perm.name}`)
    } else {
      try {
        await prisma.rolePermission.create({
          data: {
            roleId: managerRole.id,
            permissionId: perm.id,
          },
        })
        console.log(`   ✅ Assigned to manager: ${perm.name}`)
      } catch (error) {
        if (error.code === "P2002") {
          console.log(`   ⏭️  Already assigned: ${perm.name}`)
        } else {
          console.error(`   ❌ Error assigning ${perm.name}:`, error.message)
        }
      }
    }
  }

  // Step 4: Also assign to admin role (if exists and doesn't have ALL permissions automatically)
  console.log("\nStep 4: Checking admin role...\n")

  const adminRole = await prisma.role.findFirst({
    where: { name: "admin" },
    include: {
      permissions: {
        include: { permission: true },
      },
    },
  })

  if (adminRole) {
    const adminExistingNames = new Set(
      adminRole.permissions.map((rp) => rp.permission.name)
    )

    for (const perm of addedPermissions) {
      if (adminExistingNames.has(perm.name)) {
        console.log(`   ⏭️  Admin already has: ${perm.name}`)
      } else {
        try {
          await prisma.rolePermission.create({
            data: {
              roleId: adminRole.id,
              permissionId: perm.id,
            },
          })
          console.log(`   ✅ Assigned to admin: ${perm.name}`)
        } catch (error) {
          if (error.code === "P2002") {
            console.log(`   ⏭️  Already assigned to admin: ${perm.name}`)
          } else {
            console.error(
              `   ❌ Error assigning to admin ${perm.name}:`,
              error.message
            )
          }
        }
      }
    }
  } else {
    console.log("   ℹ️  Admin role not found (may use ALL permissions)")
  }

  console.log("\n======================================")
  console.log("✅ Done! Customers permissions have been added.")
  console.log("\nNote: You may need to sign out and sign back in")
  console.log("for the permission changes to take effect.")
}

main()
  .catch((e) => {
    console.error("\n❌ Script failed:", e.message)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
