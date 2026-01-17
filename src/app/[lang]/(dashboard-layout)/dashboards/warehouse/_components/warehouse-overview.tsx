import {
  AlertTriangle,
  BarChart3,
  CheckCircle,
  Package,
  TrendingUp,
  Warehouse,
  XCircle,
} from "lucide-react"

import { formatPrice } from "@/lib/format"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import {
  getCurrentManagedWarehouse,
  getMyWarehouseStats,
} from "../_lib/queries"

export async function WarehouseOverview() {
  const [warehouse, stats] = await Promise.all([
    getCurrentManagedWarehouse(),
    getMyWarehouseStats(),
  ])

  if (!warehouse) {
    return (
      <Card>
        <CardContent className="flex items-center justify-center h-32">
          <p className="text-muted-foreground">No warehouse assigned</p>
        </CardContent>
      </Card>
    )
  }

  const stockCards = [
    {
      title: "Total Products",
      value: stats.totalProducts.toLocaleString(),
      icon: Package,
      description: "Unique products in inventory",
      variant: "default" as const,
    },
    {
      title: "Total Variants",
      value: stats.totalVariants.toLocaleString(),
      icon: BarChart3,
      description: "Product variants tracked",
      variant: "default" as const,
    },
    {
      title: "Total Stock",
      value: stats.totalQuantity.toLocaleString(),
      icon: Warehouse,
      description: `${stats.availableQuantity.toLocaleString()} available`,
      variant: "default" as const,
    },
    {
      title: "Stock Value",
      value: formatPrice(stats.totalValue),
      icon: TrendingUp,
      description: "Total inventory value",
      variant: "default" as const,
    },
  ]

  const alertCards = [
    {
      title: "In Stock",
      value: (
        stats.totalVariants -
        stats.lowStockCount -
        stats.outOfStockCount
      ).toLocaleString(),
      icon: CheckCircle,
      description: "Products well stocked",
      variant: "default" as const,
    },
    {
      title: "Low Stock",
      value: stats.lowStockCount.toLocaleString(),
      icon: AlertTriangle,
      description: "Products need restocking",
      variant:
        stats.lowStockCount > 0
          ? ("destructive" as const)
          : ("default" as const),
    },
    {
      title: "Out of Stock",
      value: stats.outOfStockCount.toLocaleString(),
      icon: XCircle,
      description: "Products not available",
      variant:
        stats.outOfStockCount > 0
          ? ("destructive" as const)
          : ("default" as const),
    },
  ]

  return (
    <div className="space-y-6">
      {/* Warehouse Info */}
      <Card>
        <CardHeader>
          <div className="flex items-center justify-between">
            <div>
              <CardTitle className="flex items-center gap-2">
                <Warehouse className="h-5 w-5" />
                {warehouse.name}
              </CardTitle>
              <p className="text-sm text-muted-foreground mt-1">
                {warehouse.address}, {warehouse.city}
              </p>
            </div>
            <Badge variant="default">Active</Badge>
          </div>
        </CardHeader>
      </Card>

      {/* Stock Statistics */}
      <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
        {stockCards.map((card) => {
          const Icon = card.icon
          return (
            <Card key={card.title}>
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {card.title}
                </CardTitle>
                <Icon className="h-4 w-4 text-muted-foreground" />
              </CardHeader>
              <CardContent>
                <div className="text-2xl font-bold">{card.value}</div>
                <p className="text-xs text-muted-foreground">
                  {card.description}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Stock Alerts */}
      <div className="grid gap-4 md:grid-cols-3">
        {alertCards.map((card) => {
          const Icon = card.icon
          return (
            <Card
              key={card.title}
              className={
                card.variant === "destructive" ? "border-destructive" : ""
              }
            >
              <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                <CardTitle className="text-sm font-medium">
                  {card.title}
                </CardTitle>
                <Icon
                  className={`h-4 w-4 ${
                    card.variant === "destructive"
                      ? "text-destructive"
                      : "text-muted-foreground"
                  }`}
                />
              </CardHeader>
              <CardContent>
                <div
                  className={`text-2xl font-bold ${
                    card.variant === "destructive" ? "text-destructive" : ""
                  }`}
                >
                  {card.value}
                </div>
                <p className="text-xs text-muted-foreground">
                  {card.description}
                </p>
              </CardContent>
            </Card>
          )
        })}
      </div>

      {/* Reserved Stock Info */}
      {stats.reservedQuantity > 0 && (
        <Card className="border-orange-200 dark:border-orange-900">
          <CardHeader>
            <CardTitle className="text-sm flex items-center gap-2">
              <AlertTriangle className="h-4 w-4 text-orange-600" />
              Reserved Stock
            </CardTitle>
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold text-orange-600">
              {stats.reservedQuantity.toLocaleString()}
            </div>
            <p className="text-xs text-muted-foreground">
              Items reserved for not confirmed orders
            </p>
          </CardContent>
        </Card>
      )}
    </div>
  )
}
