import Link from "next/link"
import {
  ArrowUpDown,
  BarChart3,
  Package,
  Plus,
  QrCode,
  Search,
  ShoppingCart,
} from "lucide-react"

import { Button } from "@/components/ui/button"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

export function QuickActions() {
  const actions = [
    {
      title: "Create Order",
      description: "Create new orders for customers",
      icon: <Plus className="h-8 w-8 text-emerald-500" />,
      href: `/dashboards/warehouse/orders/new`,
      color: "bg-emerald-50 hover:bg-emerald-100",
    },
    {
      title: "View Stock",
      description: "Browse all products and their stock levels",
      icon: <Package className="h-8 w-8 text-blue-500" />,
      href: `/dashboards/warehouse/stock`,
      color: "bg-blue-50 hover:bg-blue-100",
    },
    {
      title: "Scan QR Code",
      description: "Scan product QR codes for quick stock updates",
      icon: <QrCode className="h-8 w-8 text-green-500" />,
      href: `/dashboards/warehouse/scan`,
      color: "bg-green-50 hover:bg-green-100",
    },
    {
      title: "Process Orders",
      description: "View and manage not confirmed orders",
      icon: <ShoppingCart className="h-8 w-8 text-orange-500" />,
      href: `/dashboards/warehouse/orders`,
      color: "bg-orange-50 hover:bg-orange-100",
    },
    {
      title: "Stock Movements",
      description: "Track stock in/out movements",
      icon: <ArrowUpDown className="h-8 w-8 text-purple-500" />,
      href: `/dashboards/warehouse/movements`,
      color: "bg-purple-50 hover:bg-purple-100",
    },
    {
      title: "Stock Reports",
      description: "Generate inventory and activity reports",
      icon: <BarChart3 className="h-8 w-8 text-indigo-500" />,
      href: `/dashboards/warehouse/reports`,
      color: "bg-indigo-50 hover:bg-indigo-100",
    },
    {
      title: "Search Products",
      description: "Find specific products or variants",
      icon: <Search className="h-8 w-8 text-teal-500" />,
      href: `/dashboards/warehouse/stock?search=`,
      color: "bg-teal-50 hover:bg-teal-100",
    },
  ]

  return (
    <Card>
      <CardHeader>
        <CardTitle className="flex items-center gap-2">
          <Plus className="h-5 w-5" />
          Quick Actions
        </CardTitle>
      </CardHeader>
      <CardContent>
        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {actions.map((action, index) => (
            <Link key={index} href={action.href}>
              <Button
                variant="ghost"
                className={`h-auto p-6 flex flex-col items-center justify-center space-y-3 w-full ${action.color} border transition-all duration-200`}
              >
                <div className="rounded-full p-3 bg-white shadow-sm">
                  {action.icon}
                </div>
                <div className="text-center space-y-1">
                  <span className="font-semibold text-sm text-gray-900">
                    {action.title}
                  </span>
                  <p className="text-xs text-muted-foreground leading-tight">
                    {action.description}
                  </p>
                </div>
              </Button>
            </Link>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
