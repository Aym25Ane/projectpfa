// Prisma seed for baseline roles and permissions
// Usage: pnpm prisma db seed

const { PrismaClient } = require("@prisma/client")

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

  // Create a demo admin user matching the sample sign-in API
  // Note: We set explicit id "1" to match src/data/user.ts
  const demoEmail = "john.doe@example.com"
  const adminRole = roles.find((r) => r.name === "admin")
  if (adminRole) {
    await prisma.user.upsert({
      where: { id: "1" },
      update: { email: demoEmail },
      create: {
        id: "1",
        firstName: "John",
        lastName: "Doe",
        email: demoEmail,
        // Keep in sync with src/data/user.ts and the /api/auth/sign-in route
        password: "StrongPass123",
        phone: "+15558675309",
        isVerifiedByAdmin: true,
      },
    })

    await prisma.userRole.upsert({
      where: { userId_roleId: { userId: "1", roleId: adminRole.id } },
      update: {},
      create: { userId: "1", roleId: adminRole.id },
    })
  }

  console.log("Seeded roles, permissions, and demo admin user ✅")
}

main()
  .catch((e) => {
    console.error(e)
    process.exit(1)
  })
  .finally(async () => {
    await prisma.$disconnect()
  })
