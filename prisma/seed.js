// Prisma seed for baseline roles and permissions
// Usage: pnpm prisma db seed

const { PrismaClient } = require("@prisma/client")
const bcrypt = require("bcryptjs")

const prisma = new PrismaClient()

const PERMISSIONS = [
  // dashboard access
  { name: "dashboard:admin:access", module: "dashboard" },
  { name: "dashboard:seller:access", module: "dashboard" },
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
]

const ROLES = [
  { name: "admin", description: "System administrator", isSystem: true },
  { name: "manager", description: "Operational manager", isSystem: true },
  { name: "seller", description: "Seller user", isSystem: true },
  { name: "affiliate", description: "Affiliate supervisor", isSystem: true },
]

const ROLE_POLICIES = {
  admin: "ALL",
  manager: new Set([
    "products:view",
    "products:create",
    "products:update",
    "orders:view",
    "orders:update",
    "categories:view",
    "purchases:view",
    "purchases:create",
    "commissions:view",
  ]),
  seller: new Set([
    "dashboard:seller:access",
    "products:view",
    "orders:create",
    "orders:view",
  ]),
  affiliate: new Set(["orders:view", "commissions:view"]),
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

  // Create demo users with hashed passwords
  const hashedPassword = await bcrypt.hash("password123", 12)
  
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

    const adminUser = await prisma.user.findUnique({ where: { email: demoEmail } })
    if (adminUser) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: adminUser.id, roleId: adminRole.id } },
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

    const sellerUser = await prisma.user.findUnique({ where: { email: sellerEmail } })
    if (sellerUser) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: sellerUser.id, roleId: sellerRole.id } },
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

    const affiliateUser = await prisma.user.findUnique({ where: { email: affiliateEmail } })
    if (affiliateUser) {
      await prisma.userRole.upsert({
        where: { userId_roleId: { userId: affiliateUser.id, roleId: affiliateRole.id } },
        update: {},
        create: { userId: affiliateUser.id, roleId: affiliateRole.id },
      })
    }
  }

  console.log("Seeded roles, permissions, and demo users ✅")
  console.log("\n📋 Test Users Created:")
  console.log("👤 Admin: admin@example.com / password123")
  console.log("👤 Seller: seller@example.com / password123")
  console.log("👤 Affiliate: affiliate@example.com / password123")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
