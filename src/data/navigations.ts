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
    title: "Content",
    items: [
      {
        title: "Products",
        iconName: "Package",
        items: [
          {
            title: "List",
            href: "/",
            label: "new",
          },
          {
            title: "Add",
            href: "/",
            label: "new",
          },
          {
            title: "Category",
            href: "/",
            label: "Soon",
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
      {
        title: "Customers",
        iconName: "Users",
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
