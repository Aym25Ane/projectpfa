// Prisma seed for baseline roles and permissions
// Usage: pnpm prisma db seed

/* eslint-disable @typescript-eslint/no-require-imports */

const bcrypt = require("bcryptjs")
const { createPrismaClient } = require("../scripts/utils/create-prisma-client")

const prisma = createPrismaClient()

const PERMISSIONS = [
  // dashboard access
  { name: "dashboard:admin:access", module: "dashboard" },
  { name: "dashboard:seller:access", module: "dashboard" },
  { name: "dashboard:warehouse:access", module: "dashboard" },
  { name: "dashboard:provider:access", module: "dashboard" },
  // products
  { name: "products:view", module: "products" },
  { name: "products:create", module: "products" },
  { name: "products:update", module: "products" },
  { name: "products:delete", module: "products" },
  // orders
  { name: "orders:view", module: "orders" },
  { name: "orders:create", module: "orders" },
  { name: "orders:update", module: "orders" },
  { name: "orders:cancel", module: "orders" },
  // users & roles
  { name: "users:view", module: "users" },
  { name: "users:assign-role", module: "users" },
  { name: "roles:manage", module: "users" },
  // categories
  { name: "categories:view", module: "products" },
  { name: "categories:manage", module: "products" },
  // purchases
  { name: "purchases:view", module: "purchases" },
  { name: "purchases:create", module: "purchases" },
  // commissions
  { name: "commissions:view", module: "commissions" },
  // warehouses
  { name: "warehouses:view", module: "warehouses" },
  { name: "warehouses:manage", module: "warehouses" },
  // warehouse stock
  { name: "warehouse-stock:view", module: "warehouse-stock" },
  { name: "warehouse-stock:manage", module: "warehouse-stock" },
]

const ROLES = [
  { name: "admin", description: "System administrator", isSystem: true },
  { name: "manager", description: "Operational manager", isSystem: true },
  { name: "seller", description: "Seller user", isSystem: true },
  { name: "affiliate", description: "Affiliate supervisor", isSystem: true },
  { name: "provider", description: "Inventory provider", isSystem: true },
]

const ROLE_POLICIES = {
  admin: "ALL",
  manager: new Set([
    "dashboard:warehouse:access",
    "products:view",
    "products:create",
    "products:update",
    "orders:view",
    "orders:create",
    "orders:update",
    "categories:view",
    "purchases:view",
    "purchases:create",
    "commissions:view",
    "warehouses:view",
    "warehouse-stock:view",
    "warehouse-stock:manage",
  ]),
  seller: new Set([
    "dashboard:seller:access",
    "products:view",
    "orders:create",
    "orders:view",
  ]),
  affiliate: new Set(["orders:view", "commissions:view"]),
  provider: new Set([
    "dashboard:provider:access",
    "products:view",
    "products:create",
    "products:update",
    "categories:view",
    "purchases:view",
    "purchases:create",
    "warehouses:view",
    "warehouse-stock:view",
    "warehouse-stock:manage",
  ]),
}

