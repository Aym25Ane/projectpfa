"use client"

import { AlertTriangle, Box, Package, Warehouse } from "lucide-react"

import type { InventoryOverview as InventoryOverviewType, ProductOverview } from "../types"

import { cn } from "@/lib/utils"

import { Badge } from "@/components/ui/badge"
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card"
import { Progress } from "@/components/ui/progress"

interface InventoryOverviewProps {
  inventory: InventoryOverviewType
  products: ProductOverview
}

export function InventoryOverview({ inventory, products }: InventoryOverviewProps) {
  const totalStockValue = inventory.totalStockValue.value
  const mainStockPercentage = (inventory.mainStockValue / totalStockValue) * 100
  const warehouseStockPercentage = (inventory.warehouseStockValue / totalStockValue) * 100

  return (
    <Card>
      <CardHeader>
        <div className="flex items-center gap-2">
          <Warehouse className="size-5 text-muted-foreground" />
          <div>
            <CardTitle>Inventory Overview</CardTitle>
            <CardDescription>Stock value and distribution</CardDescription>
          </div>
        </div>
      </CardHeader>
      <CardContent className="space-y-6">
        {/* Total Stock Value */}
        <div className="rounded-lg bg-muted/50 p-4">
          <p className="text-sm text-muted-foreground">Total Stock Value</p>
          <p className="text-2xl font-bold">
            {new Intl.NumberFormat("en-US", {
              style: "currency",
              currency: "MAD",
              maximumFractionDigits: 0,
            }).format(totalStockValue)}
          </p>
        </div>

        {/* Stock Distribution */}
        <div className="space-y-4">
          <h4 className="text-sm font-medium">Stock Distribution</h4>
          
          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                <Box className="size-4 text-[hsl(var(--chart-1))]" />
                Main Stock
              </span>
              <span className="font-medium">
                {new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: "MAD",
                  notation: "compact",
                  maximumFractionDigits: 1,
                }).format(inventory.mainStockValue)}
              </span>
            </div>
            <Progress value={mainStockPercentage} className="h-2" />
          </div>

          <div className="space-y-2">
            <div className="flex items-center justify-between text-sm">
              <span className="flex items-center gap-2">
                <Warehouse className="size-4 text-[hsl(var(--chart-2))]" />
                Warehouse Stock
              </span>
              <span className="font-medium">
                {new Intl.NumberFormat("en-US", {
                  style: "currency",
                  currency: "MAD",
                  notation: "compact",
                  maximumFractionDigits: 1,
                }).format(inventory.warehouseStockValue)}
              </span>
            </div>
            <Progress value={warehouseStockPercentage} className="h-2" />
          </div>
        </div>

        {/* Quick Stats */}
        <div className="grid grid-cols-2 gap-3">
          <div className="rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <Package className="size-4 text-muted-foreground" />
              <span className="text-xs text-muted-foreground">Total Products</span>
            </div>
            <p className="mt-1 text-xl font-semibold">
              {products.totalProducts.value.toLocaleString()}
            </p>
          </div>

          <div className="rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-[hsl(var(--chart-5))]" />
              <span className="text-xs text-muted-foreground">Low Stock</span>
            </div>
            <p className="mt-1 text-xl font-semibold text-[hsl(var(--chart-5))]">
              {products.lowStockProducts.value}
            </p>
          </div>

          <div className="rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <Box className="size-4 text-[hsl(var(--chart-3))]" />
              <span className="text-xs text-muted-foreground">Pending Requests</span>
            </div>
            <p className="mt-1 text-xl font-semibold">
              {inventory.pendingStockRequests}
            </p>
          </div>

          <div className="rounded-lg border p-3">
            <div className="flex items-center gap-2">
              <AlertTriangle className="size-4 text-[hsl(var(--chart-4))]" />
              <span className="text-xs text-muted-foreground">Damaged Returns</span>
            </div>
            <p className="mt-1 text-xl font-semibold">
              {inventory.damagedReturns}
            </p>
          </div>
        </div>

        {/* Warehouse Breakdown */}
        <div className="space-y-3">
          <h4 className="text-sm font-medium">Stock by Warehouse</h4>
          {inventory.stockByWarehouse.map((warehouse) => (
            <div
              key={warehouse.warehouseId}
              className="flex items-center justify-between rounded-lg border p-3"
            >
              <div>
                <p className="font-medium">{warehouse.warehouseName}</p>
                <p className="text-xs text-muted-foreground">
                  {warehouse.totalItems.toLocaleString()} items
                </p>
              </div>
              <div className="text-right">
                <p className="font-medium">
                  {new Intl.NumberFormat("en-US", {
                    style: "currency",
                    currency: "MAD",
                    notation: "compact",
                    maximumFractionDigits: 1,
                  }).format(warehouse.totalValue)}
                </p>
                {warehouse.lowStockItems > 0 && (
                  <Badge variant="destructive" className="mt-1 text-xs">
                    {warehouse.lowStockItems} low stock
                  </Badge>
                )}
              </div>
            </div>
          ))}
        </div>
      </CardContent>
    </Card>
  )
}
