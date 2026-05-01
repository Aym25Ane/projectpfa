/**
 * Navigation Permission Configuration
 *
 * This file maps navigation items to their required permissions.
 * The structure mirrors the navigation config but focuses only on permissions.
 *
 * Permission format: "module:action" (e.g., "products:view", "orders:create")
 *
 * Rules:
 * - If an item has no permission mapped, it's accessible to all authenticated users
 * - If a parent item is hidden (user lacks permission), all children are hidden
 * - If all children of a group are hidden, the group title is hidden
 */

export type NavigationPermissionMap = {
  [href: string]: string | string[]
}

/**
 * Admin navigation permission mapping
 * Key: href path (without locale prefix)
 * Value: required permission(s) - if array, user needs ANY of the permissions
 */
export const adminNavigationPermissions: NavigationPermissionMap = {
  // Dashboard
  "/dashboards/admin/analytics": "analytics:view",
  "/dashboards/admin/pos-sales": "pos:access",
  "/dashboards/admin/pos-sales/stats": "pos:access",
  "/dashboards/admin/cash": "pos:access",

  // Inventory - Products
  "/dashboards/admin/products": "products:view",
  "/dashboards/admin/products/new": "products:create",

  // Inventory - Categories
  "/dashboards/admin/category": "categories:view",

  // Inventory - Variants
  "/dashboards/admin/variants": "variants:view",
  "/dashboards/admin/products-variants": "product-variants:view",

  // Inventory - Purchases
  "/dashboards/admin/purchases": "purchases:view",
  "/dashboards/admin/purchases/new": "purchases:create",

  // Inventory - Returns
  "/dashboards/admin/returns": "returns:view",
  "/dashboards/admin/returns/new": "returns:create",

  // Inventory - Stock
  "/dashboards/admin/stock/main": "stock:view",
  "/dashboards/admin/stock/transfer": "stock:transfer",
  "/dashboards/admin/stock/warehouses": "warehouse-stock:view",
  "/dashboards/admin/stock-requests": "stock-requests:view",
  "/dashboards/admin/stock/movements": "stock-movements:view",

  // Content - Orders
  "/dashboards/admin/orders": "orders:view",
  "/dashboards/admin/orders/pending": "orders:view",
  "/dashboards/admin/orders/confirmed": "orders:view",
  "/dashboards/admin/orders/processing": "orders:view",
  "/dashboards/admin/orders/new": "orders:create",
  "/dashboards/admin/orders/force-confirm-policies":
    "orders:force-confirm:manage",

  // Content - Delivery
  "/dashboards/admin/delivery": "delivery:view",
  "/dashboards/admin/delivery/new-parcels": "delivery:view",
  "/dashboards/admin/delivery/in-progress": "delivery:view",
  "/dashboards/admin/delivery/delivered": "delivery:view",
  "/dashboards/admin/delivery/returns": "delivery:view",
  "/dashboards/admin/delivery/returns/restock": "delivery:returns:restock",
  "/dashboards/admin/delivery-companies": "delivery-companies:view",

  // Content - Bon de Livraison (BL)
  "/dashboards/admin/bl": "bl:view",
  "/dashboards/admin/bl/add": "bl:manage",

  // Management - Customers
  "/dashboards/admin/customers": "customers:view",

  // Management - Users
  "/dashboards/admin/users": "users:view",

  // Management - Warehouses
  "/dashboards/admin/warehouses": "warehouses:view",

  // Management - RBAC
  "/dashboards/admin/rbac/roles": "roles:manage",

  // Support
  "/dashboards/admin/support/tickets": "support:view",

  // Finance & Notifications
  "/dashboards/admin/withdrawals": "withdrawals:view",
  "/dashboards/admin/notifications": "notifications:view",

  // Automation
  "/dashboards/admin/whatsapp": "automation:manage",
  "/dashboards/admin/automation/whatsapp-reminders": "automation:manage",

  // Account - Profile and Settings are accessible to all authenticated users
  "/dashboards/admin/profile": "profile:view",
  "/dashboards/admin/settings": "settings:view",

  // Content Hub
  "/dashboards/admin/content": "content:view",
  "/dashboards/admin/content/new": "content:create",
}

/**
 * Warehouse navigation permission mapping
 */