async function main() {
  // Upsert permissions
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { name: p.name },
      update: { module: p.module },
      create: { name: p.name, module: p.module },
    })
  }

  // Upsert roles
  for (const r of ROLES) {
    await prisma.role.upsert({
      where: { name: r.name },
      update: { description: r.description, isSystem: r.isSystem },
      create: r,
    })
  }

  const allPerms = await prisma.permission.findMany({
    select: { id: true, name: true },
  })
  const permByName = new Map(allPerms.map((p) => [p.name, p.id]))
  const roles = await prisma.role.findMany({ select: { id: true, name: true } })

  // Link RolePermission
  for (const role of roles) {
    const policy = ROLE_POLICIES[role.name]
    let permIds = []
    if (policy === "ALL") {
      permIds = allPerms.map((p) => p.id)
    } else if (policy instanceof Set) {
      permIds = Array.from(policy)
        .map((name) => permByName.get(name))
        .filter(Boolean)
    }

    // Clear existing links (idempotent) and re-create
    await prisma.rolePermission.deleteMany({ where: { roleId: role.id } })

    if (permIds.length) {
      await prisma.rolePermission.createMany({
        data: permIds.map((permissionId) => ({
          roleId: role.id,
          permissionId,
        })),
        skipDuplicates: true,
      })
    }
  }

  // Create demo users with hashed passwords (must meet validation: 8+ chars, letter, number)
  const hashedPassword = await bcrypt.hash("Password123", 12)

  // Create admin user
  const demoEmail = "admin@example.com"
  const adminRole = roles.find((r) => r.name === "admin")
  if (adminRole) {
    await prisma.user.upsert({
      where: { email: demoEmail },
      update: {
        password: hashedPassword,
        isVerifiedByAdmin: true,
      },
      create: {
        firstName: "Admin",
        lastName: "User",
        email: demoEmail,
        password: hashedPassword,
        phone: "+1234567890",
        isVerifiedByAdmin: true,
        image: "/images/avatars/male-01.svg",
      },
    })

    const adminUser = await prisma.user.findUnique({
      where: { email: demoEmail },
    })
    if (adminUser) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: { userId: adminUser.id, roleId: adminRole.id },
        },
        update: {},
        create: { userId: adminUser.id, roleId: adminRole.id },
      })
    }
  }

  // Create seller user
  const sellerEmail = "seller@example.com"
  const sellerRole = roles.find((r) => r.name === "seller")
  if (sellerRole) {
    await prisma.user.upsert({
      where: { email: sellerEmail },
      update: {
        password: hashedPassword,
        isVerifiedByAdmin: true,
      },
      create: {
        firstName: "Seller",
        lastName: "User",
        email: sellerEmail,
        password: hashedPassword,
        phone: "+1234567891",
        isVerifiedByAdmin: true,
        image: "/images/avatars/female-01.svg",
      },
    })

    const sellerUser = await prisma.user.findUnique({
      where: { email: sellerEmail },
    })
    if (sellerUser) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: { userId: sellerUser.id, roleId: sellerRole.id },
        },
        update: {},
        create: { userId: sellerUser.id, roleId: sellerRole.id },
      })
    }
  }

  // Create affiliate user
  const affiliateEmail = "affiliate@example.com"
  const affiliateRole = roles.find((r) => r.name === "affiliate")
  if (affiliateRole) {
    await prisma.user.upsert({
      where: { email: affiliateEmail },
      update: {
        password: hashedPassword,
        isVerifiedByAdmin: true,
      },
      create: {
        firstName: "Affiliate",
        lastName: "User",
        email: affiliateEmail,
        password: hashedPassword,
        phone: "+1234567892",
        isVerifiedByAdmin: true,
        image: "/images/avatars/male-02.svg",
        commissionRate: 10.0,
      },
    })

    const affiliateUser = await prisma.user.findUnique({
      where: { email: affiliateEmail },
    })
    if (affiliateUser) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: { userId: affiliateUser.id, roleId: affiliateRole.id },
        },
        update: {},
        create: { userId: affiliateUser.id, roleId: affiliateRole.id },
      })
    }
  }

  // Create manager user for warehouse
  const managerEmail = "manager@example.com"
  const managerRole = roles.find((r) => r.name === "manager")
  if (managerRole) {
    await prisma.user.upsert({
      where: { email: managerEmail },
      update: {
        password: hashedPassword,
        isVerifiedByAdmin: true,
      },
      create: {
        firstName: "Warehouse",
        lastName: "Manager",
        email: managerEmail,
        password: hashedPassword,
        phone: "+1234567893",
        isVerifiedByAdmin: true,
        image: "/images/avatars/female-02.svg",
      },
    })

    const managerUser = await prisma.user.findUnique({
      where: { email: managerEmail },
    })
    if (managerUser) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: { userId: managerUser.id, roleId: managerRole.id },
        },
        update: {},
        create: { userId: managerUser.id, roleId: managerRole.id },
      })

      // Create demo warehouse with this manager
      await prisma.warehouse.upsert({
        where: { managerId: managerUser.id },
        update: {
          name: "Main Warehouse",
          address: "123 Storage Street",
          city: "New York",
          isActive: true,
        },
        create: {
          name: "Main Warehouse",
          address: "123 Storage Street",
          city: "New York",
          managerId: managerUser.id,
          isActive: true,
        },
      })
    }
  }

  // Create provider user
  const providerEmail = "provider@example.com"
  const providerRole = roles.find((r) => r.name === "provider")
  if (providerRole) {
    await prisma.user.upsert({
      where: { email: providerEmail },
      update: {
        password: hashedPassword,
        isVerifiedByAdmin: true,
      },
      create: {
        firstName: "Inventory",
        lastName: "Provider",
        email: providerEmail,
        password: hashedPassword,
        phone: "+1234567894",
        isVerifiedByAdmin: true,
        image: "/images/avatars/male-03.svg",
      },
    })

    const providerUser = await prisma.user.findUnique({
      where: { email: providerEmail },
    })
    if (providerUser) {
      await prisma.userRole.upsert({
        where: {
          userId_roleId: { userId: providerUser.id, roleId: providerRole.id },
        },
        update: {},
        create: { userId: providerUser.id, roleId: providerRole.id },
      })
    }
  }

  // Create demo delivery fees
  const warehouse = await prisma.warehouse.findFirst()
  if (warehouse) {
    // Default inter-city delivery fee
    await prisma.deliveryFee.upsert({
      where: { reference: "default-intercity" },
      update: {
        city: "Default",
        fee: 10.0,
        returnFee: 5.0,
        isDefault: true,
      },
      create: {
        reference: "default-intercity",
        city: "Default",
        fee: 10.0,
        returnFee: 5.0,
        isDefault: true,
      },
    })

    // Local delivery from warehouse
    await prisma.deliveryFee.upsert({
      where: { reference: "warehouse-local-ny" },
      update: {
        city: "New York",
        warehouseId: warehouse.id,
        fee: 5.0,
        returnFee: 2.5,
        isDefault: false,
      },
      create: {
        reference: "warehouse-local-ny",
        city: "New York",
        warehouseId: warehouse.id,
        fee: 5.0,
        returnFee: 2.5,
        isDefault: false,
      },
    })
  }

  console.log(
    "Seeded roles, permissions, demo users, warehouse, and delivery fees ✅"
  )
  console.log("\n📋 Test Users Created:")
  console.log("👤 Admin: admin@example.com / Password123")
  console.log("👤 Seller: seller@example.com / Password123")
  console.log("👤 Affiliate: affiliate@example.com / Password123")
  console.log("🏢 Warehouse Manager: manager@example.com / Password123")
  console.log("📦 Inventory Provider: provider@example.com / Password123")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
