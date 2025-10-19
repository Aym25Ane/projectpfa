"use client"

import {
  AlertTriangle,
  Archive,
  DollarSign,
  Package,
  TrendingUp,
} from "lucide-react"

import type { StockStatistics as StockStatsType } from "../types"

import { formatCurrency } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card"

interface StockStatisticsProps {
  statistics: StockStatsType
  showValue?: boolean
}

export function StockStatistics({
  statistics,
  showValue = true,
}: StockStatisticsProps) {
  const formatPrice = (amount: number) =>
    formatCurrency(amount, {
      minimumFractionDigits: 2,
      maximumFractionDigits: 2,
    })

  const formatNumber = (num: number) => {
    return new Intl.NumberFormat("en-US").format(num)
  }

  const stockUtilization =
    statistics.totalItems > 0
      ? ((statistics.totalItems - statistics.totalReserved) /
          statistics.totalItems) *
        100
      : 0

  return (
    <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
      {/* Total Items */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Total Items</CardTitle>
          <Package className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {formatNumber(statistics.totalItems)}
          </div>
          <div className="flex items-center gap-2 text-xs text-muted-foreground">
            <span>{statistics.totalProducts} unique products</span>
            {statistics.totalReserved > 0 && (
              <Badge variant="secondary" className="text-xs">
                {formatNumber(statistics.totalReserved)} reserved
              </Badge>
            )}
          </div>
        </CardContent>
      </Card>

      {/* Stock Alerts */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Stock Alerts</CardTitle>
          <AlertTriangle className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="space-y-2">
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">Low Stock</span>
              <Badge
                variant={
                  statistics.lowStockProducts > 0 ? "destructive" : "secondary"
                }
                className="text-xs"
              >
                {statistics.lowStockProducts}
              </Badge>
            </div>
            <div className="flex items-center justify-between">
              <span className="text-sm text-muted-foreground">
                Out of Stock
              </span>
              <Badge
                variant={
                  statistics.outOfStockProducts > 0
                    ? "destructive"
                    : "secondary"
                }
                className="text-xs"
              >
                {statistics.outOfStockProducts}
              </Badge>
            </div>
          </div>
        </CardContent>
      </Card>

      {/* Total Value */}
      {showValue && (
        <Card>
          <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
            <CardTitle className="text-sm font-medium">Total Value</CardTitle>
            <DollarSign className="h-4 w-4 text-muted-foreground" />
          </CardHeader>
          <CardContent>
            <div className="text-2xl font-bold">
              {formatPrice(statistics.totalValue)}
            </div>
            <div className="flex items-center gap-2 text-xs text-muted-foreground">
              <TrendingUp className="h-3 w-3" />
              <span>Inventory valuation</span>
            </div>
          </CardContent>
        </Card>
      )}

      {/* Stock Utilization */}
      <Card>
        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
          <CardTitle className="text-sm font-medium">Stock Health</CardTitle>
          <Archive className="h-4 w-4 text-muted-foreground" />
        </CardHeader>
        <CardContent>
          <div className="text-2xl font-bold">
            {stockUtilization.toFixed(1)}%
          </div>
          <div className="text-xs text-muted-foreground">
            Available stock utilization
          </div>
          <div className="mt-2 space-y-1">
            <div className="flex justify-between text-xs">
              <span>Categories</span>
              <span>{statistics.categoriesCount}</span>
            </div>
            <div className="w-full bg-secondary rounded-full h-1.5">
              <div
                className="bg-primary h-1.5 rounded-full transition-all duration-300"
                style={{ width: `${Math.min(stockUtilization, 100)}%` }}
              />
            </div>
          </div>
        </CardContent>
      </Card>
    </div>
  )
}
