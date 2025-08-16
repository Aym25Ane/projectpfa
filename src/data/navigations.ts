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
    title: "Management",
    items: [
      {
        title: "Users",
        href: "/dashboards/admin/users",
        iconName: "Users",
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
    title: "Content",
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
          {
            title: "Category",
            href: "/dashboards/admin/category",
          },
          {
            title: "Variants",
            href: "/dashboards/admin/variants",
          },
          {
            title: "Product Variants",
            href: "/dashboards/admin/products-variants",
          },
        ],
      },
      {
        title: "Orders",
        iconName: "ShoppingBasket",
        items: [
          {
            title: "List",
            href: "/",
            label: "Soon",
          },
          {
            title: "Details",
            href: "/",
            label: "Soon",
          },
        ],
      },
    ],
  },
]
