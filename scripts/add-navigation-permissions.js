/**
 * Safe script to add new navigation permissions to the database.
 *
 * This script ONLY adds new permissions - it will NOT:
 * - Delete any existing permissions
 * - Modify any existing permissions
 * - Touch any user data, roles, or role assignments
 *
 * Usage: node scripts/add-navigation-permissions.js
 *
 * You can run this script multiple times safely - it will skip permissions that already exist.
 */

/* eslint-disable @typescript-eslint/no-require-imports */

// Load environment variables from .env file
require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

// New permissions to add for navigation access control
const NEW_PERMISSIONS = [
  // Analytics
  {
    name: "analytics:view",
    module: "analytics",
    description: "View analytics and reports",
  },

  // Variants
  {
    name: "variants:view",
    module: "variants",
    description: "View variant types (colors, sizes)",
  },
  {
    name: "variants:manage",
    module: "variants",
    description: "Manage variant types",
  },

  // Product Variants
  {
    name: "product-variants:view",
    module: "product-variants",
    description: "View product variants",
  },
  {
    name: "product-variants:manage",
    module: "product-variants",
    description: "Manage product variants",
  },

  // Returns
  { name: "returns:view", module: "returns", description: "View returns" },
  { name: "returns:create", module: "returns", description: "Create returns" },

  // Stock
  { name: "stock:view", module: "stock", description: "View main stock" },
  { name: "stock:manage", module: "stock", description: "Manage main stock" },
  {
    name: "stock:transfer",
    module: "stock",
    description: "Transfer stock between locations",
  },

  // Stock Requests
  {
    name: "stock-requests:view",
    module: "stock-requests",
    description: "View stock requests",
  },
  {
    name: "stock-requests:create",
    module: "stock-requests",
    description: "Create stock requests",
  },
  {
    name: "stock-requests:approve",
    module: "stock-requests",
    description: "Approve stock requests",
  },

  // Stock Movements
  {
    name: "stock-movements:view",
    module: "stock-movements",
    description: "View stock movement history",
  },

  // Delivery Fees
  {
    name: "delivery-fees:view",
    module: "delivery-fees",
    description: "View delivery fees",
  },
  {
    name: "delivery-fees:manage",
    module: "delivery-fees",
    description: "Manage delivery fees",
  },

  // Force confirm policies
  {
    name: "orders:force-confirm:manage",
    module: "orders",
    description: "Manage force confirm risk policies",
  },

  // Delivery List
  {
    name: "delivery:view",
    module: "delivery",
    description: "View delivery list and tracking",
  },
  {
    name: "delivery:manage",
    module: "delivery",
    description: "Manage delivery orders and status updates",
  },

  // Delivery Companies
  {
    name: "delivery-companies:view",
    module: "delivery-companies",
    description: "View delivery companies",
  },
  {
    name: "delivery-companies:manage",
    module: "delivery-companies",
    description: "Manage delivery companies and cities",
  },

  // Customers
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

  // Users (additional)
  { name: "users:manage", module: "users", description: "Manage users" },

  // Support
  {
    name: "support:view",
    module: "support",
    description: "View support tickets",
  },
  {
    name: "support:manage",
    module: "support",
    description: "Manage support tickets",
  },

  // Automation
  {
    name: "automation:view",
    module: "automation",
    description: "View automated processes",
  },
  {
    name: "automation:manage",
    module: "automation",
    description: "Manage automated processes",
  },

  // POS
  { name: "pos:access", module: "pos", description: "Access POS system" },

  // Alerts & Notifications
  { name: "alerts:view", module: "alerts", description: "View alerts" },
  {
    name: "notifications:view",
    module: "notifications",
    description: "View notifications",
  },

  // Reports
  { name: "reports:view", module: "reports", description: "View reports" },

  // Inventory (Seller specific)
  {
    name: "inventory:view",
    module: "inventory",
    description: "View inventory overview",
  },

  // Profile & Settings
  {
    name: "profile:view",
    module: "account",
    description: "View and edit own profile",
  },
  {
    name: "settings:view",
    module: "account",
    description: "View and edit own settings",
  },
]

async function main() {
  console.log("🔒 Safe Permission Addition Script")
  console.log("===================================")
  console.log("This script will ONLY add new permissions.")
  console.log("It will NOT modify or delete any existing data.\n")

  // First, get all existing permission names
  const existingPermissions = await prisma.permission.findMany({
    select: { name: true },
  })
  const existingNames = new Set(existingPermissions.map((p) => p.name))

  console.log(
    `📊 Found ${existingNames.size} existing permissions in database.\n`
  )

  // Filter to only new permissions
  const permissionsToAdd = NEW_PERMISSIONS.filter(
    (p) => !existingNames.has(p.name)
  )

  if (permissionsToAdd.length === 0) {
    console.log("✅ All permissions already exist! Nothing to add.")
    return
  }

  console.log(`📝 Will add ${permissionsToAdd.length} new permission(s):\n`)
  permissionsToAdd.forEach((p) => {
    console.log(`   + ${p.name} (${p.module})`)
  })
  console.log("")

  // Add new permissions one by one
  let added = 0
  let skipped = 0

  for (const perm of permissionsToAdd) {
    try {
      // Double-check it doesn't exist (race condition safety)
      const exists = await prisma.permission.findUnique({
        where: { name: perm.name },
      })

      if (exists) {
        console.log(`   ⏭️  Skipped (already exists): ${perm.name}`)
        skipped++
        continue
      }

      // Create the new permission
      await prisma.permission.create({
        data: {
          name: perm.name,
          module: perm.module,
          description: perm.description,
        },
      })

      console.log(`   ✅ Added: ${perm.name}`)
      added++
    } catch (error) {
      // Handle unique constraint violation (permission already exists)
      if (error.code === "P2002") {
        console.log(`   ⏭️  Skipped (already exists): ${perm.name}`)
        skipped++
      } else {
        console.error(`   ❌ Error adding ${perm.name}:`, error.message)
      }
    }
  }

  console.log("\n===================================")
  console.log(`📊 Summary:`)
  console.log(`   ✅ Added: ${added} permission(s)`)
  console.log(`   ⏭️  Skipped: ${skipped} permission(s)`)
  console.log(`   📁 Total in database: ${existingNames.size + added}`)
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
