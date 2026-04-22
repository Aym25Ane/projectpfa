"use client"

import type { WarehouseForSeller } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"
import { DynamicIcon } from "@/components/dynamic-icon"

interface InventoryOverviewProps {
  warehouse: WarehouseForSeller
}

export function InventoryOverview({ warehouse }: InventoryOverviewProps) {
  const { stats } = warehouse

  const stockPercentage =
    stats.totalQuantity > 0
      ? Math.round((stats.availableQuantity / stats.totalQuantity) * 100)
      : 0

  const getHealthStatus = () => {
    if (stats.outOfStockCount === 0 && stats.lowStockCount === 0) {
      return {
        label: "Excellent",
        color: "bg-primary text-primary-foreground",
        icon: "Check",
      }
    }
    if (stats.outOfStockCount === 0 && stats.lowStockCount <= 5) {
      return {
        label: "Good",
        color: "bg-yellow-500 text-white dark:text-yellow-900",
        icon: "Check",
      }
    }
    return {
      label: "Needs Attention",
      color: "bg-destructive text-destructive-foreground",
      icon: "X",
    }
  }

  const healthStatus = getHealthStatus()

  return (
    <Card>
      <CardHeader className="pb-3">
        <div className="flex items-center justify-between">
          <div className="space-y-1">
            <CardTitle className="text-lg flex items-center gap-2">
              <DynamicIcon name="Warehouse" className="h-5 w-5 text-primary" />
              {warehouse.name}
            </CardTitle>
            <p className="text-sm text-muted-foreground">
              {warehouse.address}, {warehouse.city}
            </p>
          </div>
          <div className="text-right space-y-1">
            <div className="flex items-center gap-2 text-sm">
              <DynamicIcon name="User" className="h-4 w-4" />
              <span>{warehouse.managerName}</span>
            </div>
            <div className="flex items-center gap-2 text-sm text-muted-foreground">
              <DynamicIcon name="Mail" className="h-4 w-4" />
              <span className="truncate max-w-32">
                {warehouse.managerEmail}
              </span>
            </div>
          </div>
        </div>
      </CardHeader>

      <CardContent>
        {/* Mobile-optimized stats grid */}
        <div className="grid grid-cols-2 sm:grid-cols-3 lg:grid-cols-6 gap-4">
          {/* Total Products */}
          <div className="space-y-2 p-3 bg-muted/30 rounded-lg">
            <div className="flex items-center gap-2">
              <DynamicIcon name="Package" className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Products</span>
            </div>
            <p className="text-xl font-bold text-foreground">
              {stats.totalProducts}
            </p>
            <p className="text-xs text-muted-foreground">
              {stats.totalVariants} variants
            </p>
          </div>

          {/* Available Quantity */}
          <div className="space-y-2 p-3 bg-primary/10 rounded-lg">
            <div className="flex items-center gap-2">
              <DynamicIcon name="Package" className="h-4 w-4 text-primary" />
              <span className="text-sm font-medium">Available</span>
            </div>
            <p className="text-xl font-bold text-primary">
              {stats.availableQuantity}
            </p>
            <p className="text-xs text-muted-foreground">
              {stockPercentage}% in stock
            </p>
          </div>

          {/* Reserved Quantity */}
          {stats.reservedQuantity > 0 && (
            <div className="space-y-2 p-3 bg-orange-500/10 rounded-lg">
              <div className="flex items-center gap-2">
                <DynamicIcon name="Clock" className="h-4 w-4 text-orange-600" />
                <span className="text-sm font-medium">Reserved</span>
              </div>
              <p className="text-xl font-bold text-orange-600">
                {stats.reservedQuantity}
              </p>
              <p className="text-xs text-muted-foreground">units reserved</p>
            </div>
          )}

          {/* Total Inventory Value (Price seller pays) */}
          <div className="space-y-2 p-3 bg-accent/10 rounded-lg">
            <div className="flex items-center gap-2">
              <DynamicIcon
                name="DollarSign"
                className="h-4 w-4 text-accent-foreground"
              />
              <span className="text-sm font-medium">Your Cost</span>
            </div>
            <p className="text-xl font-bold text-accent-foreground">
              {formatCurrency(stats.totalInventoryValue)}
            </p>
            <p className="text-xs text-muted-foreground">inventory value</p>
          </div>

          {/* Low Stock Alert */}
          {stats.lowStockCount > 0 && (
            <div className="space-y-2 p-3 bg-yellow-500/10 rounded-lg">
              <div className="flex items-center gap-2">
                <DynamicIcon
                  name="Activity"
                  className="h-4 w-4 text-yellow-600"
                />
                <span className="text-sm font-medium">Low Stock</span>
              </div>
              <p className="text-xl font-bold text-yellow-600">
                {stats.lowStockCount}
              </p>
              <p className="text-xs text-muted-foreground">items running low</p>
            </div>
          )}

          {/* Out of Stock Alert */}
          {stats.outOfStockCount > 0 && (
            <div className="space-y-2 p-3 bg-destructive/10 rounded-lg">
              <div className="flex items-center gap-2">
                <DynamicIcon name="X" className="h-4 w-4 text-destructive" />
                <span className="text-sm font-medium">Out of Stock</span>
              </div>
              <p className="text-xl font-bold text-destructive">
                {stats.outOfStockCount}
              </p>
              <p className="text-xs text-muted-foreground">items unavailable</p>
            </div>
          )}

          {/* Stock Health Status */}
          <div className="space-y-2 p-3 bg-card border rounded-lg">
            <div className="flex items-center gap-2">
              <DynamicIcon
                name={healthStatus.icon as any}
                className="h-4 w-4 text-muted-foreground"
              />
              <span className="text-sm font-medium">Health</span>
            </div>
            <div className="space-y-1">
              <Badge className={healthStatus.color} variant="default">
                {healthStatus.label}
              </Badge>
            </div>
            <p className="text-xs text-muted-foreground">stock status</p>
          </div>
        </div>

        {/* Mobile-optimized summary bar */}
        <div className="mt-4 p-3 bg-muted/20 rounded-lg">
          <div className="flex items-center justify-between text-sm">
            <div className="flex items-center space-x-4">
              <div className="flex items-center space-x-1">
                <div className="w-2 h-2 bg-primary rounded-full"></div>
                <span className="text-muted-foreground">
                  Available: {stats.availableQuantity}
                </span>
              </div>
              {stats.reservedQuantity > 0 && (
                <div className="flex items-center space-x-1">
                  <div className="w-2 h-2 bg-orange-500 rounded-full"></div>
                  <span className="text-muted-foreground">
                    Reserved: {stats.reservedQuantity}
                  </span>
                </div>
              )}
            </div>
            <div className="text-right">
              <span className="font-semibold">
                Total: {stats.totalQuantity} units
              </span>
            </div>
          </div>
        </div>
      </CardContent>
    </Card>
  )
}
