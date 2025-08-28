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
            title: "Main Stock",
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
            title: "Order List",
            href: "/dashboards/admin/orders",
          },
          {
            title: "Create Order",
            href: "/dashboards/admin/orders/new",
          },
        ],
      },
      {
        title: "Delivery Fee",
        href: "/dashboards/admin/deliveryFee",
        iconName: "Truck",
      },
    ],
  },
  {
    title: "Management",
    items: [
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
]

// Warehouse Dashboard Navigation
export const warehouseNavigationsData: NavigationType[] = [
  {
    title: "Dashboard",
    items: [
      {
        title: "Overview",
        href: "/dashboards/warehouse",
        iconName: "ChartPie",
      },
    ],
  },
  
  {
    title: "Inventory",
    items: [
      {
        title: "Stock Management",
        href: "/dashboards/warehouse/stock",
        iconName: "Package",
      },
      {
        title: "Low Stock Alerts",
        href: "/dashboards/warehouse/alerts",
        iconName: "Bell",
      },
      {
        title: "Stock Transfer",
        href: "/dashboards/warehouse/transfer",
        iconName: "ArrowLeftRight",
      },
      {
        title: "Stock Movements",
        href: "/dashboards/warehouse/movements",
        iconName: "Activity",
      },
    ],
  },
  
  {
    title: "Orders",
    items: [
      {
        title: "Pending Orders",
        href: "/dashboards/warehouse/orders/pending",
        iconName: "Clock",
      },
      {
        title: "Processing",
        href: "/dashboards/warehouse/orders/processing",
        iconName: "Loader",
      },
      {
        title: "Ready to Ship",
        href: "/dashboards/warehouse/orders/ready",
        iconName: "Package2",
      },
      {
        title: "Shipped Orders",
        href: "/dashboards/warehouse/orders/shipped",
        iconName: "Truck",
      },
    ],
  },
  
  {
    title: "Reports",
    items: [
      {
        title: "Inventory Report",
        href: "/dashboards/warehouse/reports/inventory",
        iconName: "FileText",
      },
      {
        title: "Activity Report",
        href: "/dashboards/warehouse/reports/activity",
        iconName: "FileText",
      },
    ],
  },
]

// For backward compatibility - default to admin navigation
export const navigationsData: NavigationType[] = adminNavigationsData
