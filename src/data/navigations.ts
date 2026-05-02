import type { NavigationType } from "@/types"

// Admin Dashboard Navigation
export const adminNavigationsData: NavigationType[] = [
  {
    title: "Dashboards",
    items: [
      {
        title: "Analytics",
        href: "/dashboards/admin/analytics",
        iconName: "ChartPie",
      },
      {
        title: "POS Sales",
        iconName: "ReceiptText",
        items: [
          {
            title: "Sales List",
            href: "/dashboards/admin/pos-sales",
          },
          {
            title: "Reports",
            href: "/dashboards/admin/pos-sales/stats",
          },
        ],
      },
      {
        title: "Cash Management",
        href: "/dashboards/admin/cash",
        iconName: "Wallet",
      },
    ],
  },

  {
    title: "Inventory",
    items: [
      {
        title: "Products",
        iconName: "Package",
        items: [
          {
            title: "List",
            href: "/dashboards/admin/products",
          },
          {
            title: "Create New",
            href: "/dashboards/admin/products/new",
          },
        ],
      },
      {
        title: "Categories",
        href: "/dashboards/admin/category",
        iconName: "Folder",
      },
      {
        title: "Variants",
        href: "/dashboards/admin/variants",
        iconName: "Palette",
      },
      {
        title: "Product Variants",
        href: "/dashboards/admin/products-variants",
        iconName: "Grid3x3",
      },
      {
        title: "Purchases",
        iconName: "ShoppingCart",
        items: [
          {
            title: "New Purchase",
            href: "/dashboards/admin/purchases/new",
          },
          {
            title: "Purchase History",
            href: "/dashboards/admin/purchases",
            label: "New",
          },
        ],
      },
      {
        title: "Returns",
        iconName: "Undo2",
        items: [
          {
            title: "New Return",
            href: "/dashboards/admin/returns/new",
          },
          {
            title: "Return History",
            href: "/dashboards/admin/returns",
            label: "New",
          },
        ],
      },
      {
        title: "Stock",
        iconName: "Warehouse",
        items: [
          {
            title: "Main Warehouse",
            href: "/dashboards/admin/stock/main",
          },
          {
            title: "Stock Transfer",
            href: "/dashboards/admin/stock/transfer",
          },
          {
            title: "Warehouse Stock",
            href: "/dashboards/admin/stock/warehouses",
          },
          {
            title: "Stock Requests",
            href: "/dashboards/admin/stock-requests",
          },
          {
            title: "Stock Integrity",
            href: "/dashboards/admin/stock/integrity",
            label: "New",
          },
          {
            title: "Stock Movements",
            href: "/dashboards/admin/stock/movements",
            label: "Soon",
          },
        ],
      },
    ],
  },
  {
    title: "Content",
    items: [
      {
        title: "Orders",
        iconName: "ShoppingBasket",
        items: [
          {
            title: "Create Order",
            href: "/dashboards/admin/orders/new",
          },
          {
            title: "New Orders",
            href: "/dashboards/admin/orders/new-orders",
          },
          {
            title: "Processing",
            href: "/dashboards/admin/orders/processing",
          },
          {
            title: "IN_DELIVERY (Unassigned)",
            href: "/dashboards/admin/orders/in_delivery",
            label: "New",
          },
          {
            title: "Force Confirm Policies",
            href: "/dashboards/admin/orders/force-confirm-policies",
          },
        ],
      },
      {
        title: "Delivery",
        iconName: "Truck",
        items: [
          {
            title: "Parcel List",
            href: "/dashboards/admin/delivery",
          },
          {
            title: "Waiting Pick Up",
            href: "/dashboards/admin/delivery/waiting-pickup",
          },
          {
            title: "In Progress",
            href: "/dashboards/admin/delivery/in-progress",
          },
          {
            title: "Returns",
            href: "/dashboards/admin/delivery/returns",
          },
          {
            title: "Restock Returns",
            href: "/dashboards/admin/delivery/returns/restock",
          },
        ],
      },
      {
        title: "Bon de Livraison",
        iconName: "FileText",
        items: [
          {
            title: "Add New BL",
            href: "/dashboards/admin/bl/add",
          },
          {
            title: "BL List",
            href: "/dashboards/admin/bl",
          },
        ],
      },
    ],
  },
  {
    title: "Management",
    items: [
      {
        title: "Customers",
        href: "/dashboards/admin/customers",
        iconName: "UserCheck",
      },
      {
        title: "Users",
        href: "/dashboards/admin/users",
        iconName: "Users",
      },
      {
        title: "Warehouses",
        href: "/dashboards/admin/warehouses",
        iconName: "Warehouse",
      },
      {
        title: "Delivery Companies",
        href: "/dashboards/admin/delivery-companies",
        iconName: "Building2",
      },
      {
        title: "Cities",
        href: "/dashboards/admin/cities",
        iconName: "MapPin",
      },
      {
        title: "Delivery Requests",
        href: "/dashboards/admin/delivery/requests",
        iconName: "PackageCheck",
        label: "New",
      },
      {
        title: "RBAC",
        iconName: "Shield",
        items: [
          {
            title: "Roles",
            href: "/dashboards/admin/rbac/roles",
          },
        ],
      },
    ],
  },
  {
    title: "Finance",
    items: [
      {
        title: "Seller Withdrawals",
        href: "/dashboards/admin/withdrawals",
        iconName: "Wallet",
      },
    ],
  },
  {
    title: "Content Hub",
    items: [
      {
        title: "All Content",
        href: "/dashboards/admin/content",
        iconName: "Newspaper",
      },
      {
        title: "Marketing Assets",
        href: "/dashboards/admin/marketing-assets",
        iconName: "Image",
        label: "New",
      },
      {
        title: "Banners",
        href: "/dashboards/admin/banners",
        iconName: "PanelsTopLeft",
      },
    ],
  },
  {
    title: "Support",
    items: [
      {
        title: "Support Tickets",
        href: "/dashboards/admin/support/tickets",
        iconName: "LifeBuoy",
      },
    ],
  },
  {
    title: "Automation",
    items: [
      {
        title: "WhatsApp",
        href: "/dashboards/admin/whatsapp",
        iconName: "MessageSquare",
      },
      {
        title: "WhatsApp Reminders",
        href: "/dashboards/admin/automation/whatsapp-reminders",
        iconName: "Bot",
      },
    ],
  },
  {
    title: "Account",
    items: [
      {
        title: "Profile",
        href: "/dashboards/admin/profile",
        iconName: "User",
      },
      {
        title: "Settings",
        href: "/dashboards/admin/settings",
        iconName: "Settings",
      },
    ],
  },
]

