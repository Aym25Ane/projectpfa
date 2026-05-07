// scripts/add-delivery-personnel-permissions.js
// Run with: node scripts/add-delivery-personnel-permissions.js

/* eslint-disable @typescript-eslint/no-require-imports */

// Load environment variables from .env file
require("dotenv").config()

const { createPrismaClient } = require("./utils/create-prisma-client")

const prisma = createPrismaClient()

async function bumpSessionsForRole(roleId) {
  const userRoles = await prisma.userRole.findMany({
    where: { roleId },
    select: { userId: true },
  })

  const userIds = Array.from(new Set(userRoles.map((entry) => entry.userId)))
  if (userIds.length === 0) {
    return
  }

  await prisma.user.updateMany({
    where: {
      id: { in: userIds },
    },
    data: {
      sessionVersion: {
        increment: 1,
      },
    },
  })
}

const DELIVERY_PERMISSIONS = [
  // Dashboard Access
  {
    name: "dashboard:delivery:access",
    description: "Access the delivery personnel dashboard",
    module: "delivery",
  },

  // Delivery Operations
  {
    name: "delivery:view-available",
    description: "View orders available for delivery in the same city",
    module: "delivery",
  },
  {
    name: "delivery:request",
    description: "Request to deliver an order",
    module: "delivery",
  },
  {
    name: "delivery:view-assigned",
    description: "View own assigned deliveries",
    module: "delivery",
  },
  {
    name: "delivery:update-status",
    description: "Update delivery status",
    module: "delivery",
  },
  {
    name: "delivery:scan-barcode",
    description: "Use barcode scanner for delivery verification",
    module: "delivery",
  },
  {
    name: "delivery:collect-cod",
    description: "Collect cash on delivery payments",
    module: "delivery",
  },
  {
    name: "delivery:complete-delivery",
    description: "Mark deliveries as completed with proof",
    module: "delivery",
  },

  // History & Profile
  {
    name: "delivery:view-history",
    description: "View own delivery history",
    module: "delivery",
  },
  {
    name: "delivery:view-earnings",
    description: "View own earnings and performance metrics",
    module: "delivery",
  },

  // Shift Management
  {
    name: "delivery:manage-shift",
    description: "Start and end work shifts",
    module: "delivery",
  },
  {
    name: "delivery:toggle-availability",
    description: "Toggle availability status",
    module: "delivery",
  },

  // Admin permissions for managing delivery personnel
  {
    name: "delivery:manage-personnel",
    description: "Manage delivery personnel accounts",
    module: "delivery",
  },
  {
    name: "delivery:approve-requests",
    description: "Approve or reject delivery requests",
    module: "delivery",
  },
  {
    name: "delivery:assign-orders",
    description: "Assign orders to delivery personnel",
    module: "delivery",
  },
  {
    name: "delivery:view-all",
    description: "View all internal deliveries across all personnel",
    module: "delivery",
  },
]

async function main() {
  console.log("🚀 Adding delivery personnel permissions...")

  // Create permissions
  for (const perm of DELIVERY_PERMISSIONS) {
    const existing = await prisma.permission.findUnique({
      where: { name: perm.name },
    })

    if (existing) {
      console.log(`⏭️  Permission "${perm.name}" already exists`)
    } else {
      await prisma.permission.create({
        data: perm,
      })
      console.log(`✅ Created permission: ${perm.name}`)
    }
  }

  // Create or update DELIVERY_PERSONNEL role
  const deliveryPersonnelPermissions = DELIVERY_PERMISSIONS.filter(
    (p) =>
      !p.name.includes("manage-personnel") &&
      !p.name.includes("approve-requests") &&
      !p.name.includes("assign-orders") &&
      !p.name.includes("view-all")
  ).map((p) => p.name)

  let deliveryRole = await prisma.role.findUnique({
    where: { name: "DELIVERY_PERSONNEL" },
  })

  if (!deliveryRole) {
    deliveryRole = await prisma.role.create({
      data: {
        name: "DELIVERY_PERSONNEL",
        description: "Internal delivery personnel for same-city deliveries",
        isSystem: true,
      },
    })
    console.log("✅ Created DELIVERY_PERSONNEL role")
  } else {
    console.log("⏭️  DELIVERY_PERSONNEL role already exists")
  }

  // Assign permissions to role
  const permissions = await prisma.permission.findMany({
    where: {
      name: { in: deliveryPersonnelPermissions },
    },
  })

  for (const perm of permissions) {
    const existing = await prisma.rolePermission.findUnique({
      where: {
        roleId_permissionId: {
          roleId: deliveryRole.id,
          permissionId: perm.id,
        },
      },
    })

    if (!existing) {
      await prisma.rolePermission.create({
        data: {
          roleId: deliveryRole.id,
          permissionId: perm.id,
        },
      })
      console.log(`✅ Assigned "${perm.name}" to DELIVERY_PERSONNEL role`)
    }
  }

  await bumpSessionsForRole(deliveryRole.id)

  // Add admin delivery permissions to the existing admin role
  const adminRole = await prisma.role.findFirst({
    where: {
      OR: [{ name: "admin" }, { name: "ADMIN" }],
    },
  })

  if (adminRole) {
    const adminDeliveryPermissions = await prisma.permission.findMany({
      where: {
        name: {
          in: [
            "dashboard:delivery:access",
            "delivery:manage-personnel",
            "delivery:approve-requests",
            "delivery:assign-orders",
            "delivery:view-all",
          ],
        },
      },
    })

    for (const perm of adminDeliveryPermissions) {
      const existing = await prisma.rolePermission.findUnique({
        where: {
          roleId_permissionId: {
            roleId: adminRole.id,
            permissionId: perm.id,
          },
        },
      })

      if (!existing) {
        await prisma.rolePermission.create({
          data: {
            roleId: adminRole.id,
            permissionId: perm.id,
          },
        })
        console.log(`✅ Assigned "${perm.name}" to ADMIN role`)
      }
    }

    await bumpSessionsForRole(adminRole.id)
  }

  console.log("\n✨ Delivery personnel permissions setup complete!")
}

main()
  .catch((e) => {
    console.error("Error:", e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
