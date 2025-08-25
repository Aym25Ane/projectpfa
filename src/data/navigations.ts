import type { NavigationType } from "@/types"

export const navigationsData: NavigationType[] = [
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