// Warehouse Dashboard Navigation
export const warehouseNavigationsData: NavigationType[] = [
  {
    title: "Dashboard",
    items: [
      {
        title: "Overview",
        href: "/dashboards/warehouse",
        iconName: "LayoutDashboard",
      },
    ],
  },

  {
    title: "Stock Management",
    items: [
      {
        title: "Main Warehouse",
        href: "/dashboards/warehouse/stock",
        iconName: "Package",
      },
      {
        title: "All Warehouses",
        href: "/dashboards/warehouse/stock/warehouses",
        iconName: "Warehouse",
      },
      {
        title: "Stock Transfer",
        href: "/dashboards/warehouse/transfer",
        iconName: "ArrowLeftRight",
      },
      {
        title: "Stock Requests",
        iconName: "FileText",
        items: [
          {
            title: "All Requests",
            href: "/dashboards/warehouse/stock-requests",
          },
          {
            title: "New Request",
            href: "/dashboards/warehouse/stock-requests/new",
          },
          {
            title: "Incoming Requests",
            href: "/dashboards/warehouse/stock-requests/incoming",
          },
        ],
      },
      {
        title: "Stock Movements",
        href: "/dashboards/warehouse/movements",
        iconName: "Activity",
      },
    ],
  },

  {
    title: "Point of Sale",
    items: [
      {
        title: "POS Terminal",
        href: "/dashboards/warehouse/pos",
        iconName: "Monitor",
      },
      {
        title: "Sales History",
        href: "/dashboards/warehouse/pos-sales",
        iconName: "Receipt",
      },
      {
        title: "Sales Reports",
        href: "/dashboards/warehouse/pos-sales/stats",
        iconName: "ChartColumn",
      },
      {
        title: "Cash Management",
        href: "/dashboards/warehouse/cash",
        iconName: "Wallet",
      },
    ],
  },

  {
    title: "Orders And Customers",
    items: [
      {
        title: "Order Management",
        iconName: "ShoppingBasket",
        items: [
          {
            title: "Create Order",
            href: "/dashboards/warehouse/orders/new",
          },
          {
            title: "New Orders",
            href: "/dashboards/warehouse/orders/new-orders",
          },
          {
            title: "Processing",
            href: "/dashboards/warehouse/orders/processing",
          },
          {
            title: "IN_DELIVERY (Unassigned)",
            href: "/dashboards/warehouse/orders/in_delivery",
            label: "New",
          },
        ],
      },
      {
        title: "Delivery",
        iconName: "Truck",
        items: [
          {
            title: "Parcel List",
            href: "/dashboards/warehouse/delivery",
          },
          {
            title: "Waiting Pick Up",
            href: "/dashboards/warehouse/delivery/waiting-pickup",
          },
          {
            title: "In Progress",
            href: "/dashboards/warehouse/delivery/in-progress",
          },
          {
            title: "Returns",
            href: "/dashboards/warehouse/delivery/returns",
          },
          {
            title: "Restock Returns",
            href: "/dashboards/warehouse/delivery/returns/restock",
          },
        ],
      },
      {
        title: "Bon de Livraison",
        iconName: "FileText",
        items: [
          {
            title: "Add New BL",
            href: "/dashboards/warehouse/bl/add",
          },
          {
            title: "BL List",
            href: "/dashboards/warehouse/bl",
          },
        ],
      },
      {
        title: "Customers",
        href: "/dashboards/warehouse/customers",
        iconName: "UserCheck",
      },
      {
        title: "Delivery Requests",
        href: "/dashboards/warehouse/delivery/requests",
        iconName: "PackageCheck",
        label: "New",
      },
    ],
  },

  {
    title: "Alerts Monitoring",
    items: [
      {
        title: "Low Stock Alerts",
        href: "/dashboards/warehouse/alerts",
        iconName: "Bell",
      },
      {
        title: "Stock Notifications",
        href: "/dashboards/warehouse/notifications",
        iconName: "Bell",
      },
    ],
  },

  {
    title: "Support",
    items: [
      {
        title: "Support Tickets",
        href: "/dashboards/warehouse/support/tickets",
        iconName: "LifeBuoy",
      },
    ],
  },

  {
    title: "Reports Analytics",
    items: [
      {
        title: "Inventory Report",
        href: "/dashboards/warehouse/reports/inventory",
        iconName: "FileText",
      },
      {
        title: "Sales Analytics",
        href: "/dashboards/warehouse/reports/sales",
        iconName: "ChartPie",
      },
      {
        title: "Activity Log",
        href: "/dashboards/warehouse/reports/activity",
        iconName: "Activity",
      },
    ],
  },

  {
    title: "Account",
    items: [
      {
        title: "Profile",
        href: "/dashboards/warehouse/profile",
        iconName: "User",
      },
      {
        title: "Settings",
        href: "/dashboards/warehouse/settings",
        iconName: "Settings",
      },
      {
        title: "Operational Settings",
        href: "/dashboards/warehouse/operational-settings",
        iconName: "Truck",
      },
    ],
  },
]

