// Prisma seed for baseline roles and permissions
// Usage: pnpm prisma db seed

/* eslint-disable @typescript-eslint/no-require-imports */

const bcrypt = require("bcryptjs")
const { createPrismaClient } = require("../scripts/utils/create-prisma-client")

const prisma = createPrismaClient()

const PERMISSIONS = [
  // ========================
  // Dashboard Access
  // ========================
  {
    name: "dashboard:admin:access",
    module: "dashboard",
    description: "Access to admin dashboard",
  },
  {
    name: "dashboard:seller:access",
    module: "dashboard",
    description: "Access to seller dashboard",
  },
  {
    name: "dashboard:warehouse:access",
    module: "dashboard",
    description: "Access to warehouse dashboard",
  },
  {
    name: "dashboard:provider:access",
    module: "dashboard",
    description: "Access to provider dashboard",
  },

  // ========================
  // Analytics
  // ========================
  {
    name: "analytics:view",
    module: "analytics",
    description: "View analytics and reports",
  },

  // ========================
  // Products
  // ========================
  { name: "products:view", module: "products", description: "View products" },
  {
    name: "products:create",
    module: "products",
    description: "Create products",
  },
  {
    name: "products:update",
    module: "products",
    description: "Update products",
  },
  {
    name: "products:delete",
    module: "products",
    description: "Delete products",
  },

  // ========================
  // Categories
  // ========================
  {
    name: "categories:view",
    module: "categories",
    description: "View categories",
  },
  {
    name: "categories:manage",
    module: "categories",
    description: "Manage categories",
  },

  // ========================
  // Variants
  // ========================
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

  // ========================
  // Product Variants
  // ========================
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

  // ========================
  // Purchases
  // ========================
  {
    name: "purchases:view",
    module: "purchases",
    description: "View purchases",
  },
  {
    name: "purchases:create",
    module: "purchases",
    description: "Create purchases",
  },

  // ========================
  // Returns
  // ========================
  { name: "returns:view", module: "returns", description: "View returns" },
  { name: "returns:create", module: "returns", description: "Create returns" },

  // ========================
  // Stock
  // ========================
  { name: "stock:view", module: "stock", description: "View main stock" },
  { name: "stock:manage", module: "stock", description: "Manage main stock" },
  {
    name: "stock:transfer",
    module: "stock",
    description: "Transfer stock between locations",
  },

  // ========================
  // Warehouse Stock
  // ========================
  {
    name: "warehouse-stock:view",
    module: "warehouse-stock",
    description: "View warehouse stock",
  },
  {
    name: "warehouse-stock:manage",
    module: "warehouse-stock",
    description: "Manage warehouse stock",
  },

  // ========================
  // Stock Requests
  // ========================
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

  // ========================
  // Stock Movements
  // ========================
  {
    name: "stock-movements:view",
    module: "stock-movements",
    description: "View stock movement history",
  },

  // ========================
  // Orders
  // ========================
  { name: "orders:view", module: "orders", description: "View orders" },
  { name: "orders:create", module: "orders", description: "Create orders" },
  { name: "orders:update", module: "orders", description: "Update orders" },
  { name: "orders:cancel", module: "orders", description: "Cancel orders" },
  {
    name: "orders:force-confirm:manage",
    module: "orders",
    description: "Manage force confirm risk policies",
  },

  // ========================
  // Delivery Fees
  // ========================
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

  // ========================
  // Delivery
  // ========================
  {
    name: "delivery:view",
    module: "delivery",
    description: "View delivery list and tracking",
  },
  {
    name: "delivery:approve-requests",
    module: "delivery",
    description: "Approve delivery requests",
  },
  {
    name: "delivery:manage",
    module: "delivery",
    description: "Manage delivery operations",
  },
  {
    name: "delivery:returns:restock",
    module: "delivery",
    description: "Scan and process returned delivery items for restocking",
  },

  // ========================
  // Delivery Companies
  // ========================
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

  // ========================
  // Customers
  // ========================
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
  {
    name: "seller:customers:view",
    module: "customers",
    description: "View seller-scoped customer CRM page",
  },

  // ========================
  // Users
  // ========================
  { name: "users:view", module: "users", description: "View users" },
  { name: "users:manage", module: "users", description: "Manage users" },
  {
    name: "users:assign-role",
    module: "users",
    description: "Assign roles to users",
  },

  // ========================
  // Roles
  // ========================
  {
    name: "roles:manage",
    module: "roles",
    description: "Manage roles and permissions",
  },

  // ========================
  // Warehouses
  // ========================
  {
    name: "warehouses:view",
    module: "warehouses",
    description: "View warehouses",
  },
  {
    name: "warehouses:manage",
    module: "warehouses",
    description: "Manage warehouses",
  },

  // ========================
  // Commissions (deprecated - kept for backward compatibility)
  // ========================
  {
    name: "commissions:view",
    module: "commissions",
    description: "View commissions",
  },

  // ========================
  // Withdrawals
  // ========================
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

  // ========================
  // Bon de Livraison (BL)
  // ========================
  {
    name: "bl:view",
    module: "bl",
    description: "View bon de livraison",
  },
  {
    name: "bl:create",
    module: "bl",
    description: "Create bon de livraison",
  },
  {
    name: "bl:manage",
    module: "bl",
    description: "Create/manage bon de livraison",
  },

  // ========================
  // Support
  // ========================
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

  // ========================
  // Automation
  // ========================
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

  // ========================
  // POS
  // ========================
  { name: "pos:access", module: "pos", description: "Access POS system" },

  // ========================
  // Alerts & Notifications
  // ========================
  { name: "alerts:view", module: "alerts", description: "View alerts" },
  {
    name: "notifications:view",
    module: "notifications",
    description: "View notifications",
  },

  // ========================
  // Reports
  // ========================
  { name: "reports:view", module: "reports", description: "View reports" },

  // ========================
  // Inventory (Seller specific)
  // ========================
  {
    name: "inventory:view",
    module: "inventory",
    description: "View inventory overview",
  },

  // ========================
  // Team Management
  // ========================
  {
    name: "team:manage",
    module: "team",
    description: "Manage team members and roles",
  },

  // ========================
  // Profile & Settings
  // ========================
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
  {
    name: "settings:manage",
    module: "account",
    description: "Manage operational settings",
  },

  // ========================
  // Content Hub
  // ========================
  {
    name: "content:view",
    module: "content",
    description: "View content hub items (announcements, tutorials)",
  },
  {
    name: "content:create",
    module: "content",
    description: "Create content hub items",
  },
  {
    name: "marketing-assets:view",
    module: "marketing-assets",
    description: "View seller marketing assets board",
  },
  {
    name: "content:update",
    module: "content",
    description: "Update content hub items",
  },
  {
    name: "content:delete",
    module: "content",
    description: "Delete content hub items",
  },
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
    // Dashboard access
    "dashboard:warehouse:access",
    // Analytics
    "analytics:view",
    // Products
    "products:view",
    "products:create",
    "products:update",
    // Categories
    "categories:view",
    // Variants
    "variants:view",
    "product-variants:view",
    // Purchases
    "purchases:view",
    "purchases:create",
    // Returns
    "returns:view",
    "returns:create",
    // Stock
    "stock:view",
    "stock:transfer",
    "warehouse-stock:view",
    "warehouse-stock:manage",
    "stock-requests:view",
    "stock-requests:create",
    "stock-requests:approve",
    "stock-movements:view",
    // Orders
    "orders:view",
    "orders:create",
    "orders:update",
    "orders:cancel",
    "orders:force-confirm:manage",
    // Delivery
    "delivery:view",
    "delivery:approve-requests",
    "delivery:manage",
    "delivery:returns:restock",
    // Customers
    "customers:view",
    "customers:manage",
    // Commissions
    "commissions:view",
    // Withdrawals
    "withdrawals:manage",
    "withdrawals:approve",
    // BL
    "bl:view",
    "bl:create",
    "bl:manage",
    // Warehouses
    "warehouses:view",
    // POS
    "pos:access",
    // Alerts & Notifications
    "alerts:view",
    "notifications:view",
    // Reports
    "reports:view",
    // Support
    "support:view",
    // Account
    "profile:view",
    "settings:view",
    "settings:manage",
  ]),
  seller: new Set([
    // Dashboard access
    "dashboard:seller:access",
    // Products
    "products:view",
    // Inventory
    "inventory:view",
    // Orders
    "orders:view",
    "orders:create",
    // Seller customers CRM
    "seller:customers:view",
    // Withdrawals
    "withdrawals:view",
    "withdrawals:create",
    "withdrawals:cancel",
    // Content Hub
    "content:view",
    "marketing-assets:view",
    // Support
    "support:view",
    // Account
    "profile:view",
    "settings:view",
  ]),
  affiliate: new Set([
    // Orders
    "orders:view",
    // Commissions
    "commissions:view",
    // Account
    "profile:view",
    "settings:view",
  ]),
  provider: new Set([
    // Dashboard access
    "dashboard:provider:access",
    // Products
    "products:view",
    "products:create",
    "products:update",
    // Categories
    "categories:view",
    // Variants
    "variants:view",
    "product-variants:view",
    // Purchases
    "purchases:view",
    "purchases:create",
    // Warehouses
    "warehouses:view",
    "warehouse-stock:view",
    "warehouse-stock:manage",
    // Account
    "profile:view",
    "settings:view",
  ]),
}