export const warehouseNavigationPermissions: NavigationPermissionMap = {
  // Dashboard
  "/dashboards/warehouse": "dashboard:warehouse:access",

  // Stock Management
  "/dashboards/warehouse/stock": "warehouse-stock:view",
  "/dashboards/warehouse/stock/warehouses": "warehouse-stock:view",
  "/dashboards/warehouse/transfer": "stock:transfer",
  "/dashboards/warehouse/stock-requests": "stock-requests:view",
  "/dashboards/warehouse/stock-requests/new": "stock-requests:create",
  "/dashboards/warehouse/stock-requests/incoming": "stock-requests:view",
  "/dashboards/warehouse/movements": "stock-movements:view",

  // Orders & Sales
  "/dashboards/warehouse/pos": "pos:access",
  "/dashboards/warehouse/pos-sales": "pos:access",
  "/dashboards/warehouse/pos-sales/stats": "pos:access",
  "/dashboards/warehouse/cash": "pos:access", // Cash management
  "/dashboards/warehouse/orders": "orders:view",
  "/dashboards/warehouse/orders/pending": "orders:view",
  "/dashboards/warehouse/orders/confirmed": "orders:view",
  "/dashboards/warehouse/orders/processing": "orders:view",
  "/dashboards/warehouse/orders/new": "orders:create",
  "/dashboards/warehouse/customers": "customers:view",

  // Delivery Management (NEW)
  "/dashboards/warehouse/delivery": "delivery:view",
  "/dashboards/warehouse/delivery/requests": "delivery:approve-requests",
  "/dashboards/warehouse/delivery/new-parcels": "delivery:view",
  "/dashboards/warehouse/delivery/in-progress": "delivery:view",
  "/dashboards/warehouse/delivery/delivered": "delivery:view",
  "/dashboards/warehouse/delivery/returns": "delivery:view",
  "/dashboards/warehouse/delivery/returns/restock": "delivery:returns:restock",

  // Bon de Livraison (BL)
  "/dashboards/warehouse/bl": "bl:view",
  "/dashboards/warehouse/bl/add": "bl:manage",

  // Alerts & Monitoring
  "/dashboards/warehouse/alerts": "alerts:view",
  "/dashboards/warehouse/notifications": "notifications:view",

  // Support
  "/dashboards/warehouse/support/tickets": "support:view",

  // Delivery reports
  "/dashboards/warehouse/shipped-orders": "orders:view",

  // Reports
  "/dashboards/warehouse/reports/inventory": "reports:view",
  "/dashboards/warehouse/reports/sales": "reports:view",
  "/dashboards/warehouse/reports/activity": "reports:view",

  // Account
  "/dashboards/warehouse/profile": "profile:view",
  "/dashboards/warehouse/settings": "settings:view",
  "/dashboards/warehouse/operational-settings": "settings:view",
}

/**
 * Seller navigation permission mapping
 */
export const sellerNavigationPermissions: NavigationPermissionMap = {
  // Dashboard
  "/dashboards/seller": "dashboard:seller:access",
  "/dashboards/seller/overview": "dashboard:seller:access",

  // Inventory
  "/dashboards/seller/inventory": "inventory:view",

  // Orders
  "/dashboards/seller/orders": "orders:view",
  "/dashboards/seller/orders/pending": "orders:view",
  "/dashboards/seller/orders/confirmed": "orders:view",
  "/dashboards/seller/orders/processing": "orders:view",
  "/dashboards/seller/delivery": "orders:view",
  "/dashboards/seller/orders/new": "orders:create",
  "/dashboards/seller/customers": "seller:customers:view",

  // Support
  "/dashboards/seller/support/tickets": "support:view",

  // Notifications & finance
  "/dashboards/seller/notifications": "notifications:view",
  "/dashboards/seller/withdrawals": "withdrawals:view",
  "/dashboards/seller/shipped-orders": "orders:view",

  // Team Management
  "/dashboards/seller/team": "team:manage",
  "/dashboards/seller/team/roles": "team:manage",
  "/dashboards/seller/team/members": "team:manage",

  // Account
  "/dashboards/seller/profile": "profile:view",
  "/dashboards/seller/settings": "settings:view",

  // Content Hub
  "/dashboards/seller/content": "content:view",
  "/dashboards/seller/marketing-assets": "marketing-assets:view",
}

/**
 * All permissions required by the navigation system.
 * This list should be seeded into the database.
 */