// Seller Dashboard Navigation
export const sellerNavigationsData: NavigationType[] = [
  {
    title: "Dashboard",
    items: [
      {
        title: "Updates",
        href: "/dashboards/seller/content",
        iconName: "Newspaper",
      },
      {
        title: "Overview",
        href: "/dashboards/seller/overview",
        iconName: "LayoutDashboard",
      },
    ],
  },

  {
    title: "Inventory",
    items: [
      {
        title: "Stock Overview",
        href: "/dashboards/seller/inventory",
        iconName: "Warehouse",
      },
    ],
  },

  {
    title: "Order Management",
    items: [
      {
        title: "Create Order",
        href: "/dashboards/seller/orders/new",
        iconName: "Plus",
      },
      {
        title: "New Orders",
        href: "/dashboards/seller/orders/new-orders",
        iconName: "Clock",
      },
      {
        title: "Processing",
        href: "/dashboards/seller/orders/processing",
        iconName: "RefreshCw",
      },
      {
        title: "Delivery List",
        href: "/dashboards/seller/delivery",
        iconName: "Truck",
      },
    ],
  },
  {
    title: "CRM",
    items: [
      {
        title: "Customers",
        href: "/dashboards/seller/customers",
        iconName: "Users",
      },
    ],
  },
  {
    title: "Finance",
    items: [
      {
        title: "Withdrawals",
        href: "/dashboards/seller/withdrawals",
        iconName: "Wallet",
      },
    ],
  },
  {
    title: "Marketing",
    items: [
      {
        title: "Marketing Assets",
        href: "/dashboards/seller/marketing-assets",
        iconName: "Image",
        label: "New",
      },
    ],
  },
  {
    title: "Support",
    items: [
      {
        title: "Support Tickets",
        href: "/dashboards/seller/support/tickets",
        iconName: "LifeBuoy",
      },
    ],
  },

  {
    title: "Team",
    items: [
      {
        title: "Team Management",
        iconName: "Users",
        items: [
          {
            title: "Team Overview",
            href: "/dashboards/seller/team",
          },
          {
            title: "Roles",
            href: "/dashboards/seller/team/roles",
          },
          {
            title: "Members",
            href: "/dashboards/seller/team/members",
          },
        ],
      },
    ],
  },

  {
    title: "Account",
    items: [
      {
        title: "Profile",
        href: "/dashboards/seller/profile",
        iconName: "User",
      },
      {
        title: "Settings",
        href: "/dashboards/seller/settings",
        iconName: "Settings",
      },
    ],
  },
]

// Empty navigation for unauthenticated users or during transitions
export const navigationsData: NavigationType[] = []