async function main() {
  // Upsert permissions
  for (const p of PERMISSIONS) {
    await prisma.permission.upsert({
      where: { name: p.name },
      update: { module: p.module, description: p.description || null },
      create: {
        name: p.name,
        module: p.module,
        description: p.description || null,
      },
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

      // Create demo warehouse with this manager (many-to-many relation)
      // First check if warehouse exists by name
      let warehouse = await prisma.warehouse.findFirst({
        where: { name: "Main Warehouse" },
      })

      if (warehouse) {
        // Update existing warehouse and connect manager
        await prisma.warehouse.update({
          where: { id: warehouse.id },
          data: {
            address: "123 Storage Street",
            city: "New York",
            isActive: true,
            managers: {
              connect: { id: managerUser.id },
            },
          },
        })
      } else {
        // Create new warehouse with manager
        await prisma.warehouse.create({
          data: {
            name: "Main Warehouse",
            address: "123 Storage Street",
            city: "New York",
            isActive: true,
            managers: {
              connect: { id: managerUser.id },
            },
          },
        })
      }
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
    const localDeliveryFee = await prisma.deliveryFee.upsert({
      where: { reference: "warehouse-local-ny" },
      update: {
        city: "New York",
        fee: 5.0,
        returnFee: 2.5,
        isDefault: false,
        deliveryType: "LOCAL",
      },
      create: {
        reference: "warehouse-local-ny",
        city: "New York",
        fee: 5.0,
        returnFee: 2.5,
        isDefault: false,
        deliveryType: "LOCAL",
      },
    })

    const canonicalWarehouseCity = await prisma.city.upsert({
      where: { normalizedName: "new york" },
      update: {
        name: "New York",
        isActive: true,
      },
      create: {
        name: "New York",
        normalizedName: "new york",
      },
    })

    await prisma.cityWarehousePricingOverride.upsert({
      where: {
        cityId_warehouseId: {
          cityId: canonicalWarehouseCity.id,
          warehouseId: warehouse.id,
        },
      },
      update: {
        overrideLocalFee: localDeliveryFee.localFee ?? localDeliveryFee.fee,
        isActive: true,
      },
      create: {
        cityId: canonicalWarehouseCity.id,
        warehouseId: warehouse.id,
        overrideLocalFee: localDeliveryFee.localFee ?? localDeliveryFee.fee,
        isActive: true,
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