export const ALL_NAVIGATION_PERMISSIONS = [
  // Dashboard access (already exist)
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

  // Analytics
  {
    name: "analytics:view",
    module: "analytics",
    description: "View analytics and reports",
  },

  // Products (some already exist)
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

  // Categories (some already exist)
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

  // Purchases (some already exist)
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

  // Returns
  { name: "returns:view", module: "returns", description: "View returns" },
  { name: "returns:create", module: "returns", description: "Create returns" },

  // Stock
  {
    name: "stock:view",
    module: "stock",
    description: "View main warehouse stock",
  },
  {
    name: "stock:manage",
    module: "stock",
    description: "Manage main warehouse stock",
  },
  {
    name: "stock:transfer",
    module: "stock",
    description: "Transfer stock between locations",
  },

  // Warehouse Stock (already exist)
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

  // Orders (some already exist)
  { name: "orders:view", module: "orders", description: "View orders" },
  { name: "orders:create", module: "orders", description: "Create orders" },
  { name: "orders:update", module: "orders", description: "Update orders" },
  { name: "orders:cancel", module: "orders", description: "Cancel orders" },
  {
    name: "orders:force-confirm:manage",
    module: "orders",
    description: "Manage force confirm risk policies",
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

  // Delivery
  {
    name: "delivery:view",
    module: "delivery",
    description: "View delivery list and tracking",
  },
  {
    name: "delivery:approve-requests",
    module: "delivery",
    description: "Approve or reject delivery requests",
  },
  {
    name: "delivery:manage",
    module: "delivery",
    description: "Manage delivery orders and status updates",
  },
  {
    name: "delivery:returns:restock",
    module: "delivery",
    description: "Scan and process returned delivery items for restocking",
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

  // Users (some already exist)
  { name: "users:view", module: "users", description: "View users" },
  { name: "users:manage", module: "users", description: "Manage users" },
  {
    name: "users:assign-role",
    module: "users",
    description: "Assign roles to users",
  },

  // Roles (already exist)
  {
    name: "roles:manage",
    module: "roles",
    description: "Manage roles and permissions",
  },

  // Warehouses (already exist)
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

  // Commissions (already exist)
  {
    name: "commissions:view",
    module: "commissions",
    description: "View commissions",
  },

  // Withdrawals
  {
    name: "withdrawals:view",
    module: "withdrawals",
    description: "View withdrawals",
  },
  {
    name: "withdrawals:manage",
    module: "withdrawals",
    description: "Approve/reject withdrawals",
  },

  // Bon de Livraison (BL)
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

  // Team Management
  {
    name: "team:manage",
    module: "team",
    description: "Manage team members and roles",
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

  // Inventory (seller specific)
  {
    name: "inventory:view",
    module: "inventory",
    description: "View inventory overview",
  },

  // Profile & Settings (accessible to all)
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

  // Content Hub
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
] as const

/**
 * Role-based default permission sets.
 * These define which permissions each role should have by default.
 */
export const ROLE_DEFAULT_PERMISSIONS: Record<string, string[] | "ALL"> = {
  admin: "ALL",
  manager: [
    "dashboard:warehouse:access",
    "analytics:view",
    "products:view",
    "products:create",
    "products:update",
    "categories:view",
    "variants:view",
    "product-variants:view",
    "purchases:view",
    "purchases:create",
    "returns:view",
    "returns:create",
    "stock:view",
    "stock:transfer",
    "warehouse-stock:view",
    "warehouse-stock:manage",
    "stock-requests:view",
    "stock-requests:create",
    "stock-requests:approve",
    "stock-movements:view",
    "orders:view",
    "orders:create",
    "orders:update",
    "orders:cancel",
    "orders:force-confirm:manage",
    "customers:view",
    "customers:manage",
    "delivery:approve-requests",
    "withdrawals:view",
    "withdrawals:manage",
    "bl:view",
    "bl:create",
    "bl:manage",
    "commissions:view",
    "warehouses:view",
    "pos:access",
    "alerts:view",
    "notifications:view",
    "reports:view",
    "support:view",
    "profile:view",
    "settings:view",
    "settings:manage",
  ],
  seller: [
    "dashboard:seller:access",
    "products:view",
    "inventory:view",
    "orders:view",
    "orders:create",
    "withdrawals:view",
    "notifications:view",
    "support:view",
    "team:manage",
    "content:view",
    "profile:view",
    "settings:view",
  ],
  affiliate: [
    "orders:view",
    "commissions:view",
    "profile:view",
    "settings:view",
  ],
  provider: [
    "dashboard:provider:access",
    "products:view",
    "products:create",
    "products:update",
    "categories:view",
    "variants:view",
    "product-variants:view",
    "purchases:view",
    "purchases:create",
    "warehouses:view",
    "warehouse-stock:view",
    "warehouse-stock:manage",
    "profile:view",
    "settings:view",
  ],
}
